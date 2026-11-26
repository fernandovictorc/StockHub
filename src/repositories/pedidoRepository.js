import { query, withTransaction } from '../config/database.js';
import { executarMovimentacaoAtomica } from './movimentacaoRepository.js';
import { registrarAuditoria } from '../services/auditoriaService.js';
import { conflict, notFound } from '../utils/errors.js';

function mapPedidoRow(row) {
  if (!row) return null;
  return {
    ...row,
    valorTotal: Number(row.valorTotal)
  };
}

export async function listPedidos() {
  const res = await query(
    `SELECT p.id, p.codigo_ref AS "codigoRef", p.fornecedor_id AS "fornecedorId",
            f.nome AS "fornecedorNome", p.usuario_id AS "usuarioId",
            u.nome AS "usuarioNome", p.status, p.valor_total AS "valorTotal",
            p.criado_em AS "criadoEm", p.atualizado_em AS "atualizadoEm", p.recebido_em AS "recebidoEm"
     FROM pedidos_reposicao p
     JOIN fornecedores f ON f.id = p.fornecedor_id
     JOIN usuarios u ON u.id = p.usuario_id
     ORDER BY p.criado_em DESC, p.id DESC`
  );
  return { itens: res.rows.map(mapPedidoRow) };
}

export async function findPedidoById(id) {
  const pedidoRes = await query(
    `SELECT p.id, p.codigo_ref AS "codigoRef", p.fornecedor_id AS "fornecedorId",
            f.nome AS "fornecedorNome", p.usuario_id AS "usuarioId",
            u.nome AS "usuarioNome", p.status, p.valor_total AS "valorTotal",
            p.criado_em AS "criadoEm", p.atualizado_em AS "atualizadoEm", p.recebido_em AS "recebidoEm"
     FROM pedidos_reposicao p
     JOIN fornecedores f ON f.id = p.fornecedor_id
     JOIN usuarios u ON u.id = p.usuario_id
     WHERE p.id = $1`,
    [id]
  );
  const pedido = mapPedidoRow(pedidoRes.rows[0]);
  if (!pedido) return null;

  const itensRes = await query(
    `SELECT i.id, i.produto_id AS "produtoId", pr.sku, pr.nome AS "produtoNome",
            i.quantidade, i.custo_unitario AS "custoUnitario"
     FROM itens_pedido_reposicao i
     JOIN produtos pr ON pr.id = i.produto_id
     WHERE i.pedido_id = $1
     ORDER BY i.id ASC`,
    [id]
  );

  return {
    ...pedido,
    itens: itensRes.rows.map((item) => ({ ...item, custoUnitario: Number(item.custoUnitario) }))
  };
}

export async function createPedidoWithItems({ codigoRef, fornecedorId, usuarioId, valorTotal, itens }) {
  const pedidoId = await withTransaction(async (client) => {
    const pedRes = await client.query(
      `INSERT INTO pedidos_reposicao (codigo_ref, fornecedor_id, usuario_id, status, valor_total)
       VALUES ($1, $2, $3, 'pendente', $4)
       RETURNING id`,
      [codigoRef, fornecedorId, usuarioId, valorTotal]
    );
    const createdId = pedRes.rows[0].id;

    for (const item of itens) {
      await client.query(
        `INSERT INTO itens_pedido_reposicao (pedido_id, produto_id, quantidade, custo_unitario)
         VALUES ($1, $2, $3, $4)`,
        [createdId, item.produtoId, item.quantidade, item.custoUnitario]
      );
    }

    return createdId;
  });

  return findPedidoById(pedidoId);
}

export async function updatePedidoStatus(id, novoStatus) {
  await query(
    `UPDATE pedidos_reposicao
     SET status = $1, atualizado_em = NOW()
     WHERE id = $2`,
    [novoStatus, id]
  );
  return findPedidoById(id);
}

/**
 * Efetiva o recebimento de um pedido (manual ou webhook) em transação ACID única (RN08/RN09).
 */
export async function receberPedidoAtomico({ pedidoId = null, pedidoRef = null, atorId = null, eventoRef = null, statusWebhook = 'confirmado', payloadResumo = {} }) {
  return withTransaction(async (client) => {
    if (eventoRef) {
      const existingEvent = await client.query(
        `SELECT id, pedido_id AS "pedidoId", status_recebido AS "statusRecebido"
         FROM eventos_webhook
         WHERE evento_ref = $1`,
        [eventoRef]
      );
      if (existingEvent.rows[0]) {
        return {
          idempotente: true,
          processado: false,
          mensagem: 'Evento já processado anteriormente.'
        };
      }
    }

    const whereClause = pedidoId ? 'id = $1' : 'codigo_ref = $1';
    const lookupValue = pedidoId || pedidoRef;
    const pedRes = await client.query(
      `SELECT id, codigo_ref AS "codigoRef", fornecedor_id AS "fornecedorId",
              usuario_id AS "usuarioId", status, valor_total AS "valorTotal"
       FROM pedidos_reposicao
       WHERE ${whereClause}
       FOR UPDATE`,
      [lookupValue]
    );
    const pedido = pedRes.rows[0];
    if (!pedido) {
      throw notFound('PEDIDO_NAO_ENCONTRADO', 'Pedido de reposição não encontrado.');
    }

    if (eventoRef && statusWebhook === 'recusado') {
      await client.query(
        `INSERT INTO eventos_webhook (evento_ref, pedido_id, status_recebido, payload_resumo)
         VALUES ($1, $2, $3, $4::jsonb)`,
        [eventoRef, pedido.id, statusWebhook, JSON.stringify(payloadResumo)]
      );
      await registrarAuditoria(
        {
          atorId,
          acao: 'WEBHOOK_PEDIDO_RECUSADO',
          recurso: 'pedido_reposicao',
          recursoId: pedido.id,
          detalhes: { codigoRef: pedido.codigoRef, eventoRef }
        },
        client
      );
      return {
        idempotente: false,
        processado: true,
        pedidoStatus: pedido.status,
        recusado: true
      };
    }

    if (!['pendente', 'enviado'].includes(pedido.status)) {
      throw conflict('PEDIDO_JA_FINALIZADO', `Pedido "${pedido.codigoRef}" já está em estado "${pedido.status}".`);
    }

    const itensRes = await client.query(
      `SELECT produto_id AS "produtoId", quantidade
       FROM itens_pedido_reposicao
       WHERE pedido_id = $1
       ORDER BY id ASC`,
      [pedido.id]
    );

    const effectiveUserId = atorId || pedido.usuarioId;
    for (const item of itensRes.rows) {
      await executarMovimentacaoAtomica(
        {
          produtoId: item.produtoId,
          usuarioId: effectiveUserId,
          tipo: 'entrada',
          quantidade: item.quantidade,
          motivo: `Recebimento pedido ${pedido.codigoRef}`,
          pedidoId: pedido.id
        },
        client
      );
    }

    await client.query(
      `UPDATE pedidos_reposicao
       SET status = 'recebido', atualizado_em = NOW(), recebido_em = NOW()
       WHERE id = $1`,
      [pedido.id]
    );

    if (eventoRef) {
      await client.query(
        `INSERT INTO eventos_webhook (evento_ref, pedido_id, status_recebido, payload_resumo)
         VALUES ($1, $2, $3, $4::jsonb)`,
        [eventoRef, pedido.id, statusWebhook, JSON.stringify(payloadResumo)]
      );
    }

    await registrarAuditoria(
      {
        atorId: effectiveUserId,
        acao: eventoRef ? 'WEBHOOK_PEDIDO' : 'RECEBER_PEDIDO',
        recurso: 'pedido_reposicao',
        recursoId: pedido.id,
        detalhes: { codigoRef: pedido.codigoRef, eventoRef: eventoRef || null, itensCount: itensRes.rows.length }
      },
      client
    );

    return {
      idempotente: false,
      processado: true,
      pedidoId: pedido.id,
      codigoRef: pedido.codigoRef,
      pedidoStatus: 'recebido'
    };
  });
}
