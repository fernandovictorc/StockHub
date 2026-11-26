/**
 * Script de validação pós-deploy no Render (ou ambiente local).
 * Uso: node scripts/validate-render.mjs https://seu-servico.onrender.com
 */
const baseUrl = (process.argv[2] || process.env.RENDER_URL || '').replace(/\/+$/, '');

if (!baseUrl || !/^https?:\/\//i.test(baseUrl)) {
  console.error('Uso: node scripts/validate-render.mjs https://seu-servico.onrender.com');
  process.exit(1);
}

async function callApi(path, options = {}) {
  const start = performance.now();
  const res = await fetch(`${baseUrl}${path}`, options);
  const durationMs = Number((performance.now() - start).toFixed(2));
  const text = await res.text();
  let body = text;
  try {
    body = JSON.parse(text);
  } catch {
    // HTML or plain text response
  }
  return { status: res.status, durationMs, body };
}

function assertCheck(condition, label, detail) {
  if (!condition) {
    console.error(`[FALHA] ${label}: ${detail}`);
    process.exitCode = 1;
    return false;
  }
  console.log(`[OK] ${label} (${detail})`);
  return true;
}

async function main() {
  console.log(`Validando StockHub online em: ${baseUrl}\n`);

  const health = await callApi('/api/v1/health');
  assertCheck(health.status === 200 && health.body?.database === 'up', 'Healthcheck /api/v1/health', `HTTP ${health.status}, db=${health.body?.database}, ${health.durationMs}ms`);

  const home = await callApi('/');
  assertCheck(home.status === 200 && String(home.body).includes('StockHub'), 'Frontend HTML GET /', `HTTP ${home.status}, ${home.durationMs}ms`);

  const loginAdmin = await callApi('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@stockhub.local', senha: 'Demo@123' })
  });
  assertCheck(loginAdmin.status === 200 && Boolean(loginAdmin.body?.token), 'Login Admin JWT', `HTTP ${loginAdmin.status}`);
  const adminToken = loginAdmin.body?.token || '';

  const loginOp = await callApi('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'operador@stockhub.local', senha: 'Demo@123' })
  });
  assertCheck(loginOp.status === 200 && Boolean(loginOp.body?.token), 'Login Operador JWT', `HTTP ${loginOp.status}`);
  const opToken = loginOp.body?.token || '';

  const prods = await callApi('/api/v1/produtos', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assertCheck(prods.status === 200 && Array.isArray(prods.body?.itens), 'Catálogo GET /api/v1/produtos', `HTTP ${prods.status}, itens=${prods.body?.itens?.length}, latência=${prods.durationMs}ms`);

  const rbacNeg = await callApi('/api/v1/produtos', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opToken}`
    },
    body: JSON.stringify({ sku: 'TEST', nome: 'Bloqueado', categoriaId: 1, precoCusto: 1, precoVenda: 2 })
  });
  assertCheck(rbacNeg.status === 403, 'RBAC Operador bloqueado em POST /produtos', `HTTP ${rbacNeg.status}`);

  const alertas = await callApi('/api/v1/alertas', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assertCheck(alertas.status === 200 && typeof alertas.body?.total === 'number', 'Alertas GET /api/v1/alertas', `HTTP ${alertas.status}, emAlerta=${alertas.body?.total}`);

  const resumo = await callApi('/api/v1/relatorios/resumo', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assertCheck(resumo.status === 200 && typeof resumo.body?.totalProdutosAtivos === 'number', 'Painel GET /api/v1/relatorios/resumo', `HTTP ${resumo.status}, ativos=${resumo.body?.totalProdutosAtivos}`);

  const auditoria = await callApi('/api/v1/auditoria', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assertCheck(auditoria.status === 200 && Array.isArray(auditoria.body?.itens), 'Auditoria GET /api/v1/auditoria', `HTTP ${auditoria.status}, registros=${auditoria.body?.total}`);

  console.log('\nValidação concluída.');
}

main().catch((err) => {
  console.error('Erro ao validar aplicação online:', err.message);
  process.exit(1);
});
