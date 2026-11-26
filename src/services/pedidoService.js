import crypto from 'node:crypto';
import {
  createPedidoWithItems,
  findPedidoById,
  listPedidos,
  updatePedidoStatus
} from '../repositories/pedidoRepository.js';
import { findFornecedorById, findProdutoById } from '../repositories/catalogoRepository.js';
import { enviarPedidoParaFornecedor } from '../integrations/fornecedorAdapter.js';
import { notificarEvento } from './notificacaoService.js';
import { validarTransicaoPedido } from './domainRules.js';
import { notFound, unprocessable } from '../utils/errors.js';
import { parseNonNegativeNumber, parsePositiveId, parsePositiveInt } from '../utils/validators.js';

function gerarCodigoPedido() {
  const datePart = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PED-${datePart}-${randomPart}`;
}

export async function listarPedidos() {
  return listPedidos();
}

export async function detalharPedido(id) {
  const pedido = await findPedidoById(id);
  if (!pedido) throw notFound('PEDIDO_NAO_ENCONTRADO', 'Pedido de reposição não encontrado.');
  return pedido;
}

export async function criarPedido(payload, usuarioId) {
  const fornecedorId = parsePositiveId(payload.fornecedorId, 'fornecedorId');
  const fornecedor = await findFornecedorById(fornecedorId);
  if (!fornecedor || !fornecedor.ativo) {
    throw notFound('FORNECEDOR_NAO_ENCONTRADO', 'Fornecedor não encontrado ou inativo.');
  }

  if (!Array.isArray(payload.itens) || payload.itens.length === 0) {
    throw unprocessable('VALIDACAO_INVALIDA', 'O pedido deve conter ao menos um item.');
  }

  const seenProducts = new Set();
  const itensNormalizados = [];
  let valorTotal = 0;

  for (const rawItem of payload.itens) {
    const produtoId = parsePositiveId(rawItem.produtoId, 'produtoId');
    if (seenProducts.has(produtoId)) {
      throw unprocessable('VALIDACAO_INVALIDA', 'Não repita o mesmo produto nos itens do pedido.');
    }
    seenProducts.add(produtoId);

    const produto = await findProdutoById(produtoId);
    if (!produto) {
      throw notFound('PRODUTO_NAO_ENCONTRADO', `Produto ID ${produtoId} não encontrado.`);
    }

    const quantidade = parsePositiveInt(rawItem.quantidade, 'quantidade');
    const custoUnitario = parseNonNegativeNumber(rawItem.custoUnitario, 'custoUnitario');
    valorTotal += quantidade * custoUnitario;
    itensNormalizados.push({ produtoId, quantidade, custoUnitario });
  }

  return createPedidoWithItems({
    codigoRef: gerarCodigoPedido(),
    fornecedorId,
    usuarioId,
    valorTotal: Number(valorTotal.toFixed(2)),
    itens: itensNormalizados
  });
}

export async function atualizarStatusPedido(id, payload) {
  const pedido = await findPedidoById(id);
  if (!pedido) throw notFound('PEDIDO_NAO_ENCONTRADO', 'Pedido de reposição não encontrado.');

  const novoStatus = payload.status;
  if (!['enviado', 'cancelado'].includes(novoStatus)) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Status permitido neste endpoint: enviado ou cancelado.');
  }

  validarTransicaoPedido(pedido.status, novoStatus);
  const atualizado = await updatePedidoStatus(id, novoStatus);

  if (novoStatus === 'enviado') {
    await enviarPedidoParaFornecedor(atualizado);
    await notificarEvento({
      tipo: 'pedido_enviado',
      destinatario: 'gerente@stockhub.local',
      assunto: `Pedido enviado: ${atualizado.codigoRef}`,
      mensagem: `Pedido ${atualizado.codigoRef} enviado ao fornecedor ${atualizado.fornecedorNome} (total R$ ${atualizado.valorTotal.toFixed(2)}).`,
      recursoTipo: 'pedido_reposicao',
      recursoId: atualizado.id
    });
  }

  return atualizado;
}
