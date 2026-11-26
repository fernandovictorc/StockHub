import { apiFetch } from '../api.js';
import { hasRole } from '../auth.js';
import { icon } from '../icons.js';
import { badge, escapeHtml, formatDate, notify } from '../utils.js';

export async function renderMovimentacoes(container) {
  const canAdjust = hasRole('gerente', 'admin');
  let filterTipo = '';

  async function loadAndDraw() {
    const queryStr = filterTipo ? `?tipo=${encodeURIComponent(filterTipo)}` : '';
    const [prodsData, movsData] = await Promise.all([
      apiFetch('/produtos?ativo=true&limit=100'),
      apiFetch(`/movimentacoes${queryStr}`)
    ]);

    const itens = movsData.itens || [];
    const totalEntradas = itens.filter((m) => m.tipo === 'entrada').reduce((acc, m) => acc + Math.abs(m.quantidade), 0);
    const totalSaidas = itens.filter((m) => m.tipo === 'saida').reduce((acc, m) => acc + Math.abs(m.quantidade), 0);
    const totalAjustes = itens.filter((m) => m.tipo === 'ajuste').length;

    const prodOptions = prodsData.itens.map((p) =>
      `<option value="${p.id}">${escapeHtml(p.sku)} — ${escapeHtml(p.nome)} (saldo: ${p.estoqueAtual})</option>`
    ).join('');

    const tipoOptions = canAdjust
      ? '<option value="saida">Saída (Venda/Baixa)</option><option value="entrada">Entrada</option><option value="ajuste">Ajuste Manual (Auditado)</option>'
      : '<option value="saida">Saída (Venda/Baixa)</option>';

    const rows = itens.length
      ? itens.map((m) => {
          const deltaLabel = m.tipo === 'saida'
            ? `<span class="delta-neg">-${Math.abs(m.quantidade)}</span>`
            : m.quantidade >= 0
              ? `<span class="delta-pos">+${m.quantidade}</span>`
              : `<span class="delta-neg">${m.quantidade}</span>`;
          return `
            <tr>
              <td>#${m.id}</td>
              <td><code>${escapeHtml(m.sku)}</code> ${escapeHtml(m.produtoNome)}</td>
              <td>${badge(m.tipo, m.tipo)}</td>
              <td><strong>${deltaLabel}</strong></td>
              <td>${m.saldoAnterior} → <strong>${m.saldoAtual}</strong></td>
              <td>${escapeHtml(m.motivo || '-')}</td>
              <td>${escapeHtml(m.usuarioNome)}</td>
              <td>${formatDate(m.criadoEm)}</td>
            </tr>
          `;
        }).join('')
      : '<tr><td colspan="8" class="muted">Nenhuma movimentação registrada.</td></tr>';

    container.innerHTML = `
      <div class="grid-kpi fade-in">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Registros no Histórico</span><span class="kpi-icon kpi-icon-neutral">${icon('arrows', 18)}</span></div>
          <div class="kpi-value">${movsData.total}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Unidades Entrada</span><span class="kpi-icon kpi-icon-ok">${icon('arrowUp', 18)}</span></div>
          <div class="kpi-value">+${totalEntradas}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Unidades Saída</span><span class="kpi-icon kpi-icon-err">${icon('arrowDown', 18)}</span></div>
          <div class="kpi-value">-${totalSaidas}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Ajustes Auditados</span><span class="kpi-icon kpi-icon-warn">${icon('shield', 18)}</span></div>
          <div class="kpi-value">${totalAjustes}</div>
        </div>
      </div>

      <div class="card fade-in" style="margin-bottom:24px;">
        <h2>${icon('arrows', 18)} Registrar Movimentação de Estoque</h2>
        <form id="mov-form" class="stack-form">
          <div class="form-row">
            <div class="field">
              <label for="m-prod">Produto</label>
              <select id="m-prod" required>${prodOptions}</select>
            </div>
            <div class="field">
              <label for="m-tipo">Tipo</label>
              <select id="m-tipo" required>${tipoOptions}</select>
            </div>
            <div class="field">
              <label for="m-qtd">Quantidade (ou delta +/- no ajuste)</label>
              <input id="m-qtd" type="number" required value="1">
            </div>
          </div>
          <div class="field">
            <label for="m-motivo">Motivo / Observação (obrigatório em ajuste)</label>
            <input id="m-motivo" placeholder="Ex.: Venda balcão ou Quebra inventário">
          </div>
          <div>
            <button type="submit" class="btn btn-primary">${icon('check', 15)} Registrar Movimentação</button>
          </div>
        </form>
      </div>

      <div class="card fade-in">
        <div class="inline-form" style="justify-content:space-between;">
          <h2 style="margin:0;">${icon('clock', 18)} Histórico de Movimentações (${movsData.total})</h2>
          <div class="field">
            <label for="m-filter-tipo">Filtrar por tipo</label>
            <select id="m-filter-tipo">
              <option value="">Todos</option>
              <option value="saida" ${filterTipo === 'saida' ? 'selected' : ''}>Saída</option>
              <option value="entrada" ${filterTipo === 'entrada' ? 'selected' : ''}>Entrada</option>
              <option value="ajuste" ${filterTipo === 'ajuste' ? 'selected' : ''}>Ajuste</option>
            </select>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>ID</th><th>Produto</th><th>Tipo</th><th>Variação</th><th>Saldo</th><th>Motivo</th><th>Responsável</th><th>Data</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('m-filter-tipo').addEventListener('change', async (e) => {
      filterTipo = e.target.value;
      await loadAndDraw();
    });

    document.getElementById('mov-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await apiFetch('/movimentacoes', {
          method: 'POST',
          body: {
            produtoId: Number(document.getElementById('m-prod').value),
            tipo: document.getElementById('m-tipo').value,
            quantidade: Number.parseInt(document.getElementById('m-qtd').value, 10),
            motivo: document.getElementById('m-motivo').value
          }
        });
        const alertNote = res.alertaGerado ? ' Alerta de estoque mínimo disparado!' : '';
        notify(`Movimentação #${res.movimentacaoId} salva. Saldo: ${res.saldoAnterior} → ${res.saldoAtual}.${alertNote}`);
        await loadAndDraw();
      } catch (err) {
        notify(err.message, true);
      }
    });
  }

  await loadAndDraw();
}
