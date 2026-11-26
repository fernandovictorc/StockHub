import { apiFetch } from '../api.js';
import { icon } from '../icons.js';
import { badge, escapeHtml, formatCurrency, formatDate, notify } from '../utils.js';

export async function renderPedidos(container) {
  let selectedDetail = null;

  async function loadAndDraw() {
    const [pedidosData, fornsData, prodsData] = await Promise.all([
      apiFetch('/pedidos'),
      apiFetch('/fornecedores?ativo=true'),
      apiFetch('/produtos?ativo=true&limit=100')
    ]);

    const pedidos = pedidosData.itens || [];
    const abertos = pedidos.filter((p) => ['pendente', 'enviado'].includes(p.status));
    const recebidos = pedidos.filter((p) => p.status === 'recebido');
    const valorAberto = abertos.reduce((acc, p) => acc + Number(p.valorTotal || 0), 0);

    const fornOptions = fornsData.itens.map((f) => `<option value="${f.id}">${escapeHtml(f.nome)}</option>`).join('');
    const prodOptions = prodsData.itens.map((p) =>
      `<option value="${p.id}" data-custo="${p.precoCusto}">${escapeHtml(p.sku)} — ${escapeHtml(p.nome)}</option>`
    ).join('');

    const rows = pedidos.length
      ? pedidos.map((p) => {
          const canSend = p.status === 'pendente';
          const canReceive = p.status === 'pendente' || p.status === 'enviado';
          const canCancel = p.status === 'pendente' || p.status === 'enviado';
          return `
            <tr>
              <td><code>${escapeHtml(p.codigoRef)}</code></td>
              <td>${escapeHtml(p.fornecedorNome)}</td>
              <td>${badge(p.status, p.status)}</td>
              <td><strong>${formatCurrency(p.valorTotal)}</strong></td>
              <td>${formatDate(p.criadoEm)}</td>
              <td>
                <div class="action-row">
                  <button type="button" class="btn btn-secondary btn-sm" data-detalhe="${p.id}">Itens</button>
                  ${canSend ? `<button type="button" class="btn btn-secondary btn-sm" data-enviar="${p.id}">${icon('send', 13)} Enviar</button>` : ''}
                  ${canReceive ? `<button type="button" class="btn btn-primary btn-sm" data-receber="${p.id}">${icon('check', 13)} Receber</button>` : ''}
                  ${canCancel ? `<button type="button" class="btn btn-danger btn-sm" data-cancelar="${p.id}">Cancelar</button>` : ''}
                </div>
              </td>
            </tr>
          `;
        }).join('')
      : '<tr><td colspan="6" class="muted">Nenhum pedido de reposição registrado.</td></tr>';

    container.innerHTML = `
      <div class="grid-kpi fade-in">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Total de Pedidos</span><span class="kpi-icon kpi-icon-neutral">${icon('truck', 18)}</span></div>
          <div class="kpi-value">${pedidos.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Em Aberto / Trânsito</span><span class="kpi-icon kpi-icon-warn">${icon('clock', 18)}</span></div>
          <div class="kpi-value">${abertos.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Recebidos</span><span class="kpi-icon kpi-icon-ok">${icon('check', 18)}</span></div>
          <div class="kpi-value">${recebidos.length}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Valor em Aberto</span><span class="kpi-icon kpi-icon-accent">${icon('dollar', 18)}</span></div>
          <div class="kpi-value">${formatCurrency(valorAberto)}</div>
        </div>
      </div>

      <div class="grid-2 fade-in">
        <div class="card">
          <h2>${icon('plus', 17)} Novo Pedido de Reposição</h2>
          <form id="novo-pedido-form" class="stack-form">
            <div class="field">
              <label for="ped-forn">Fornecedor</label>
              <select id="ped-forn" required>${fornOptions}</select>
            </div>
            <div class="form-row">
              <div class="field">
                <label for="ped-prod">Produto</label>
                <select id="ped-prod" required>${prodOptions}</select>
              </div>
              <div class="field">
                <label for="ped-qtd">Quantidade</label>
                <input id="ped-qtd" type="number" min="1" required value="10">
              </div>
              <div class="field">
                <label for="ped-custo">Custo Unitário (R$)</label>
                <input id="ped-custo" type="number" step="0.01" min="0" required value="${prodsData.itens[0]?.precoCusto ?? 0}">
              </div>
            </div>
            <button type="submit" class="btn btn-primary">${icon('plus', 15)} Criar Pedido</button>
          </form>
        </div>

        <div class="card">
          <h2>${icon('webhook', 17)} Confirmação de Entrega via Webhook</h2>
          <p class="muted">Processa confirmações enviadas pelo fornecedor para <code>/api/v1/integracoes/fornecedor/webhook</code> com proteção contra duplicidade.</p>
          <form id="webhook-form" class="stack-form">
            <div class="form-row">
              <div class="field"><label for="wh-ref">Código do Pedido (pedidoRef)</label><input id="wh-ref" required placeholder="PED-0001"></div>
              <div class="field"><label for="wh-evt">Chave Única do Evento (eventoRef)</label><input id="wh-evt" required placeholder="EVT-0001"></div>
            </div>
            <div class="field"><label for="wh-secret">X-Webhook-Secret</label><input id="wh-secret" type="password" required placeholder="Informe o segredo configurado no servidor"></div>
            <button type="submit" class="btn btn-secondary">${icon('webhook', 15)} Confirmar Recebimento via Webhook</button>
          </form>
        </div>
      </div>

      <div class="card fade-in">
        <h2>${icon('truck', 18)} Pedidos de Reposição (${pedidos.length})</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Código</th><th>Fornecedor</th><th>Status</th><th>Valor Total</th><th>Criado em</th><th>Ações</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>

      ${selectedDetail ? `
        <div class="card fade-in" style="margin-top:24px;">
          <div class="section-inline-head">
            <h3 style="margin:0;">Itens do Pedido <code>${escapeHtml(selectedDetail.codigoRef)}</code> (${badge(selectedDetail.status, selectedDetail.status)})</h3>
            <button type="button" class="btn btn-secondary btn-sm" id="fechar-detalhe-ped">Fechar</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>SKU</th><th>Produto</th><th>Quantidade</th><th>Custo Unitário</th><th>Subtotal</th></tr></thead>
              <tbody>
                ${selectedDetail.itens.map((i) => `
                  <tr>
                    <td><code>${escapeHtml(i.sku)}</code></td>
                    <td>${escapeHtml(i.produtoNome)}</td>
                    <td>${i.quantidade}</td>
                    <td>${formatCurrency(i.custoUnitario)}</td>
                    <td><strong>${formatCurrency(i.quantidade * i.custoUnitario)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}
    `;

    const prodSelect = document.getElementById('ped-prod');
    prodSelect.addEventListener('change', () => {
      const opt = prodSelect.selectedOptions[0];
      if (opt?.dataset.custo) {
        document.getElementById('ped-custo').value = opt.dataset.custo;
      }
    });

    document.getElementById('novo-pedido-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch('/pedidos', {
          method: 'POST',
          body: {
            fornecedorId: Number(document.getElementById('ped-forn').value),
            itens: [
              {
                produtoId: Number(document.getElementById('ped-prod').value),
                quantidade: Number.parseInt(document.getElementById('ped-qtd').value, 10),
                custoUnitario: Number(document.getElementById('ped-custo').value)
              }
            ]
          }
        });
        notify(`Pedido ${res.codigoRef} criado com sucesso.`);
        await loadAndDraw();
      } catch (err) {
        notify(err.message, true);
      }
    });

    document.getElementById('webhook-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch('/integracoes/fornecedor/webhook', {
          method: 'POST',
          skipAuthRedirect: true,
          headers: {
            'X-Webhook-Secret': document.getElementById('wh-secret').value
          },
          body: {
            eventoRef: document.getElementById('wh-evt').value,
            pedidoRef: document.getElementById('wh-ref').value,
            status: 'confirmado'
          }
        });
        notify(res.idempotente ? 'Webhook repetido: ignorado com idempotência!' : `Pedido ${res.codigoRef} confirmado via webhook.`);
        await loadAndDraw();
      } catch (err) {
        notify(err.message, true);
      }
    });

    container.querySelectorAll('[data-detalhe]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          selectedDetail = await apiFetch(`/pedidos/${btn.dataset.detalhe}`);
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });
    });

    document.getElementById('fechar-detalhe-ped')?.addEventListener('click', () => {
      selectedDetail = null;
      loadAndDraw();
    });

    container.querySelectorAll('[data-enviar]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiFetch(`/pedidos/${btn.dataset.enviar}/status`, { method: 'PATCH', body: { status: 'enviado' } });
          notify('Pedido enviado ao fornecedor.');
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });
    });

    container.querySelectorAll('[data-receber]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const res = await apiFetch(`/pedidos/${btn.dataset.receber}/receber`, { method: 'POST' });
          notify(`Pedido ${res.codigoRef} recebido e estoque incrementado.`);
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });
    });

    container.querySelectorAll('[data-cancelar]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiFetch(`/pedidos/${btn.dataset.cancelar}/status`, { method: 'PATCH', body: { status: 'cancelado' } });
          notify('Pedido cancelado.');
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });
    });
  }

  await loadAndDraw();
}
