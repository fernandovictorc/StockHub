import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('migração 001_init.sql declara todas as 10 tabelas e invariantes do Apêndice A', async () => {
  const sqlPath = path.resolve(__dirname, '../../migrations/001_init.sql');
  const sql = await fs.readFile(sqlPath, 'utf8');

  const expectedTables = [
    'usuarios',
    'categorias',
    'fornecedores',
    'produtos',
    'pedidos_reposicao',
    'itens_pedido_reposicao',
    'movimentacoes_estoque',
    'eventos_webhook',
    'notificacoes_simuladas',
    'eventos_auditoria'
  ];

  for (const table of expectedTables) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, 'i'));
  }

  assert.match(sql, /CHECK \(estoque_atual >= 0\)/i);
  assert.match(sql, /uq_produtos_sku_upper/i);
  assert.match(sql, /uq_usuarios_email_lower/i);
  assert.match(sql, /evento_ref TEXT NOT NULL UNIQUE/i);
});
