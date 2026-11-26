import test from 'node:test';
import assert from 'node:assert/strict';
import { authenticateJwt, requireRole } from '../../src/api/middlewares/authMiddleware.js';
import { errorHandler } from '../../src/api/middlewares/errorHandler.js';
import { processarWebhookFornecedor } from '../../src/services/recebimentoService.js';
import { conflict } from '../../src/utils/errors.js';

function createMockRes() {
  return {
    statusCode: 200,
    headersSent: false,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

test('requireRole permite papel autorizado e bloqueia papel inválido com 403', () => {
  const middleware = requireRole('gerente', 'admin');

  let errAllowed = null;
  middleware({ user: { papel: 'gerente' } }, {}, (err) => { errAllowed = err; });
  assert.equal(errAllowed, undefined);

  let errDenied = null;
  middleware({ user: { papel: 'operador' } }, {}, (err) => { errDenied = err; });
  assert.equal(errDenied.statusCode, 403);
  assert.equal(errDenied.code, 'ACESSO_NEGADO');
});

test('authenticateJwt rejeita requisição sem Bearer token com 401', async () => {
  let capturedErr = null;
  await authenticateJwt({ headers: {} }, {}, (err) => { capturedErr = err; });
  assert.equal(capturedErr.statusCode, 401);
  assert.equal(capturedErr.code, 'TOKEN_INVALIDO');
});

test('errorHandler padroniza AppError, conflito PostgreSQL 23505 e erro inesperado', () => {
  const res1 = createMockRes();
  errorHandler(conflict('SKU_DUPLICADO', 'SKU já existe.'), { requestId: 'r1' }, res1, () => {});
  assert.equal(res1.statusCode, 409);
  assert.equal(res1.body.error.code, 'SKU_DUPLICADO');

  const res2 = createMockRes();
  errorHandler({ code: '23505' }, { requestId: 'r2' }, res2, () => {});
  assert.equal(res2.statusCode, 409);
  assert.equal(res2.body.error.code, 'CONFLITO_DADOS');

  const res3 = createMockRes();
  errorHandler(new Error('Falha inesperada'), { requestId: 'r3' }, res3, () => {});
  assert.equal(res3.statusCode, 500);
  assert.equal(res3.body.error.code, 'ERRO_INTERNO');
});

test('processarWebhookFornecedor rejeita segredo ausente ou inválido com 401', async () => {
  process.env.WEBHOOK_SECRET = 'segredo-teste-123';
  await assert.rejects(
    () => processarWebhookFornecedor('errado', { eventoRef: 'E1', pedidoRef: 'P1', status: 'confirmado' }),
    { statusCode: 401, code: 'WEBHOOK_NAO_AUTORIZADO' }
  );
});
