import { apiFetch } from '../api.js';
import { hasRole } from '../auth.js';
import { icon } from '../icons.js';
import { badge, escapeHtml, formatDate, notify } from '../utils.js';

export async function renderAdmin(container) {
  const isAdmin = hasRole('admin');

  async function loadAndDraw() {
    const [notifData, usersData, auditData] = await Promise.all([
      apiFetch('/notificacoes'),
      isAdmin ? apiFetch('/usuarios') : Promise.resolve({ itens: [] }),
      isAdmin ? apiFetch('/auditoria') : Promise.resolve({ itens: [], total: 0 })
    ]);

    const activeUsers = usersData.itens.filter((u) => u.ativo).length;
    const notifRows = notifData.itens.map((n) => `
      <tr>
        <td>${badge(n.tipo, 'baixo')}</td>
        <td>${escapeHtml(n.destinatario)}</td>
        <td><strong>${escapeHtml(n.assunto)}</strong><br><small class="muted">${escapeHtml(n.mensagem)}</small></td>
        <td>${formatDate(n.criadoEm)}</td>
      </tr>
    `).join('') || '<tr><td colspan="4" class="muted">Sem notificações registradas.</td></tr>';

    const adminBlocks = isAdmin ? `
      <div class="grid-2 fade-in" style="margin-top:24px;">
        <div class="card">
          <h3>${icon('plus', 17)} Novo Usuário</h3>
          <form id="new-user-form" class="stack-form">
            <div class="field"><label for="u-nome">Nome</label><input id="u-nome" required></div>
            <div class="field"><label for="u-email">E-mail</label><input id="u-email" type="email" required></div>
            <div class="form-row">
              <div class="field"><label for="u-senha">Senha (mín. 6)</label><input id="u-senha" type="password" minlength="6" required></div>
              <div class="field">
                <label for="u-papel">Papel</label>
                <select id="u-papel">
                  <option value="operador">Operador</option>
                  <option value="gerente">Gerente</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
            <button type="submit" class="btn btn-primary">${icon('plus', 15)} Criar Conta</button>
          </form>
        </div>

        <div class="card">
          <h3>${icon('users', 17)} Usuários Cadastrados (${usersData.itens.length})</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Nome / E-mail</th><th>Papel</th><th>Status</th><th>Ação</th></tr></thead>
              <tbody>
                ${usersData.itens.map((u) => `
                  <tr>
                    <td>${escapeHtml(u.nome)}<br><small class="muted">${escapeHtml(u.email)}</small></td>
                    <td>${escapeHtml(u.papel)}</td>
                    <td>${u.ativo ? badge('ativo', 'ativo') : badge('inativo', 'inativo')}</td>
                    <td>
                      <button type="button" class="btn btn-secondary btn-sm" data-toggle-user="${u.id}" data-ativo="${u.ativo}">
                        ${u.ativo ? 'Desativar' : 'Ativar'}
                      </button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card fade-in" style="margin-top:24px;">
        <h3>${icon('shield', 18)} Trilha de Auditoria (${auditData.total ?? auditData.itens.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Ação</th><th>Recurso</th><th>Ator</th><th>Detalhes</th><th>Data</th></tr></thead>
            <tbody>
              ${auditData.itens.map((a) => `
                <tr>
                  <td><code>${escapeHtml(a.acao)}</code></td>
                  <td>${escapeHtml(a.recurso)} ${a.recursoId ? `#${a.recursoId}` : ''}</td>
                  <td>${escapeHtml(a.atorNome || 'Sistema/Webhook')}</td>
                  <td><code>${escapeHtml(JSON.stringify(a.detalhes))}</code></td>
                  <td>${formatDate(a.criadoEm)}</td>
                </tr>
              `).join('') || '<tr><td colspan="5" class="muted">Sem eventos de auditoria.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    ` : '';

    container.innerHTML = `
      <div class="grid-kpi fade-in">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Notificações Emitidas</span><span class="kpi-icon kpi-icon-warn">${icon('bell', 18)}</span></div>
          <div class="kpi-value">${notifData.itens.length}</div>
        </div>
        ${isAdmin ? `
          <div class="kpi-card">
            <div class="kpi-top"><span class="kpi-label">Contas Ativas</span><span class="kpi-icon kpi-icon-ok">${icon('users', 18)}</span></div>
            <div class="kpi-value">${activeUsers} / ${usersData.itens.length}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-top"><span class="kpi-label">Eventos Auditados</span><span class="kpi-icon kpi-icon-accent">${icon('shield', 18)}</span></div>
            <div class="kpi-value">${auditData.total ?? auditData.itens.length}</div>
          </div>
        ` : ''}
      </div>

      <div class="card fade-in">
        <h2>${icon('bell', 18)} Central de Notificações (${notifData.itens.length})</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tipo</th><th>Destinatário</th><th>Assunto e Mensagem</th><th>Data</th></tr></thead>
            <tbody>${notifRows}</tbody>
          </table>
        </div>
      </div>
      ${adminBlocks}
    `;

    if (isAdmin) {
      document.getElementById('new-user-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiFetch('/usuarios', {
            method: 'POST',
            body: {
              nome: document.getElementById('u-nome').value,
              email: document.getElementById('u-email').value,
              senha: document.getElementById('u-senha').value,
              papel: document.getElementById('u-papel').value
            }
          });
          notify('Usuário criado e registrado na auditoria.');
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });

      container.querySelectorAll('[data-toggle-user]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const currentlyActive = btn.dataset.ativo === 'true';
          try {
            await apiFetch(`/usuarios/${btn.dataset.toggleUser}`, {
              method: 'PATCH',
              body: { ativo: !currentlyActive }
            });
            notify(currentlyActive ? 'Conta desativada.' : 'Conta reativada.');
            await loadAndDraw();
          } catch (err) {
            notify(err.message, true);
          }
        });
      });
    }
  }

  await loadAndDraw();
}
