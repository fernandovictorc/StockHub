import { query, withTransaction } from '../config/database.js';
import { calcularNovoSaldo, calcularStatusEstoque } from '../services/domainRules.js';
import { registrarAuditoria } from '../services/auditoriaService.js';
import { conflict, notFound } from '../utils/errors.js';

/**
 * Executa uma movimentação de estoque dentro de transação ACID com bloqueio de linha (RN03/RN04).
 */
export async function executarMovimentacaoAtomica({ produtoId, usuarioId, tipo, quantidade, motivo = '', pedidoId = null }, existingClient = null) {
  const execute = async (client) => {
    const prodRes = await client.query(
      `SELECT id, sku, nome, estoque_atual AS "estoqueAtual", estoque_minimo AS "estoqueMinimo", ativo
       FROM produtos
       WHERE id = $1
       FOR UPDATE`,
      [produtoId]
    );
    const produto = prodRes.rows[0];
    if (!produto) {
      throw notFound('PRODUTO_NAO_ENCONTRADO', 'Produto não encontrado.');
    }
    if (!produto.ativo) {
      throw conflict('PRODUTO_INATIVO', 'Não é permitido movimentar produto arquivado.');
    }

    const { delta, saldoAtual } = calcularNovoSaldo({
      tipo,
      quantidade,
      saldoAnterior: produto.estoqueAtual,
      motivo
    });

    await client.query(`UPDATE produtos SET estoque_atual = $1 WHERE id = $2`, [saldoAtual, produto.id]);

    const movRes = await client.query(
      `INSERT INTO movimentacoes_estoque (produto_id, usuario_id, tipo, quantidade, saldo_anterior, saldo_atual, motivo, pedido_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, criado_em AS "criadoEm"`,
      [produto.id, usuarioId, tipo, tipo === 'ajuste' ? delta : quantidade, produto.estoqueAtual, saldoAtual, motivo.trim(), pedidoId]
    );

    if (tipo === 'ajuste') {
      await registrarAuditoria(
        {
          atorId: usuarioId,
          acao: 'AJUSTE_ESTOQUE',
          recurso: 'produto',
          recursoId: produto.id,
          detalhes: {
            sku: produto.sku,
            saldoAnterior: produto.estoqueAtual,
            saldoAtual,
            delta,
            motivo: motivo.trim()
          }
        },
        client
      );
    }

    return {
      movimentacaoId: movRes.rows[0].id,
      produtoId: produto.id,
      sku: produto.sku,
      produtoNome: produto.nome,
      tipo,
      quantidade: tipo === 'ajuste' ? delta : quantidade,
      saldoAnterior: produto.estoqueAtual,
      saldoAtual,
      estoqueMinimo: produto.estoqueMinimo,
      statusEstoque: calcularStatusEstoque(saldoAtual, produto.estoqueMinimo),
      alertaGerado: saldoAtual <= produto.estoqueMinimo,
      criadoEm: movRes.rows[0].criadoEm
    };
  };

  if (existingClient) {
    return execute(existingClient);
  }
  return withTransaction(execute);
}

/**
 * Lista movimentações de estoque com filtros e paginação.
 */
export async function listMovimentacoes({ produtoId, tipo, usuarioId, dataInicio, dataFim, limit = 50, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (produtoId) {
    params.push(produtoId);
    conditions.push(`m.produto_id = $${params.length}`);
  }
  if (tipo) {
    params.push(tipo);
    conditions.push(`m.tipo = $${params.length}`);
  }
  if (usuarioId) {
    params.push(usuarioId);
    conditions.push(`m.usuario_id = $${params.length}`);
  }
  if (dataInicio) {
    params.push(dataInicio);
    conditions.push(`m.criado_em >= $${params.length}::timestamptz`);
  }
  if (dataFim) {
    params.push(dataFim);
    conditions.push(`m.criado_em <= $${params.length}::timestamptz`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM movimentacoes_estoque m ${where}`, params);

  params.push(limit, offset);
  const rowsRes = await query(
    `SELECT m.id, m.produto_id AS "produtoId", p.sku, p.nome AS "produtoNome",
            m.usuario_id AS "usuarioId", u.nome AS "usuarioNome",
            m.tipo, m.quantidade, m.saldo_anterior AS "saldoAnterior",
            m.saldo_atual AS "saldoAtual", m.motivo, m.pedido_id AS "pedidoId",
            m.criado_em AS "criadoEm"
     FROM movimentacoes_estoque m
     JOIN produtos p ON p.id = m.produto_id
     JOIN usuarios u ON u.id = m.usuario_id
     ${where}
     ORDER BY m.criado_em DESC, m.id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return { itens: rowsRes.rows, total: countRes.rows[0].total, limit, offset };
}
