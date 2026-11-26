import { logger } from '../utils/logger.js';

/**
 * Adaptador simulado de envio de e-mail/notificações (ADR-003).
 * Substituível por SMTP ou provedor transacional real em produção futura.
 */
export async function enviarEmailSimulado({ destinatario, assunto, mensagem }) {
  logger.info('simulated_email_dispatched', {
    module: 'emailAdapter',
    destinatario,
    assunto,
    previewLength: String(mensagem || '').length
  });
  return { statusEnvio: 'simulado' };
}
