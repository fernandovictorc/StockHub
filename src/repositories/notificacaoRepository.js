import { query } from '../config/database.js';

/**
 * Registra notificação simulada persistida para visualização no painel.
 */
export async function insertNotificacao({ tipo, destinatario, assunto, mensagem, recursoTipo = null, recursoId = null, statusEnvio = 'simulado' }) {
  const res = await query(
    `INSERT INTO notificacoes_simuladas (tipo, destinatario, assunto, mensagem, recurso_tipo, recurso_id, status_envio)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, tipo, destinatario, assunto, mensagem, recurso_tipo AS "recursoTipo",
               recurso_id AS "recursoId", status_envio AS "statusEnvio", criado_em AS "criadoEm"`,
    [tipo, destinatario, assunto, mensagem, recursoTipo, recursoId, statusEnvio]
  );
  return res.rows[0];
}

/**
 * Lista notificações simuladas ordenadas das mais recentes às mais antigas.
 */
export async function listNotificacoes({ tipo, limit = 50 }) {
  const params = [];
  const conditions = [];
  if (tipo) {
    params.push(tipo);
    conditions.push(`tipo = $${params.length}`);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit);

  const res = await query(
    `SELECT id, tipo, destinatario, assunto, mensagem, recurso_tipo AS "recursoTipo",
            recurso_id AS "recursoId", status_envio AS "statusEnvio", criado_em AS "criadoEm"
     FROM notificacoes_simuladas
     ${where}
     ORDER BY criado_em DESC, id DESC
     LIMIT $${params.length}`,
    params
  );
  return { itens: res.rows };
}
