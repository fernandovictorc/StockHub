import { enviarEmailSimulado } from '../integrations/emailAdapter.js';
import { insertNotificacao, listNotificacoes } from '../repositories/notificacaoRepository.js';
import { logger } from '../utils/logger.js';

/**
 * Dispara e registra notificação de forma não bloqueante (falhas ficam apenas em log).
 */
export async function notificarEvento({ tipo, destinatario, assunto, mensagem, recursoTipo = null, recursoId = null }) {
  try {
    const dispatch = await enviarEmailSimulado({ destinatario, assunto, mensagem });
    return await insertNotificacao({
      tipo,
      destinatario,
      assunto,
      mensagem,
      recursoTipo,
      recursoId,
      statusEnvio: dispatch.statusEnvio
    });
  } catch (error) {
    logger.warn('notification_dispatch_failed', {
      module: 'notificacaoService',
      tipo,
      errorMessage: error.message
    });
    return null;
  }
}

/**
 * Lista o histórico de notificações simuladas.
 */
export async function listarNotificacoes(filtros) {
  return listNotificacoes(filtros);
}
