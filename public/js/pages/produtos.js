import { apiFetch } from '../api.js';
import { hasRole } from '../auth.js';
import { icon } from '../icons.js';
import { badge, escapeHtml, formatCurrency, notify } from '../utils.js';

export async function renderProdutos(container) {
  const canEdit = hasRole('gerente', 'admin');
  let filters = { q: '', categoriaId: '', statusEstoque: '', ativo: 'true' };
  let editingProduct = null;

  async function loadAndDraw() {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.categoriaId) params.set('categoriaId', filters.categoriaId);
    if (filters.statusEstoque) params.set('statusEstoque', filters.statusEstoque);
    params.set('ativo', filters.ativo);

    const [catsData, fornsData, prodsData] = await Promise.all([
      apiFetch('/categorias'),
      apiFetch('/fornecedores'),
      apiFetch(`/produtos?${params.toString()}`)
    ]);

    const itens = prodsData.itens || [];
    const normais = itens.filter((p) => p.statusEstoque === 'normal').length;
    const baixos = itens.filter((p) => p.statusEstoque === 'baixo').length;
    const zerados = itens.filter((p) => p.statusEstoque === 'zerado').length;

    const catOptions = catsData.itens.map((c) => `<option value="${c.id}">${escapeHtml(c.nome)}</option>`).join('');
    const fornOptions = fornsData.itens.map((f) => `<option value="${f.id}">${escapeHtml(f.nome)}</option>`).join('');

    const rows = itens.length
      ? itens.map((p) => {
          const base = Math.max(p.estoqueMinimo * 2, 1);
          const pct = Math.min(100, Math.round((p.estoqueAtual / base) * 100));
          const meterCls = p.statusEstoque === 'zerado' ? 'seg-err' : p.statusEstoque === 'baixo' ? 'seg-warn' : 'seg-ok';
          const margem = p.precoVenda - p.precoCusto;
          return `
            <tr>
              <td><code>${escapeHtml(p.sku)}</code></td>
              <td><strong>${escapeHtml(p.nome)}</strong><br><small class="muted">${escapeHtml(p.categoriaNome)}</small></td>
              <td>${formatCurrency(p.precoVenda)}<br><small class="muted">Margem ${formatCurrency(margem)}</small></td>
              <td>
                <div class="stock-meter">
                  <span class="stock-meter-text"><strong>${p.estoqueAtual}</strong> (min ${p.estoqueMinimo})</span>
                  <div class="meter-track"><div class="meter-fill ${meterCls}" style="width:${pct}%"></div></div>
                </div>
              </td>
              <td>${badge(p.statusEstoque, p.statusEstoque)}</td>
              <td>${p.ativo ? badge('ativo', 'ativo') : badge('inativo', 'inativo')}</td>
              ${canEdit ? `
                <td>
                  <div class="action-row">
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-prod="${p.id}">Editar</button>
                    <button type="button" class="btn btn-secondary btn-sm" data-toggle-prod="${p.id}" data-ativo="${p.ativo}">
                      ${icon('archive', 14)} ${p.ativo ? 'Arquivar' : 'Reativar'}
                    </button>
                  </div>
                </td>
              ` : ''}
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="${canEdit ? 7 : 6}" class="muted">Nenhum produto encontrado para o filtro atual.</td></tr>`;

    const editFormHtml = canEdit && editingProduct ? `
      <div class="card fade-in" style="margin-bottom:24px;">
        <div class="section-inline-head">
          <h3 style="margin:0;">Editar Produto: <code>${escapeHtml(editingProduct.sku)}</code></h3>
          <button type="button" class="btn btn-secondary btn-sm" id="cancel-edit-prod">Cancelar edição</button>
        </div>
        <form id="edit-prod-form" class="stack-form">
          <div class="form-row">
            <div class="field"><label for="ep-nome">Nome</label><input id="ep-nome" required value="${escapeHtml(editingProduct.nome)}"></div>
            <div class="field"><label for="ep-custo">Preço Custo</label><input id="ep-custo" type="number" step="0.01" min="0" required value="${editingProduct.precoCusto}"></div>
            <div class="field"><label for="ep-venda">Preço Venda</label><input id="ep-venda" type="number" step="0.01" min="0" required value="${editingProduct.precoVenda}"></div>
            <div class="field"><label for="ep-min">Estoque Mínimo</label><input id="ep-min" type="number" min="0" required value="${editingProduct.estoqueMinimo}"></div>
          </div>
          <div><button type="submit" class="btn btn-primary">${icon('check', 15)} Salvar Alterações</button></div>
        </form>
      </div>
    ` : '';

    container.innerHTML = `
      <div class="grid-kpi fade-in">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Itens Listados</span><span class="kpi-icon kpi-icon-neutral">${icon('package', 18)}</span></div>
          <div class="kpi-value">${prodsData.total}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Estoque Normal</span><span class="kpi-icon kpi-icon-ok">${icon('check', 18)}</span></div>
          <div class="kpi-value">${normais}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Estoque Baixo</span><span class="kpi-icon kpi-icon-warn">${icon('alert', 18)}</span></div>
          <div class="kpi-value">${baixos}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Zerados</span><span class="kpi-icon kpi-icon-err">${icon('alert', 18)}</span></div>
          <div class="kpi-value">${zerados}</div>
        </div>
      </div>

      ${editFormHtml}

      <div class="card fade-in" style="margin-bottom:24px;">
        <h2>${icon('package', 18)} Catálogo de Produtos (${prodsData.total})</h2>
        <form id="prod-filter-form" class="inline-form">
          <div class="field">
            <label for="f-q">Busca (Nome ou SKU)</label>
            <input id="f-q" value="${escapeHtml(filters.q)}" placeholder="Ex.: Café ou CAF">
          </div>
          <div class="field">
            <label for="f-cat">Categoria</label>
            <select id="f-cat">
              <option value="">Todas</option>
              ${catsData.itens.map((c) => `<option value="${c.id}" ${String(c.id) === filters.categoriaId ? 'selected' : ''}>${escapeHtml(c.nome)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="f-status">Status Estoque</label>
            <select id="f-status">
              <option value="">Todos</option>
              <option value="normal" ${filters.statusEstoque === 'normal' ? 'selected' : ''}>Normal</option>
              <option value="baixo" ${filters.statusEstoque === 'baixo' ? 'selected' : ''}>Baixo</option>
              <option value="zerado" ${filters.statusEstoque === 'zerado' ? 'selected' : ''}>Zerado</option>
            </select>
          </div>
          <div class="field">
            <label for="f-ativo">Situação</label>
            <select id="f-ativo">
              <option value="true" ${filters.ativo === 'true' ? 'selected' : ''}>Ativos</option>
              <option value="false" ${filters.ativo === 'false' ? 'selected' : ''}>Arquivados</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary">${icon('search', 15)} Filtrar</button>
        </form>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th><th>Produto / Categoria</th><th>Venda / Margem</th><th>Nível de Estoque</th><th>Status</th><th>Cadastro</th>
                ${canEdit ? '<th>Ações</th>' : ''}
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>

      ${canEdit ? `
        <div class="grid-2 fade-in">
          <div class="card">
            <h3>${icon('plus', 17)} Novo Produto</h3>
            <form id="new-prod-form" class="stack-form">
              <div class="form-row">
                <div class="field"><label for="p-sku">SKU único</label><input id="p-sku" required placeholder="EX-001"></div>
                <div class="field"><label for="p-nome">Nome</label><input id="p-nome" required></div>
              </div>
              <div class="form-row">
                <div class="field"><label for="p-cat">Categoria</label><select id="p-cat" required>${catOptions}</select></div>
                <div class="field"><label for="p-forn">Fornecedor</label><select id="p-forn"><option value="">Opcional</option>${fornOptions}</select></div>
              </div>
              <div class="form-row">
                <div class="field"><label for="p-custo">Preço Custo</label><input id="p-custo" type="number" step="0.01" min="0" required value="0"></div>
                <div class="field"><label for="p-venda">Preço Venda</label><input id="p-venda" type="number" step="0.01" min="0" required value="0"></div>
                <div class="field"><label for="p-est">Estoque Inicial</label><input id="p-est" type="number" min="0" required value="0"></div>
                <div class="field"><label for="p-min">Estoque Mínimo</label><input id="p-min" type="number" min="0" required value="5"></div>
              </div>
              <button type="submit" class="btn btn-primary">${icon('plus', 15)} Cadastrar Produto</button>
            </form>
          </div>

          <div class="card">
            <h3>${icon('plus', 17)} Nova Categoria e Fornecedor</h3>
            <form id="new-cat-form" class="inline-form">
              <div class="field" style="flex:1;"><label for="c-nome">Nova Categoria</label><input id="c-nome" required placeholder="Ex.: Padaria"></div>
              <button type="submit" class="btn btn-secondary">Criar Categoria</button>
            </form>
            <form id="new-forn-form" class="stack-form">
              <div class="form-row">
                <div class="field"><label for="fo-nome">Novo Fornecedor</label><input id="fo-nome" required placeholder="Razão social do fornecedor"></div>
                <div class="field"><label for="fo-email">E-mail contato</label><input id="fo-email" type="email" placeholder="contato@fornecedor.local"></div>
              </div>
              <button type="submit" class="btn btn-secondary">Criar Fornecedor</button>
            </form>
          </div>
        </div>
      ` : ''}
    `;

    document.getElementById('prod-filter-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      filters = {
        q: document.getElementById('f-q').value.trim(),
        categoriaId: document.getElementById('f-cat').value,
        statusEstoque: document.getElementById('f-status').value,
        ativo: document.getElementById('f-ativo').value
      };
      await loadAndDraw();
    });

    if (canEdit) {
      container.querySelectorAll('[data-edit-prod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = itens.find((p) => p.id === Number(btn.dataset.editProd));
          if (target) {
            editingProduct = target;
            loadAndDraw();
          }
        });
      });

      document.getElementById('cancel-edit-prod')?.addEventListener('click', () => {
        editingProduct = null;
        loadAndDraw();
      });

      document.getElementById('edit-prod-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiFetch(`/produtos/${editingProduct.id}`, {
            method: 'PATCH',
            body: {
              nome: document.getElementById('ep-nome').value,
              precoCusto: Number(document.getElementById('ep-custo').value),
              precoVenda: Number(document.getElementById('ep-venda').value),
              estoqueMinimo: Number(document.getElementById('ep-min').value)
            }
          });
          notify(`Produto ${editingProduct.sku} atualizado com sucesso.`);
          editingProduct = null;
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });

      container.querySelectorAll('[data-toggle-prod]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.toggleProd;
          const currentlyActive = btn.dataset.ativo === 'true';
          try {
            await apiFetch(`/produtos/${id}`, { method: 'PATCH', body: { ativo: !currentlyActive } });
            notify(currentlyActive ? 'Produto arquivado com auditoria.' : 'Produto reativado.');
            await loadAndDraw();
          } catch (err) {
            notify(err.message, true);
          }
        });
      });

      document.getElementById('new-prod-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiFetch('/produtos', {
            method: 'POST',
            body: {
              sku: document.getElementById('p-sku').value,
              nome: document.getElementById('p-nome').value,
              categoriaId: Number(document.getElementById('p-cat').value),
              fornecedorId: document.getElementById('p-forn').value ? Number(document.getElementById('p-forn').value) : null,
              precoCusto: Number(document.getElementById('p-custo').value),
              precoVenda: Number(document.getElementById('p-venda').value),
              estoqueInicial: Number(document.getElementById('p-est').value),
              estoqueMinimo: Number(document.getElementById('p-min').value)
            }
          });
          notify('Produto cadastrado com sucesso.');
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });

      document.getElementById('new-cat-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiFetch('/categorias', { method: 'POST', body: { nome: document.getElementById('c-nome').value } });
          notify('Categoria criada.');
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });

      document.getElementById('new-forn-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await apiFetch('/fornecedores', {
            method: 'POST',
            body: {
              nome: document.getElementById('fo-nome').value,
              emailContato: document.getElementById('fo-email').value
            }
          });
          notify('Fornecedor criado.');
          await loadAndDraw();
        } catch (err) {
          notify(err.message, true);
        }
      });
    }
  }

  await loadAndDraw();
}
