import { query } from '../config/database.js';
import { calcularStatusEstoque } from '../services/domainRules.js';

function mapProductRow(row) {
  if (!row) return null;
  return {
    ...row,
    precoCusto: Number(row.precoCusto),
    precoVenda: Number(row.precoVenda),
    statusEstoque: calcularStatusEstoque(row.estoqueAtual, row.estoqueMinimo)
  };
}

export async function listCategorias(ativoOnly) {
  const params = [];
  let where = '';
  if (ativoOnly !== undefined) {
    params.push(ativoOnly);
    where = 'WHERE ativo = $1';
  }
  const res = await query(
    `SELECT id, nome, descricao, ativo, criado_em AS "criadoEm"
     FROM categorias ${where} ORDER BY nome ASC`,
    params
  );
  return res.rows;
}

export async function findCategoriaById(id) {
  const res = await query(
    `SELECT id, nome, descricao, ativo, criado_em AS "criadoEm" FROM categorias WHERE id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

export async function findCategoriaByNome(nome) {
  const res = await query(`SELECT id FROM categorias WHERE LOWER(nome) = LOWER($1)`, [nome]);
  return res.rows[0] || null;
}

export async function createCategoria({ nome, descricao }) {
  const res = await query(
    `INSERT INTO categorias (nome, descricao) VALUES ($1, $2)
     RETURNING id, nome, descricao, ativo, criado_em AS "criadoEm"`,
    [nome, descricao]
  );
  return res.rows[0];
}

export async function updateCategoria(id, fields) {
  const updates = [];
  const params = [];
  for (const [col, val] of Object.entries(fields)) {
    params.push(val);
    updates.push(`${col} = $${params.length}`);
  }
  params.push(id);
  const res = await query(
    `UPDATE categorias SET ${updates.join(', ')} WHERE id = $${params.length}
     RETURNING id, nome, descricao, ativo, criado_em AS "criadoEm"`,
    params
  );
  return res.rows[0] || null;
}

export async function listFornecedores(ativoOnly) {
  const params = [];
  let where = '';
  if (ativoOnly !== undefined) {
    params.push(ativoOnly);
    where = 'WHERE ativo = $1';
  }
  const res = await query(
    `SELECT id, nome, documento, email_contato AS "emailContato", telefone, ativo, criado_em AS "criadoEm"
     FROM fornecedores ${where} ORDER BY nome ASC`,
    params
  );
  return res.rows;
}

export async function findFornecedorById(id) {
  const res = await query(
    `SELECT id, nome, documento, email_contato AS "emailContato", telefone, ativo, criado_em AS "criadoEm"
     FROM fornecedores WHERE id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

export async function createFornecedor({ nome, documento, emailContato, telefone }) {
  const res = await query(
    `INSERT INTO fornecedores (nome, documento, email_contato, telefone)
     VALUES ($1, $2, $3, $4)
     RETURNING id, nome, documento, email_contato AS "emailContato", telefone, ativo, criado_em AS "criadoEm"`,
    [nome, documento, emailContato, telefone]
  );
  return res.rows[0];
}

export async function updateFornecedor(id, fields) {
  const updates = [];
  const params = [];
  for (const [col, val] of Object.entries(fields)) {
    params.push(val);
    updates.push(`${col} = $${params.length}`);
  }
  params.push(id);
  const res = await query(
    `UPDATE fornecedores SET ${updates.join(', ')} WHERE id = $${params.length}
     RETURNING id, nome, documento, email_contato AS "emailContato", telefone, ativo, criado_em AS "criadoEm"`,
    params
  );
  return res.rows[0] || null;
}

const PRODUTO_SELECT = `
  SELECT p.id, p.sku, p.nome, p.descricao, p.categoria_id AS "categoriaId",
         c.nome AS "categoriaNome", p.fornecedor_id AS "fornecedorId",
         f.nome AS "fornecedorNome", p.preco_custo AS "precoCusto",
         p.preco_venda AS "precoVenda", p.estoque_atual AS "estoqueAtual",
         p.estoque_minimo AS "estoqueMinimo", p.ativo, p.criado_em AS "criadoEm"
  FROM produtos p
  JOIN categorias c ON c.id = p.categoria_id
  LEFT JOIN fornecedores f ON f.id = p.fornecedor_id
`;

export async function listProdutos({ q, categoriaId, statusEstoque, ativo = true, limit = 50, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (ativo !== undefined) {
    params.push(ativo);
    conditions.push(`p.ativo = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(`(p.nome ILIKE $${params.length} OR p.sku ILIKE $${params.length})`);
  }
  if (categoriaId) {
    params.push(categoriaId);
    conditions.push(`p.categoria_id = $${params.length}`);
  }
  if (statusEstoque === 'zerado') {
    conditions.push(`p.estoque_atual = 0`);
  } else if (statusEstoque === 'baixo') {
    conditions.push(`p.estoque_atual > 0 AND p.estoque_atual <= p.estoque_minimo`);
  } else if (statusEstoque === 'normal') {
    conditions.push(`p.estoque_atual > p.estoque_minimo`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM produtos p ${where}`, params);

  params.push(limit, offset);
  const rowsRes = await query(
    `${PRODUTO_SELECT} ${where} ORDER BY p.nome ASC, p.id ASC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return {
    itens: rowsRes.rows.map(mapProductRow),
    total: countRes.rows[0].total,
    limit,
    offset
  };
}

export async function findProdutoById(id) {
  const res = await query(`${PRODUTO_SELECT} WHERE p.id = $1`, [id]);
  return mapProductRow(res.rows[0]);
}

export async function findProdutoBySku(sku) {
  const res = await query(`SELECT id FROM produtos WHERE UPPER(sku) = UPPER($1)`, [sku]);
  return res.rows[0] || null;
}

export async function createProduto(data) {
  const res = await query(
    `INSERT INTO produtos (sku, nome, descricao, categoria_id, fornecedor_id, preco_custo, preco_venda, estoque_atual, estoque_minimo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id`,
    [
      data.sku,
      data.nome,
      data.descricao,
      data.categoriaId,
      data.fornecedorId,
      data.precoCusto,
      data.precoVenda,
      data.estoqueInicial,
      data.estoqueMinimo
    ]
  );
  return findProdutoById(res.rows[0].id);
}

export async function updateProduto(id, fields) {
  const updates = [];
  const params = [];
  for (const [col, val] of Object.entries(fields)) {
    params.push(val);
    updates.push(`${col} = $${params.length}`);
  }
  params.push(id);
  await query(`UPDATE produtos SET ${updates.join(', ')} WHERE id = $${params.length}`, params);
  return findProdutoById(id);
}
