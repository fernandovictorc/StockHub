import { query } from '../config/database.js';

const USER_PUBLIC_COLUMNS = `id, nome, email, papel, ativo, criado_em AS "criadoEm"`;

export async function findByEmailWithPassword(email) {
  const res = await query(
    `SELECT id, nome, email, senha_hash AS "senhaHash", papel, ativo, criado_em AS "criadoEm"
     FROM usuarios
     WHERE LOWER(email) = LOWER($1)`,
    [email]
  );
  return res.rows[0] || null;
}

export async function findUserById(id) {
  const res = await query(`SELECT ${USER_PUBLIC_COLUMNS} FROM usuarios WHERE id = $1`, [id]);
  return res.rows[0] || null;
}

export async function listUsers() {
  const res = await query(`SELECT ${USER_PUBLIC_COLUMNS} FROM usuarios ORDER BY id ASC`);
  return res.rows;
}

export async function createUser({ nome, email, senhaHash, papel }) {
  const res = await query(
    `INSERT INTO usuarios (nome, email, senha_hash, papel, ativo)
     VALUES ($1, $2, $3, $4, TRUE)
     RETURNING ${USER_PUBLIC_COLUMNS}`,
    [nome, email, senhaHash, papel]
  );
  return res.rows[0];
}

export async function updateUser(id, fields) {
  const updates = [];
  const params = [];

  for (const [col, val] of Object.entries(fields)) {
    params.push(val);
    updates.push(`${col} = $${params.length}`);
  }

  params.push(id);
  const res = await query(
    `UPDATE usuarios
     SET ${updates.join(', ')}
     WHERE id = $${params.length}
     RETURNING ${USER_PUBLIC_COLUMNS}`,
    params
  );
  return res.rows[0] || null;
}
