import { query } from '../config/database.js';

export async function listAlertasEstoque() {
  const res = await query(
    `SELECT p.id, p.sku, p.nome, p.estoque_atual AS "estoqueAtual", p.estoque_minimo AS "estoqueMinimo",
            CASE WHEN p.estoque_atual = 0 THEN 'zerado' ELSE 'baixo' END AS criticidade,
            f.nome AS "fornecedorNome"
     FROM produtos p
     LEFT JOIN fornecedores f ON f.id = p.fornecedor_id
     WHERE p.ativo = TRUE AND p.estoque_atual <= p.estoque_minimo
     ORDER BY p.estoque_atual ASC, p.nome ASC`
  );
  return { total: res.rows.length, itens: res.rows };
}

export async function getResumoGerencial() {
  const [kpiRes, pedRes, movCountRes, recentMovRes] = await Promise.all([
    query(`
      SELECT
        COUNT(*) FILTER (WHERE ativo = TRUE)::int AS "totalProdutosAtivos",
        COUNT(*) FILTER (WHERE ativo = TRUE AND estoque_atual <= estoque_minimo)::int AS "produtosEmAlerta",
        COUNT(*) FILTER (WHERE ativo = TRUE AND estoque_atual = 0)::int AS "produtosZerados",
        COALESCE(SUM(estoque_atual * preco_custo) FILTER (WHERE ativo = TRUE), 0) AS "valorTotalCusto",
        COALESCE(SUM(estoque_atual * preco_venda) FILTER (WHERE ativo = TRUE), 0) AS "valorTotalVenda"
      FROM produtos
    `),
    query(`
      SELECT COUNT(*)::int AS "pedidosAbertos"
      FROM pedidos_reposicao
      WHERE status IN ('pendente', 'enviado')
    `),
    query(`
      SELECT COUNT(*)::int AS "movimentacoesUltimos7Dias"
      FROM movimentacoes_estoque
      WHERE criado_em >= NOW() - INTERVAL '7 days'
    `),
    query(`
      SELECT m.id, p.sku, p.nome AS "produtoNome", m.tipo, m.quantidade,
             m.saldo_atual AS "saldoAtual", u.nome AS "usuarioNome", m.criado_em AS "criadoEm"
      FROM movimentacoes_estoque m
      JOIN produtos p ON p.id = m.produto_id
      JOIN usuarios u ON u.id = m.usuario_id
      ORDER BY m.criado_em DESC, m.id DESC
      LIMIT 8
    `)
  ]);

  const kpi = kpiRes.rows[0];
  return {
    totalProdutosAtivos: kpi.totalProdutosAtivos,
    produtosEmAlerta: kpi.produtosEmAlerta,
    produtosZerados: kpi.produtosZerados,
    valorTotalCusto: Number(kpi.valorTotalCusto),
    valorTotalVenda: Number(kpi.valorTotalVenda),
    pedidosAbertos: pedRes.rows[0].pedidosAbertos,
    movimentacoesUltimos7Dias: movCountRes.rows[0].movimentacoesUltimos7Dias,
    ultimasMovimentacoes: recentMovRes.rows
  };
}
