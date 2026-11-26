import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const hasTestDatabase = Boolean(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-stockhub';
process.env.WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'test-webhook-secret-stockhub';

const { createApp } = await import('../../src/app.js');
const { closePool, query } = await import('../../src/config/database.js');
const { runMigrations } = await import('../../src/db/migrate.js');
const { runSeed } = await import('../../seeds/seed.js');

const SKIP_REASON = hasTestDatabase
  ? false
  : 'Configure TEST_DATABASE_URL ou DATABASE_URL no .env para executar CT01-CT14 em PostgreSQL real.';

test('Suíte de Integração CT01–CT14 (PostgreSQL real)', { skip: SKIP_REASON }, async (t) => {
  const app = createApp();
  let adminToken;
  let gerenteToken;
  let operadorToken;
  let operadorId;
  let catId;
  let fornId;
  let prodCafeId;
  let prodNovoId;

  await t.before(async () => {
    await runMigrations();
    await query(`
      TRUNCATE TABLE
        eventos_auditoria,
        notificacoes_simuladas,
        eventos_webhook,
        movimentacoes_estoque,
        itens_pedido_reposicao,
        pedidos_reposicao,
        produtos,
        fornecedores,
        categorias,
        usuarios
      RESTART IDENTITY CASCADE
    `);
    await runSeed();

    const [admRes, gerRes, opRes] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'admin@stockhub.local', senha: 'Demo@123' }),
      request(app).post('/api/v1/auth/login').send({ email: 'gerente@stockhub.local', senha: 'Demo@123' }),
      request(app).post('/api/v1/auth/login').send({ email: 'operador@stockhub.local', senha: 'Demo@123' })
    ]);
    adminToken = admRes.body.token;
    gerenteToken = gerRes.body.token;
    operadorToken = opRes.body.token;
    operadorId = opRes.body.usuario.id;

    const prods = await request(app).get('/api/v1/produtos').set('Authorization', `Bearer ${gerenteToken}`);
    prodCafeId = prods.body.itens.find((p) => p.sku === 'CAF-500G').id;
  });

  await t.after(async () => {
    await closePool();
  });

  await t.test('CT01: Login válido emite JWT e conta inativa é bloqueada', async () => {
    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${operadorToken}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.papel, 'operador');
    assert.equal(me.body.senhaHash, undefined);

    const created = await request(app)
      .post('/api/v1/usuarios')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nome: 'Inativo Teste', email: 'inativo@stockhub.local', senha: 'User@123', papel: 'operador' });
    assert.equal(created.status, 201);

    await request(app)
      .patch(`/api/v1/usuarios/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ativo: false });

    const loginInativo = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'inativo@stockhub.local', senha: 'User@123' });
    assert.equal(loginInativo.status, 401);
  });

  await t.test('CT02: Operador é bloqueado (403) ao tentar criar usuário ou produto', async () => {
    const rUser = await request(app)
      .post('/api/v1/usuarios')
      .set('Authorization', `Bearer ${operadorToken}`)
      .send({ nome: 'X', email: 'x@stockhub.local', senha: 'User@123', papel: 'operador' });
    assert.equal(rUser.status, 403);

    const rProd = await request(app)
      .post('/api/v1/produtos')
      .set('Authorization', `Bearer ${operadorToken}`)
      .send({ sku: 'X1', nome: 'X', categoriaId: 1, precoCusto: 1, precoVenda: 2 });
    assert.equal(rProd.status, 403);
  });

  await t.test('CT03: Cadastrar categoria, fornecedor, produto com SKU único e filtrar catálogo', async () => {
    const cat = await request(app)
      .post('/api/v1/categorias')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ nome: 'Padaria Teste', descricao: 'Pães e bolos' });
    assert.equal(cat.status, 201);
    catId = cat.body.id;

    const forn = await request(app)
      .post('/api/v1/fornecedores')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ nome: 'Fornecedor Padaria Ltda' });
    assert.equal(forn.status, 201);
    fornId = forn.body.id;

    const prod = await request(app)
      .post('/api/v1/produtos')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({
        sku: 'PAO-TESTE',
        nome: 'Pão Francês Pacote',
        categoriaId: catId,
        fornecedorId: fornId,
        precoCusto: 4.5,
        precoVenda: 8.0,
        estoqueInicial: 12,
        estoqueMinimo: 10
      });
    assert.equal(prod.status, 201);
    assert.equal(prod.body.statusEstoque, 'normal');
    prodNovoId = prod.body.id;

    const dup = await request(app)
      .post('/api/v1/produtos')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({
        sku: 'pao-teste',
        nome: 'Duplicado',
        categoriaId: catId,
        precoCusto: 1,
        precoVenda: 2
      });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'SKU_DUPLICADO');

    const filtrados = await request(app)
      .get('/api/v1/produtos?statusEstoque=baixo')
      .set('Authorization', `Bearer ${operadorToken}`);
    assert.equal(filtrados.status, 200);
    assert.ok(filtrados.body.itens.some((p) => p.id === prodCafeId));
  });

  await t.test('CT04: Operador registra saída válida reduzindo saldo atomicamente', async () => {
    const res = await request(app)
      .post('/api/v1/movimentacoes')
      .set('Authorization', `Bearer ${operadorToken}`)
      .send({ produtoId: prodNovoId, tipo: 'saida', quantidade: 1, motivo: 'Venda balcão' });
    assert.equal(res.status, 201);
    assert.equal(res.body.saldoAnterior, 12);
    assert.equal(res.body.saldoAtual, 11);
  });

  await t.test('CT05: Saída acima do saldo é bloqueada (409) preservando estoque', async () => {
    const res = await request(app)
      .post('/api/v1/movimentacoes')
      .set('Authorization', `Bearer ${operadorToken}`)
      .send({ produtoId: prodNovoId, tipo: 'saida', quantidade: 50 });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'SALDO_INSUFICIENTE');

    const prod = await request(app).get(`/api/v1/produtos/${prodNovoId}`).set('Authorization', `Bearer ${operadorToken}`);
    assert.equal(prod.body.estoqueAtual, 11);
  });

  await t.test('CT06: Gerente registra entrada e ajuste manual com justificativa e auditoria', async () => {
    const ent = await request(app)
      .post('/api/v1/movimentacoes')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ produtoId: prodNovoId, tipo: 'entrada', quantidade: 4, motivo: 'Reposição rápida' });
    assert.equal(ent.status, 201);
    assert.equal(ent.body.saldoAtual, 15);

    const aj = await request(app)
      .post('/api/v1/movimentacoes')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ produtoId: prodNovoId, tipo: 'ajuste', quantidade: -2, motivo: 'Avaria na prateleira' });
    assert.equal(aj.status, 201);
    assert.equal(aj.body.saldoAtual, 13);
  });

  await t.test('CT07: Ajuste sem motivo (422) e entrada por operador (403) são bloqueados', async () => {
    const semMotivo = await request(app)
      .post('/api/v1/movimentacoes')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ produtoId: prodNovoId, tipo: 'ajuste', quantidade: -1, motivo: '' });
    assert.equal(semMotivo.status, 422);

    const opEntrada = await request(app)
      .post('/api/v1/movimentacoes')
      .set('Authorization', `Bearer ${operadorToken}`)
      .send({ produtoId: prodNovoId, tipo: 'entrada', quantidade: 5 });
    assert.equal(opEntrada.status, 403);
  });

  await t.test('CT08: Saída que atinge estoque mínimo gera alerta e notificação simulada', async () => {
    const saida = await request(app)
      .post('/api/v1/movimentacoes')
      .set('Authorization', `Bearer ${operadorToken}`)
      .send({ produtoId: prodNovoId, tipo: 'saida', quantidade: 3, motivo: 'Venda' });
    assert.equal(saida.status, 201);
    assert.equal(saida.body.saldoAtual, 10);
    assert.equal(saida.body.alertaGerado, true);

    const alertas = await request(app).get('/api/v1/alertas').set('Authorization', `Bearer ${operadorToken}`);
    assert.ok(alertas.body.itens.some((a) => a.id === prodNovoId && a.criticidade === 'baixo'));

    const notifs = await request(app).get('/api/v1/notificacoes').set('Authorization', `Bearer ${gerenteToken}`);
    assert.ok(notifs.body.itens.some((n) => n.recursoId === prodNovoId && n.tipo === 'estoque_minimo'));
  });

  await t.test('CT09: Criar pedido de reposição com total calculado e bloquear transição inválida', async () => {
    const ped = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({
        fornecedorId: fornId,
        itens: [{ produtoId: prodNovoId, quantidade: 5, custoUnitario: 4.0 }]
      });
    assert.equal(ped.status, 201);
    assert.equal(ped.body.valorTotal, 20);
    assert.equal(ped.body.status, 'pendente');

    await request(app)
      .patch(`/api/v1/pedidos/${ped.body.id}/status`)
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ status: 'cancelado' });

    const invalido = await request(app)
      .patch(`/api/v1/pedidos/${ped.body.id}/status`)
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ status: 'enviado' });
    assert.equal(invalido.status, 409);
    assert.equal(invalido.body.error.code, 'TRANSICAO_INVALIDA');
  });

  await t.test('CT10: Recebimento manual credita estoque uma única vez e rejeita repetição (409)', async () => {
    const ped = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({
        fornecedorId: fornId,
        itens: [{ produtoId: prodNovoId, quantidade: 5, custoUnitario: 4.0 }]
      });
    await request(app)
      .patch(`/api/v1/pedidos/${ped.body.id}/status`)
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ status: 'enviado' });

    const rec1 = await request(app)
      .post(`/api/v1/pedidos/${ped.body.id}/receber`)
      .set('Authorization', `Bearer ${gerenteToken}`);
    assert.equal(rec1.status, 200);
    assert.equal(rec1.body.status, 'recebido');

    const prod = await request(app).get(`/api/v1/produtos/${prodNovoId}`).set('Authorization', `Bearer ${gerenteToken}`);
    assert.equal(prod.body.estoqueAtual, 15);

    const rec2 = await request(app)
      .post(`/api/v1/pedidos/${ped.body.id}/receber`)
      .set('Authorization', `Bearer ${gerenteToken}`);
    assert.equal(rec2.status, 409);
    assert.equal(rec2.body.error.code, 'PEDIDO_JA_FINALIZADO');
  });

  await t.test('CT11: Webhook idempotente processa eventoRef único e ignora reenvio sem duplicar', async () => {
    const ped = await request(app)
      .post('/api/v1/pedidos')
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({
        fornecedorId: fornId,
        itens: [{ produtoId: prodNovoId, quantidade: 6, custoUnitario: 4.0 }]
      });
    await request(app)
      .patch(`/api/v1/pedidos/${ped.body.id}/status`)
      .set('Authorization', `Bearer ${gerenteToken}`)
      .send({ status: 'enviado' });

    const wh1 = await request(app)
      .post('/api/v1/integracoes/fornecedor/webhook')
      .set('X-Webhook-Secret', process.env.WEBHOOK_SECRET)
      .send({ eventoRef: 'EVT-TEST-100', pedidoRef: ped.body.codigoRef, status: 'confirmado' });
    assert.equal(wh1.status, 200);
    assert.equal(wh1.body.idempotente, false);
    assert.equal(wh1.body.pedidoStatus, 'recebido');

    const wh2 = await request(app)
      .post('/api/v1/integracoes/fornecedor/webhook')
      .set('X-Webhook-Secret', process.env.WEBHOOK_SECRET)
      .send({ eventoRef: 'EVT-TEST-100', pedidoRef: ped.body.codigoRef, status: 'confirmado' });
    assert.equal(wh2.status, 200);
    assert.equal(wh2.body.idempotente, true);

    const prod = await request(app).get(`/api/v1/produtos/${prodNovoId}`).set('Authorization', `Bearer ${gerenteToken}`);
    assert.equal(prod.body.estoqueAtual, 21);
  });

  await t.test('CT12: Operador vê só próprias movimentações; gerente vê todas e acessa resumo', async () => {
    const movOp = await request(app).get('/api/v1/movimentacoes').set('Authorization', `Bearer ${operadorToken}`);
    assert.equal(movOp.status, 200);
    assert.ok(movOp.body.itens.every((m) => m.usuarioId === operadorId));

    const movGer = await request(app).get('/api/v1/movimentacoes').set('Authorization', `Bearer ${gerenteToken}`);
    assert.ok(movGer.body.itens.some((m) => m.usuarioId !== operadorId));

    const resumoGer = await request(app).get('/api/v1/relatorios/resumo').set('Authorization', `Bearer ${gerenteToken}`);
    assert.equal(resumoGer.status, 200);
    assert.ok(resumoGer.body.totalProdutosAtivos >= 7);

    const resumoOp = await request(app).get('/api/v1/relatorios/resumo').set('Authorization', `Bearer ${operadorToken}`);
    assert.equal(resumoOp.status, 403);
  });

  await t.test('CT13: Auditoria registra ações críticas sem expor senhas ou tokens', async () => {
    const aud = await request(app).get('/api/v1/auditoria').set('Authorization', `Bearer ${adminToken}`);
    assert.equal(aud.status, 200);
    assert.ok(aud.body.itens.some((a) => a.acao === 'AJUSTE_ESTOQUE'));
    const raw = JSON.stringify(aud.body);
    assert.doesNotMatch(raw, /Demo@123|User@123|senhaHash/);
  });

  await t.test('CT14: Healthcheck responde 200 e catálogo atende meta de latência (RNF03)', async () => {
    const health = await request(app).get('/api/v1/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.database, 'up');

    const start = performance.now();
    const cat = await request(app).get('/api/v1/produtos').set('Authorization', `Bearer ${operadorToken}`);
    const elapsed = performance.now() - start;
    assert.equal(cat.status, 200);
    assert.ok(elapsed < 500, `Latência esperada < 500ms, obtida: ${elapsed.toFixed(2)}ms`);
  });
});
