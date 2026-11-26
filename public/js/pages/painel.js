import { apiFetch } from '../api.js';
import { hasRole } from '../auth.js';
import { icon } from '../icons.js';
import { badge, escapeHtml, formatCurrency, formatDate } from '../utils.js';

export async function renderPainel(container, { onGoTo }) {
  const canSeeResumo = hasRole('gerente', 'admin');
  const [alertas, prodsData, resumo] = await Promise.all([
    apiFetch('/alertas'),
    apiFetch('/produtos?ativo=true&limit=100'),
    canSeeResumo ? apiFetch('/relatorios/resumo') : Promise.resolve(null)
  ]);

  const produtos = prodsData.itens || [];
  const totalAtivos = produtos.length;
  const countNormal = produtos.filter((p) => p.statusEstoque === 'normal').length;
  const countBaixo = produtos.filter((p) => p.statusEstoque === 'baixo').length;
  const countZerado = produtos.filter((p) => p.statusEstoque === 'zerado').length;

  const pct = (n) => (totalAtivos > 0 ? Math.round((n / totalAtivos) * 100) : 0);
  const pctNormal = pct(countNormal);
  const pctBaixo = pct(countBaixo);
  const pctZerado = Math.max(0, 100 - pctNormal - pctBaixo);

  const margemEstimada = resumo ? Math.max(0, resumo.valorTotalVenda - resumo.valorTotalCusto) : 0;

  const kpiHtml = resumo
    ? `
      <div class="grid-kpi fade-in">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Produtos Ativos</span>
            <span class="kpi-icon kpi-icon-neutral">${icon('package', 18)}</span>
          </div>
          <div class="kpi-value">${resumo.totalProdutosAtivos}</div>
          <div class="kpi-sub">${pctNormal}% com estoque saudável</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Itens em Alerta</span>
            <span class="kpi-icon kpi-icon-warn">${icon('alert', 18)}</span>
          </div>
          <div class="kpi-value">${resumo.produtosEmAlerta}</div>
          <div class="kpi-sub"><span class="dot-pulse"></span>${resumo.produtosZerados} zerado(s) no momento</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Pedidos Abertos</span>
            <span class="kpi-icon kpi-icon-accent">${icon('truck', 18)}</span>
          </div>
          <div class="kpi-value">${resumo.pedidosAbertos}</div>
          <div class="kpi-sub">Pendentes ou em trânsito</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Valor em Estoque</span>
            <span class="kpi-icon kpi-icon-ok">${icon('dollar', 18)}</span>
          </div>
          <div class="kpi-value">${formatCurrency(resumo.valorTotalVenda)}</div>
          <div class="kpi-sub">Margem est.: ${formatCurrency(margemEstimada)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Movimentações (7d)</span>
            <span class="kpi-icon kpi-icon-neutral">${icon('trendUp', 18)}</span>
          </div>
          <div class="kpi-value">${resumo.movimentacoesUltimos7Dias}</div>
          <div class="kpi-sub">Entradas, saídas e ajustes</div>
        </div>
      </div>
    `
    : `
      <div class="card fade-in" style="margin-bottom:24px;">
        <div class="card-title-row">
          <span class="kpi-icon kpi-icon-accent">${icon('arrows', 18)}</span>
          <div>
            <h2>Atalho Operacional</h2>
            <p class="muted">Consulte o catálogo e registre saídas/vendas diretamente na aba de Movimentações.</p>
          </div>
        </div>
        <div style="margin-top:14px;">
          <button type="button" class="btn btn-primary" id="btn-atalho-saida">${icon('arrowDown', 16)} Registrar Saída de Estoque</button>
        </div>
      </div>
    `;

  const healthBarHtml = `
    <div class="card fade-in" style="margin-bottom:24px;">
      <div class="section-inline-head">
        <div>
          <h2>${icon('shield', 18)} Saúde Geral do Estoque</h2>
          <p class="muted">Distribuição instantânea dos ${totalAtivos} SKU(s) ativos por faixa de reposição.</p>
        </div>
        <div class="health-legend">
          <span><i class="legend-dot dot-ok"></i>Normal (${countNormal})</span>
          <span><i class="legend-dot dot-warn"></i>Baixo (${countBaixo})</span>
          <span><i class="legend-dot dot-err"></i>Zerado (${countZerado})</span>
        </div>
      </div>
      <div class="stacked-bar" role="img" aria-label="Distribuição do estoque: ${pctNormal}% normal, ${pctBaixo}% baixo, ${pctZerado}% zerado">
        <div class="bar-seg seg-ok" style="width:${pctNormal}%"></div>
        <div class="bar-seg seg-warn" style="width:${pctBaixo}%"></div>
        <div class="bar-seg seg-err" style="width:${totalAtivos ? pctZerado : 0}%"></div>
      </div>
    </div>
  `;

  const alertasRows = alertas.itens.length
    ? alertas.itens.map((a) => {
        const ratio = a.estoqueMinimo > 0 ? Math.min(100, Math.round((a.estoqueAtual / a.estoqueMinimo) * 100)) : 0;
        const fillClass = a.criticidade === 'zerado' ? 'seg-err' : 'seg-warn';
        return `
          <tr>
            <td><code>${escapeHtml(a.sku)}</code></td>
            <td><strong>${escapeHtml(a.nome)}</strong></td>
            <td>
              <div class="stock-meter">
                <span class="stock-meter-text"><strong>${a.estoqueAtual}</strong> / min ${a.estoqueMinimo}</span>
                <div class="meter-track"><div class="meter-fill ${fillClass}" style="width:${ratio}%"></div></div>
              </div>
            </td>
            <td>${badge(a.criticidade, a.criticidade)}</td>
            <td>${escapeHtml(a.fornecedorNome || '-')}</td>
          </tr>
        `;
      }).join('')
    : '<tr><td colspan="5" class="muted">Nenhum produto em alerta de estoque mínimo.</td></tr>';

  const recentHtml = resumo
    ? `
      <div class="card fade-in">
        <h3>${icon('clock', 18)} Últimas Movimentações</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>SKU</th><th>Produto</th><th>Tipo</th><th>Qtd</th><th>Saldo</th><th>Data</th></tr>
            </thead>
            <tbody>
              ${resumo.ultimasMovimentacoes.map((m) => `
                <tr>
                  <td><code>${escapeHtml(m.sku)}</code></td>
                  <td>${escapeHtml(m.produtoNome)}</td>
                  <td>${badge(m.tipo, m.tipo)}</td>
                  <td><strong>${m.tipo === 'saida' ? `-${Math.abs(m.quantidade)}` : m.quantidade > 0 ? `+${m.quantidade}` : m.quantidade}</strong></td>
                  <td>${m.saldoAtual}</td>
                  <td>${formatDate(m.criadoEm)}</td>
                </tr>
              `).join('') || '<tr><td colspan="6" class="muted">Sem movimentações recentes.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `
    : '';

  container.innerHTML = `
    ${kpiHtml}
    ${healthBarHtml}
    <div class="card fade-in" style="margin-bottom:24px;">
      <div class="section-inline-head">
        <h2>${icon('alert', 18)} Alertas de Estoque Mínimo (${alertas.total})</h2>
        ${hasRole('gerente', 'admin') && alertas.total > 0 ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-ir-pedidos">${icon('truck', 15)} Abrir Pedidos</button>` : ''}
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>SKU</th><th>Produto</th><th>Nível vs. Mínimo</th><th>Criticidade</th><th>Fornecedor</th></tr>
          </thead>
          <tbody>${alertasRows}</tbody>
        </table>
      </div>
    </div>
    ${recentHtml}
  `;

  const atalhoBtn = document.getElementById('btn-atalho-saida');
  if (atalhoBtn && onGoTo) {
    atalhoBtn.addEventListener('click', () => onGoTo('movimentacoes'));
  }
  const irPedidosBtn = document.getElementById('btn-ir-pedidos');
  if (irPedidosBtn && onGoTo) {
    irPedidosBtn.addEventListener('click', () => onGoTo('pedidos'));
  }
}
