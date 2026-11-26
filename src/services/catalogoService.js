import {
  createCategoria,
  createFornecedor,
  createProduto,
  findCategoriaById,
  findCategoriaByNome,
  findFornecedorById,
  findProdutoById,
  findProdutoBySku,
  listCategorias,
  listFornecedores,
  listProdutos,
  updateCategoria,
  updateFornecedor,
  updateProduto
} from '../repositories/catalogoRepository.js';
import { registrarAuditoria } from './auditoriaService.js';
import { conflict, notFound, unprocessable } from '../utils/errors.js';
import {
  parseNonNegativeInt,
  parseNonNegativeNumber,
  parsePositiveId,
  requireNonEmptyString
} from '../utils/validators.js';

function parseOptionalBool(raw) {
  if (raw === undefined) return undefined;
  if (raw === 'true' || raw === true) return true;
  if (raw === 'false' || raw === false) return false;
  throw unprocessable('VALIDACAO_INVALIDA', 'Parâmetro booleano inválido.');
}

export async function listarCategorias(queryParams) {
  return { itens: await listCategorias(parseOptionalBool(queryParams.ativo)) };
}

export async function criarCategoria(payload) {
  const nome = requireNonEmptyString(payload.nome, 'nome', 2);
  const descricao = typeof payload.descricao === 'string' ? payload.descricao.trim() : '';
  if (await findCategoriaByNome(nome)) {
    throw conflict('CATEGORIA_DUPLICADA', 'Já existe uma categoria com este nome.');
  }
  return createCategoria({ nome, descricao });
}

export async function atualizarCategoria(id, payload) {
  const current = await findCategoriaById(id);
  if (!current) throw notFound('CATEGORIA_NAO_ENCONTRADA', 'Categoria não encontrada.');

  const fields = {};
  if (payload.nome !== undefined) {
    const nome = requireNonEmptyString(payload.nome, 'nome', 2);
    const existing = await findCategoriaByNome(nome);
    if (existing && existing.id !== id) {
      throw conflict('CATEGORIA_DUPLICADA', 'Já existe outra categoria com este nome.');
    }
    fields.nome = nome;
  }
  if (payload.descricao !== undefined) {
    fields.descricao = typeof payload.descricao === 'string' ? payload.descricao.trim() : '';
  }
  if (payload.ativo !== undefined) {
    if (typeof payload.ativo !== 'boolean') throw unprocessable('VALIDACAO_INVALIDA', 'O campo "ativo" deve ser booleano.');
    fields.ativo = payload.ativo;
  }
  if (Object.keys(fields).length === 0) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Informe ao menos um campo para atualização.');
  }
  return updateCategoria(id, fields);
}

export async function listarFornecedores(queryParams) {
  return { itens: await listFornecedores(parseOptionalBool(queryParams.ativo)) };
}

export async function criarFornecedor(payload) {
  const nome = requireNonEmptyString(payload.nome, 'nome', 2);
  const documento = typeof payload.documento === 'string' ? payload.documento.trim() : '';
  const emailContato = typeof payload.emailContato === 'string' ? payload.emailContato.trim() : '';
  const telefone = typeof payload.telefone === 'string' ? payload.telefone.trim() : '';
  return createFornecedor({ nome, documento, emailContato, telefone });
}

export async function atualizarFornecedor(id, payload) {
  const current = await findFornecedorById(id);
  if (!current) throw notFound('FORNECEDOR_NAO_ENCONTRADO', 'Fornecedor não encontrado.');

  const fields = {};
  if (payload.nome !== undefined) fields.nome = requireNonEmptyString(payload.nome, 'nome', 2);
  if (payload.documento !== undefined) fields.documento = String(payload.documento).trim();
  if (payload.emailContato !== undefined) fields.email_contato = String(payload.emailContato).trim();
  if (payload.telefone !== undefined) fields.telefone = String(payload.telefone).trim();
  if (payload.ativo !== undefined) {
    if (typeof payload.ativo !== 'boolean') throw unprocessable('VALIDACAO_INVALIDA', 'O campo "ativo" deve ser booleano.');
    fields.ativo = payload.ativo;
  }
  if (Object.keys(fields).length === 0) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Informe ao menos um campo para atualização.');
  }
  return updateFornecedor(id, fields);
}

export async function listarProdutos(queryParams) {
  const q = typeof queryParams.q === 'string' ? queryParams.q.trim() : '';
  const categoriaId = queryParams.categoriaId ? parsePositiveId(queryParams.categoriaId, 'categoriaId') : undefined;
  const statusEstoque = queryParams.statusEstoque || undefined;
  if (statusEstoque && !['normal', 'baixo', 'zerado'].includes(statusEstoque)) {
    throw unprocessable('VALIDACAO_INVALIDA', 'statusEstoque deve ser normal, baixo ou zerado.');
  }
  const ativo = queryParams.ativo === undefined ? true : parseOptionalBool(queryParams.ativo);
  const limit = Math.min(Math.max(Number.parseInt(queryParams.limit || '50', 10) || 50, 1), 100);
  const offset = Math.max(Number.parseInt(queryParams.offset || '0', 10) || 0, 0);

  return listProdutos({ q, categoriaId, statusEstoque, ativo, limit, offset });
}

export async function detalharProduto(id) {
  const product = await findProdutoById(id);
  if (!product) throw notFound('PRODUTO_NAO_ENCONTRADO', 'Produto não encontrado.');
  return product;
}

export async function criarProduto(payload) {
  const sku = requireNonEmptyString(payload.sku, 'sku', 2).toUpperCase();
  const nome = requireNonEmptyString(payload.nome, 'nome', 2);
  const descricao = typeof payload.descricao === 'string' ? payload.descricao.trim() : '';
  const categoriaId = parsePositiveId(payload.categoriaId, 'categoriaId');
  const fornecedorId = payload.fornecedorId ? parsePositiveId(payload.fornecedorId, 'fornecedorId') : null;
  const precoCusto = parseNonNegativeNumber(payload.precoCusto, 'precoCusto');
  const precoVenda = parseNonNegativeNumber(payload.precoVenda, 'precoVenda');
  const estoqueInicial = parseNonNegativeInt(payload.estoqueInicial ?? 0, 'estoqueInicial');
  const estoqueMinimo = parseNonNegativeInt(payload.estoqueMinimo ?? 0, 'estoqueMinimo');

  if (await findProdutoBySku(sku)) {
    throw conflict('SKU_DUPLICADO', `Já existe um produto cadastrado com o SKU "${sku}".`);
  }
  if (!(await findCategoriaById(categoriaId))) {
    throw notFound('CATEGORIA_NAO_ENCONTRADA', 'Categoria informada não encontrada.');
  }
  if (fornecedorId && !(await findFornecedorById(fornecedorId))) {
    throw notFound('FORNECEDOR_NAO_ENCONTRADO', 'Fornecedor informado não encontrado.');
  }

  return createProduto({
    sku,
    nome,
    descricao,
    categoriaId,
    fornecedorId,
    precoCusto,
    precoVenda,
    estoqueInicial,
    estoqueMinimo
  });
}

export async function atualizarProduto(id, payload, atorId) {
  const current = await findProdutoById(id);
  if (!current) throw notFound('PRODUTO_NAO_ENCONTRADO', 'Produto não encontrado.');

  if (payload.estoqueAtual !== undefined || payload.estoqueInicial !== undefined) {
    throw unprocessable('VALIDACAO_INVALIDA', 'O saldo do produto só pode ser alterado por movimentações ou recebimentos.');
  }

  const fields = {};
  if (payload.sku !== undefined) {
    const sku = requireNonEmptyString(payload.sku, 'sku', 2).toUpperCase();
    const existing = await findProdutoBySku(sku);
    if (existing && existing.id !== id) throw conflict('SKU_DUPLICADO', `Já existe outro produto com o SKU "${sku}".`);
    fields.sku = sku;
  }
  if (payload.nome !== undefined) fields.nome = requireNonEmptyString(payload.nome, 'nome', 2);
  if (payload.descricao !== undefined) fields.descricao = String(payload.descricao).trim();
  if (payload.categoriaId !== undefined) {
    const catId = parsePositiveId(payload.categoriaId, 'categoriaId');
    if (!(await findCategoriaById(catId))) throw notFound('CATEGORIA_NAO_ENCONTRADA', 'Categoria não encontrada.');
    fields.categoria_id = catId;
  }
  if (payload.fornecedorId !== undefined) {
    if (payload.fornecedorId === null) {
      fields.fornecedor_id = null;
    } else {
      const fornId = parsePositiveId(payload.fornecedorId, 'fornecedorId');
      if (!(await findFornecedorById(fornId))) throw notFound('FORNECEDOR_NAO_ENCONTRADO', 'Fornecedor não encontrado.');
      fields.fornecedor_id = fornId;
    }
  }
  if (payload.precoCusto !== undefined) fields.preco_custo = parseNonNegativeNumber(payload.precoCusto, 'precoCusto');
  if (payload.precoVenda !== undefined) fields.preco_venda = parseNonNegativeNumber(payload.precoVenda, 'precoVenda');
  if (payload.estoqueMinimo !== undefined) fields.estoque_minimo = parseNonNegativeInt(payload.estoqueMinimo, 'estoqueMinimo');
  if (payload.ativo !== undefined) {
    if (typeof payload.ativo !== 'boolean') throw unprocessable('VALIDACAO_INVALIDA', 'O campo "ativo" deve ser booleano.');
    fields.ativo = payload.ativo;
  }

  if (Object.keys(fields).length === 0) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Informe ao menos um campo para atualização.');
  }

  const updated = await updateProduto(id, fields);
  if (fields.ativo === false && current.ativo === true) {
    await registrarAuditoria({
      atorId,
      acao: 'ARQUIVAR_PRODUTO',
      recurso: 'produto',
      recursoId: id,
      detalhes: { sku: updated.sku, nome: updated.nome }
    });
  }
  return updated;
}
