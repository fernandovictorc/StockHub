import crypto from 'node:crypto';
import { getEnvConfig } from '../config/env.js';
import { findPedidoById, receberPedidoAtomico } from '../repositories/pedidoRepository.js';
import { notificarEvento } from './notificacaoService.js';
import { unauthorized, unprocessable } from '../utils/errors.js';
import { requireNonEmptyString } from '../utils/validators.js';

function secretMatches(provided, expected) {
  if (!provided || !expected) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function receberPedidoManual(pedidoId, userId) {
  const result = await receberPedidoAtomico({ pedidoId, atorId: userId });
  const pedido = await findPedidoById(pedidoId);

  await notificarEvento({
    tipo: 'pedido_recebido',
    destinatario: 'gerente@stockhub.local',
    assunto: `Pedido recebido: ${result.codigoRef}`,
    mensagem: `Recebimento manual do pedido ${result.codigoRef} efetivado com entrada no estoque.`,
    recursoTipo: 'pedido_reposicao',
    recursoId: result.pedidoId
  });

  return pedido;
}

export async function processarWebhookFornecedor(secretHeader, payload) {
  const { webhookSecret } = getEnvConfig();
  if (!secretMatches(secretHeader, webhookSecret)) {
    throw unauthorized('WEBHOOK_NAO_AUTORIZADO', 'Segredo de webhook inválido ou ausente.');
  }

  const eventoRef = requireNonEmptyString(payload.eventoRef, 'eventoRef', 2);
  const pedidoRef = requireNonEmptyString(payload.pedidoRef, 'pedidoRef', 2);
  const status = payload.status;
  if (!['confirmado', 'recusado'].includes(status)) {
    throw unprocessable('VALIDACAO_INVALIDA', 'O campo "status" do webhook deve ser confirmado ou recusado.');
  }

  const result = await receberPedidoAtomico({
    pedidoRef,
    eventoRef,
    statusWebhook: status,
    payloadResumo: { eventoRef, pedidoRef, status }
  });

  if (result.processado && !result.recusado) {
    await notificarEvento({
      tipo: 'pedido_recebido',
      destinatario: 'gerente@stockhub.local',
      assunto: `Pedido confirmado via webhook: ${result.codigoRef}`,
      mensagem: `Webhook ${eventoRef} confirmou o pedido ${result.codigoRef} e atualizou o estoque.`,
      recursoTipo: 'pedido_reposicao',
      recursoId: result.pedidoId
    });
  }

  return result;
}
