import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { sanitizeForLog } from '../../src/utils/logger.js';
import { parsePositiveId, requireEmail } from '../../src/utils/validators.js';

test('sanitizeForLog mascara campos sensíveis recursivamente', () => {
  const input = {
    nome: 'Admin',
    senha: '123',
    nested: { token: 'abc', webhookSecret: 'xyz', ok: true }
  };
  const clean = sanitizeForLog(input);
  assert.equal(clean.nome, 'Admin');
  assert.equal(clean.senha, '[REDACTED]');
  assert.equal(clean.nested.token, '[REDACTED]');
  assert.equal(clean.nested.webhookSecret, '[REDACTED]');
  assert.equal(clean.nested.ok, true);
});

test('validators validam ID positivo e e-mail normalizado', () => {
  assert.equal(parsePositiveId('42'), 42);
  assert.throws(() => parsePositiveId('0'), { code: 'ID_INVALIDO' });
  assert.throws(() => parsePositiveId('abc'), { code: 'ID_INVALIDO' });
  assert.equal(requireEmail('  Admin@StockHub.Local '), 'admin@stockhub.local');
});

test('rota desconhecida /api/v1/nao-existe retorna 404 JSON padronizado', async () => {
  const app = createApp();
  const res = await request(app).get('/api/v1/nao-existe');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'ROTA_NAO_ENCONTRADA');
});

test('GET / serve o frontend HTML do StockHub', async () => {
  const app = createApp();
  const res = await request(app).get('/');
  assert.equal(res.status, 200);
  assert.match(res.text, /StockHub — Controle de Estoque/);
  assert.match(res.text, /id="login-view"/);
  assert.match(res.text, /id="app-shell"/);

  const cssRes = await request(app).get('/css/styles.css');
  assert.equal(cssRes.status, 200);
  assert.match(cssRes.text, /--accent:\s*#d9480f/);

  const apiJsRes = await request(app).get('/js/api.js');
  assert.equal(apiJsRes.status, 200);
  assert.doesNotMatch(apiJsRes.text, /liveServerMock/);

  const landingJsRes = await request(app).get('/js/landing.js');
  assert.equal(landingJsRes.status, 200);
});
