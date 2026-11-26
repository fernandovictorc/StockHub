import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSeed } from '../../seeds/seed.js';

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

test('runSeed usa todos os placeholders SQL $1..$N sem parâmetros órfãos', async () => {
  const executed = [];

  const mockClient = {
    async query(sql, params = []) {
      executed.push({ sql, params });
      const placeholders = [...sql.matchAll(/\$(\d+)/g)].map((m) => Number(m[1]));
      const unique = new Set(placeholders);

      for (let i = 1; i <= params.length; i++) {
        assert.ok(unique.has(i), `Parâmetro $${i} não utilizado na query: ${sql.slice(0, 80)}`);
      }
      for (const idx of unique) {
        assert.ok(idx >= 1 && idx <= params.length, `Placeholder $${idx} fora do intervalo (${params.length})`);
      }

      if (/INSERT INTO usuarios/i.test(sql)) {
        return { rows: [{ id: 1, email: 'a' }, { id: 2, email: 'g' }, { id: 3, email: 'o' }] };
      }
      if (/INSERT INTO categorias/i.test(sql)) {
        return { rows: [{ id: 10 }, { id: 11 }, { id: 12 }] };
      }
      if (/INSERT INTO fornecedores/i.test(sql)) {
        return { rows: [{ id: 20 }, { id: 21 }] };
      }
      if (/INSERT INTO produtos/i.test(sql)) {
        return { rows: [{ id: 30 }, { id: 31 }, { id: 32 }] };
      }
      if (/INSERT INTO pedidos_reposicao/i.test(sql)) {
        return { rows: [{ id: 40 }] };
      }
      return { rows: [] };
    }
  };

  const res = await runSeed({
    queryFn: async () => ({ rows: [{ total: 0 }] }),
    transactionFn: async (fn) => fn(mockClient)
  });

  assert.equal(res.seeded, true);
  assert.equal(executed.length, 9);
});
