import pg from 'pg';
import { getEnvConfig } from './env.js';

const { Pool } = pg;

let poolInstance = null;

/**
 * Retorna a instância singleton do pool de conexões PostgreSQL.
 */
export function getPool() {
  if (!poolInstance) {
    const { databaseUrl, databaseSsl } = getEnvConfig();
    if (!databaseUrl) {
      throw new Error('DATABASE_URL não configurada para conexão com o PostgreSQL.');
    }
    poolInstance = new Pool({
      connectionString: databaseUrl,
      ssl: databaseSsl ? { rejectUnauthorized: false } : false
    });
  }
  return poolInstance;
}

/**
 * Executa uma consulta SQL parametrizada no pool principal.
 * @param {string} text SQL parametrizado.
 * @param {Array} params Parâmetros da consulta.
 */
export async function query(text, params = []) {
  return getPool().query(text, params);
}

/**
 * Executa um bloco de operações dentro de uma transação ACID (BEGIN/COMMIT/ROLLBACK).
 * @param {(client: pg.PoolClient) => Promise<any>} callback Função transacional.
 */
export async function withTransaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Verifica conectividade básica com o PostgreSQL para o healthcheck.
 */
export async function checkHealth() {
  await query('SELECT 1');
  return true;
}

/**
 * Encerra o pool de conexões de forma limpa.
 */
export async function closePool() {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
