import { query } from '../config/database.js';

/**
 * Insere um registro imutável na trilha de auditoria.
 */
export async function insertAudit({ atorId = null, acao, recurso, recursoId = null, detalhes = {} }, client = null) {
  const executor = client || { query };
  const result = await executor.query(
    `INSERT INTO eventos_auditoria (ator_id, acao, recurso, recurso_id, detalhes_json)
     VALUES ($1, $2, $3, $4, $5::jsonb)
     RETURNING id, ator_id AS "atorId", acao, recurso, recurso_id AS "recursoId", detalhes_json AS "detalhes", criado_em AS "criadoEm"`,
    [atorId, acao, recurso, recursoId, JSON.stringify(detalhes)]
  );
  return result.rows[0];
}

/**
 * Lista eventos de auditoria com filtros opcionais e paginação.
 */
export async function listAudits({ recurso, acao, limit = 50, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (recurso) {
    params.push(recurso);
    conditions.push(`a.recurso = $${params.length}`);
  }
  if (acao) {
    params.push(acao);
    conditions.push(`a.acao = $${params.length}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await query(`SELECT COUNT(*)::int AS total FROM eventos_auditoria a ${where}`, params);

  params.push(limit, offset);
  const rowsRes = await query(
    `SELECT a.id, a.ator_id AS "atorId", u.nome AS "atorNome", a.acao, a.recurso,
            a.recurso_id AS "recursoId", a.detalhes_json AS "detalhes", a.criado_em AS "criadoEm"
     FROM eventos_auditoria a
     LEFT JOIN usuarios u ON u.id = a.ator_id
     ${where}
     ORDER BY a.criado_em DESC, a.id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return { itens: rowsRes.rows, total: countRes.rows[0].total, limit, offset };
}
