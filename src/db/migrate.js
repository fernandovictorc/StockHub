import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closePool, getPool, withTransaction } from '../config/database.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Executa todas as migrações SQL pendentes em ordem alfabética de forma idempotente.
 */
export async function runMigrations() {
  const migrationsDir = path.resolve(__dirname, '../../migrations');
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const { rows: appliedRows } = await pool.query('SELECT filename FROM schema_migrations');
  const applied = new Set(appliedRows.map((row) => row.filename));

  const newlyApplied = [];
  for (const filename of files) {
    if (applied.has(filename)) continue;

    const sql = await fs.readFile(path.join(migrationsDir, filename), 'utf8');
    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
    });
    newlyApplied.push(filename);
    logger.info('migration_applied', { module: 'migrate', filename });
  }

  return newlyApplied;
}

const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectExecution) {
  runMigrations()
    .then(async (applied) => {
      logger.info('migrations_finished', { module: 'migrate', appliedCount: applied.length });
      await closePool();
    })
    .catch(async (error) => {
      logger.error('migrations_failed', { module: 'migrate', errorMessage: error.message });
      await closePool();
      process.exit(1);
    });
}
