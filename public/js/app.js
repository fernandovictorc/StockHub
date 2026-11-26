import { apiFetch, onUnauthorized } from './api.js';
import { clearSession, getCurrentUser, getToken, hasRole, saveSession } from './auth.js';
import { icon } from './icons.js';
import { initLanding } from './landing.js';
import { escapeHtml, notify } from './utils.js';
import { renderPainel } from './pages/painel.js';
import { renderProdutos } from './pages/produtos.js';
import { renderMovimentacoes } from './pages/movimentacoes.js';
import { renderPedidos } from './pages/pedidos.js';
import { renderAdmin } from './pages/admin.js';

const loginView = document.getElementById('login-view');
const appShell = document.getElementById('app-shell');
const mainNav = document.getElementById('main-nav');
const userInfo = document.getElementById('user-info');
const pageContent = document.getElementById('page-content');
const authModal = document.getElementById('authModal');
const closeAuthModalBtn = document.getElementById('closeAuthModal');

let activeTab = 'painel';

function getTabsForCurrentUser() {
  const tabs = [
    { id: 'painel', label: 'Painel & Alertas', iconName: 'dashboard' },
    { id: 'produtos', label: 'Produtos', iconName: 'package' },
    { id: 'movimentacoes', label: 'Movimentações', iconName: 'arrows' }
  ];
  if (hasRole('gerente', 'admin')) {
    tabs.push({ id: 'pedidos', label: 'Pedidos Reposição', iconName: 'truck' });
    tabs.push({
      id: 'admin',
      label: hasRole('admin') ? 'Admin & Auditoria' : 'Notificações',
      iconName: hasRole('admin') ? 'shield' : 'bell'
    });
  }
  return tabs;
}

function renderNav() {
  const tabs = getTabsForCurrentUser();
  if (!tabs.some((t) => t.id === activeTab)) {
    activeTab = 'painel';
  }

  mainNav.innerHTML = tabs
    .map((t) => `
      <button type="button" class="nav-btn ${t.id === activeTab ? 'active' : ''}" data-tab="${t.id}">
        ${icon(t.iconName, 16)}
        <span>${t.label}</span>
      </button>
    `)
    .join('');

  mainNav.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.tab));
  });
}

async function navigateTo(tabId) {
  activeTab = tabId;
  renderNav();
  pageContent.innerHTML = '<div class="card loading-card"><span class="spinner" aria-hidden="true"></span><span>Carregando dados...</span></div>';

  try {
    if (tabId === 'painel') await renderPainel(pageContent, { onGoTo: navigateTo });
    else if (tabId === 'produtos') await renderProdutos(pageContent);
    else if (tabId === 'movimentacoes') await renderMovimentacoes(pageContent);
    else if (tabId === 'pedidos') await renderPedidos(pageContent);
    else if (tabId === 'admin') await renderAdmin(pageContent);
  } catch (err) {
    pageContent.innerHTML = `<div class="card"><p class="muted">Falha ao carregar seção: ${escapeHtml(err.message)}</p></div>`;
    notify(err.message, true);
  }
}

function openAuthModal() {
  if (!authModal) return;
  authModal.classList.add('is-open');
  document.body.style.overflow = 'hidden';
  document.getElementById('modal-login-email')?.focus();
}

function closeAuthModal() {
  if (!authModal) return;
  authModal.classList.remove('is-open');
  document.body.style.overflow = '';
}

function showAuthenticatedShell() {
  closeAuthModal();
  const user = getCurrentUser();
  loginView.classList.add('hidden');
  appShell.classList.remove('hidden');
  userInfo.innerHTML = `${icon('users', 14)} <span>${escapeHtml(user.nome)} · <strong>${escapeHtml(user.papel)}</strong></span>`;
  navigateTo('painel');
}

function showLoginScreen() {
  appShell.classList.add('hidden');
  loginView.classList.remove('hidden');
}

async function performLogin(email, senha) {
  try {
    const res = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, senha }
    });
    saveSession(res.token, res.usuario);
    notify(`Bem-vindo, ${res.usuario.nome}!`);
    showAuthenticatedShell();
  } catch (err) {
    notify(err.message, true);
  }
}

onUnauthorized(() => {
  notify('Sessão expirada. Faça login novamente.', true);
  showLoginScreen();
});

closeAuthModalBtn?.addEventListener('click', closeAuthModal);
authModal?.addEventListener('click', (e) => {
  if (e.target === authModal) closeAuthModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeAuthModal();
});

document.getElementById('login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  await performLogin(
    document.getElementById('login-email').value,
    document.getElementById('login-senha').value
  );
});

document.getElementById('modal-login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  await performLogin(
    document.getElementById('modal-login-email').value,
    document.getElementById('modal-login-senha').value
  );
});

document.querySelectorAll('[data-demo-email]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById('login-email').value = btn.dataset.demoEmail;
    document.getElementById('login-senha').focus();
  });
});

document.querySelectorAll('[data-modal-demo]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById('modal-login-email').value = btn.dataset.modalDemo;
    document.getElementById('modal-login-senha').focus();
  });
});

document.getElementById('logout-btn')?.addEventListener('click', () => {
  clearSession();
  showLoginScreen();
});

async function bootstrap() {
  initLanding({
    onOpenLogin: openAuthModal,
    onSelectRoleEmail: (email) => {
      document.getElementById('login-email').value = email;
      document.getElementById('login-senha').focus();
    },
    onShowToast: (msg) => notify(msg)
  });

  if (!getToken() || !getCurrentUser()) {
    showLoginScreen();
    return;
  }
  try {
    const me = await apiFetch('/auth/me');
    saveSession(getToken(), me);
    showAuthenticatedShell();
  } catch {
    clearSession();
    showLoginScreen();
  }
}

bootstrap();
