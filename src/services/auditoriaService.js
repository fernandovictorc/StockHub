import { insertAudit, listAudits } from '../repositories/auditoriaRepository.js';
import { sanitizeForLog } from '../utils/logger.js';

/**
 * Registra evento crítico de auditoria garantindo sanitização de segredos (RN10 / RNF02).
 */
export async function registrarAuditoria({ atorId = null, acao, recurso, recursoId = null, detalhes = {} }, client = null) {
  const detalhesSeguros = sanitizeForLog(detalhes);
  return insertAudit({ atorId, acao, recurso, recursoId, detalhes: detalhesSeguros }, client);
}

/**
 * Consulta a trilha de auditoria paginada.
 */
export async function listarAuditoria(filtros) {
  return listAudits(filtros);
}
