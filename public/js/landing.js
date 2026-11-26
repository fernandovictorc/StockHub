import { escapeHtml, formatCurrency } from './utils.js';

const MONITOR_DATA = {
  todos: [
    { sku: 'CAF-500G', name: 'Café Torrado e Moído 500g', qty: 6, min: 10, max: 20, status: 'Estoque baixo', type: 'low' },
    { sku: 'ACU-1KG', name: 'Açúcar Cristal 1kg', qty: 0, min: 8, max: 20, status: 'Zerado', type: 'low' },
    { sku: 'ARR-5KG', name: 'Arroz Branco Tipo 1 5kg', qty: 35, min: 10, max: 40, status: 'Normal', type: 'available' },
    { sku: 'AGU-500ML', name: 'Água Mineral Sem Gás 500ml', qty: 48, min: 12, max: 60, status: 'Normal', type: 'available' }
  ],
  alerta: [
    { sku: 'ACU-1KG', name: 'Açúcar Cristal 1kg', qty: 0, min: 8, max: 20, status: 'Zerado (Crítico)', type: 'low' },
    { sku: 'CAF-500G', name: 'Café Torrado e Moído 500g', qty: 6, min: 10, max: 20, status: 'Abaixo do mínimo', type: 'low' }
  ],
  normal: [
    { sku: 'AGU-500ML', name: 'Água Mineral Sem Gás 500ml', qty: 48, min: 12, max: 60, status: 'Normal', type: 'available' },
    { sku: 'ARR-5KG', name: 'Arroz Branco Tipo 1 5kg', qty: 35, min: 10, max: 40, status: 'Normal', type: 'available' },
    { sku: 'DET-500ML', name: 'Detergente Neutro 500ml', qty: 25, min: 8, max: 35, status: 'Normal', type: 'available' },
    { sku: 'SUC-1L', name: 'Suco Integral Uva 1L', qty: 18, min: 6, max: 30, status: 'Normal', type: 'available' }
  ]
};

const STORE_CATALOG = [
  {
    id: 'caf-500g',
    sku: 'CAF-500G',
    category: 'Mercearia',
    icon: 'coffee',
    name: 'Café Torrado e Moído 500g',
    shortDesc: 'Pacote tradicional a vácuo. Item em alerta de reposição (abaixo do mínimo de 10 unidades).',
    stock: 6,
    minStock: 10,
    maxStock: 20,
    fornecedor: 'Distribuidora Alfa Ltda',
    custo: 12.50,
    venda: 19.90
  },
  {
    id: 'acu-1kg',
    sku: 'ACU-1KG',
    category: 'Mercearia',
    icon: 'package',
    name: 'Açúcar Cristal 1kg',
    shortDesc: 'Pacote 1kg refinado. Item atualmente zerado, aguardando recebimento de pedido de reposição.',
    stock: 0,
    minStock: 8,
    maxStock: 20,
    fornecedor: 'Distribuidora Alfa Ltda',
    custo: 3.80,
    venda: 5.90
  },
  {
    id: 'arr-5kg',
    sku: 'ARR-5KG',
    category: 'Mercearia',
    icon: 'boxes',
    name: 'Arroz Branco Tipo 1 5kg',
    shortDesc: 'Fardo selecionado 5kg com saldo saudável acima do estoque mínimo para vendas diárias no balcão.',
    stock: 35,
    minStock: 10,
    maxStock: 40,
    fornecedor: 'Distribuidora Alfa Ltda',
    custo: 19.00,
    venda: 28.50
  },
  {
    id: 'agu-500ml',
    sku: 'AGU-500ML',
    category: 'Bebidas',
    icon: 'droplet',
    name: 'Água Mineral Sem Gás 500ml',
    shortDesc: 'Garrafa individual de alto giro com reposição automática monitorada pelo painel da loja.',
    stock: 48,
    minStock: 12,
    maxStock: 60,
    fornecedor: 'Atacado Beta Comércio',
    custo: 1.10,
    venda: 2.50
  },
  {
    id: 'suc-1l',
    sku: 'SUC-1L',
    category: 'Bebidas',
    icon: 'cup',
    name: 'Suco Integral Uva 1L',
    shortDesc: 'Garrafa de vidro 1L cadastrada com margem controlada e estoque mínimo configurado em 6 un.',
    stock: 18,
    minStock: 6,
    maxStock: 30,
    fornecedor: 'Atacado Beta Comércio',
    custo: 7.90,
    venda: 13.90
  },
  {
    id: 'det-500ml',
    sku: 'DET-500ML',
    category: 'Limpeza e Higiene',
    icon: 'sparkles',
    name: 'Detergente Neutro 500ml',
    shortDesc: 'Frasco biodegradável para seção de limpeza, com rastreio completo de entradas, saídas e ajustes.',
    stock: 25,
    minStock: 8,
    maxStock: 35,
    fornecedor: 'Atacado Beta Comércio',
    custo: 1.85,
    venda: 3.40
  }
];

const LANDING_ICONS = {
  coffee: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>',
  package: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/></svg>',
  boxes: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/><rect x="8" y="3" width="8" height="8" rx="1"/></svg>',
  droplet: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',
  cup: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M5 4h14l-1.5 15a2 2 0 0 1-2 1.8H8.5a2 2 0 0 1-2-1.8L5 4Z"/><path d="M3 4h18"/></svg>',
  sparkles: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>'
};

export function initLanding({ onOpenLogin, onSelectRoleEmail, onShowToast }) {
  const monitorListEl = document.getElementById('monitorList');
  const monitorTabs = document.querySelectorAll('[data-monitor-tab]');

  function renderMonitor(tabKey) {
    if (!monitorListEl) return;
    const items = MONITOR_DATA[tabKey] || MONITOR_DATA.todos;
    monitorListEl.innerHTML = items.map((item) => {
      const pct = item.qty === 0 ? 4 : Math.max(8, Math.min(100, Math.round((item.qty / item.max) * 100)));
      const pillClass = item.type === 'low' ? 'pill-low' : 'pill-available';
      const barClass = item.type === 'low' ? 'stock-bar-fill is-low' : 'stock-bar-fill';
      return `
        <div class="monitor-row">
          <div class="monitor-row-top">
            <div>
              <div class="monitor-sku">${escapeHtml(item.sku)} · mín. ${item.min} un.</div>
              <div class="monitor-item-name">${escapeHtml(item.name)}</div>
            </div>
            <span class="pill-status ${pillClass}">${escapeHtml(item.status)}</span>
          </div>
          <div class="monitor-row-bottom">
            <div class="stock-bar-track" aria-hidden="true">
              <div class="${barClass}" style="width: ${pct}%;"></div>
            </div>
            <span class="monitor-qty">${item.qty} un. em saldo</span>
          </div>
        </div>
      `;
    }).join('');
  }

  monitorTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      monitorTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      renderMonitor(btn.getAttribute('data-monitor-tab'));
    });
  });
  renderMonitor('todos');

  const catalogGridEl = document.getElementById('catalogGrid');
  const catalogSearchEl = document.getElementById('catalogSearch');
  const categoryBtns = document.querySelectorAll('[data-category]');
  let activeCategory = 'Todos';
  let searchQuery = '';

  function syncCategoryButtons() {
    categoryBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-category') === activeCategory);
    });
  }

  function renderCatalog() {
    if (!catalogGridEl) return;
    const q = searchQuery.trim().toLowerCase();
    const filtered = STORE_CATALOG.filter((p) => {
      const isAlert = p.stock <= p.minStock;
      const matchesCat =
        activeCategory === 'Todos' ||
        (activeCategory === 'Em Alerta' ? isAlert : p.category === activeCategory);
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    if (filtered.length === 0) {
      catalogGridEl.innerHTML = `
        <div class="catalog-empty">
          <p>Nenhum produto encontrado para "${escapeHtml(searchQuery)}" em <strong>${escapeHtml(activeCategory)}</strong>.</p>
          <button type="button" class="btn btn-secondary btn-sm" id="resetCatalogBtn">Limpar filtros</button>
        </div>
      `;
      document.getElementById('resetCatalogBtn')?.addEventListener('click', () => {
        activeCategory = 'Todos';
        searchQuery = '';
        if (catalogSearchEl) catalogSearchEl.value = '';
        syncCategoryButtons();
        renderCatalog();
      });
      return;
    }

    catalogGridEl.innerHTML = filtered.map((p) => {
      const pct = p.stock === 0 ? 4 : Math.max(8, Math.min(100, Math.round((p.stock / p.maxStock) * 100)));
      const isLow = p.stock <= p.minStock;
      const statusTxt = p.stock === 0 ? 'ZERADO' : isLow ? 'BAIXO' : 'NORMAL';
      return `
        <article class="card product-card">
          <div>
            <div class="product-top">
              <div class="product-icon-wrap">
                <span class="product-icon" aria-hidden="true">${LANDING_ICONS[p.icon] || LANDING_ICONS.package}</span>
                <span class="product-sku">${escapeHtml(p.sku)}</span>
              </div>
              <span class="product-tag">${escapeHtml(p.category)}</span>
            </div>
            <h3 class="product-name">${escapeHtml(p.name)}</h3>
            <p class="product-desc">${escapeHtml(p.shortDesc)}</p>
          </div>

          <div>
            <div class="product-stock-block">
              <div class="product-stock-meta">
                <span class="product-stock-label ${isLow ? 'is-low' : ''}">
                  ${p.stock} un. (mín. ${p.minStock})
                </span>
                <span class="product-zone">${statusTxt}</span>
              </div>
              <div class="stock-bar-track" aria-hidden="true">
                <div class="stock-bar-fill ${isLow ? 'is-low' : ''}" style="width:${pct}%;"></div>
              </div>
            </div>

            <div class="product-footer">
              <div class="price-block">
                <span class="price-caption">Custo ${formatCurrency(p.custo)} · Venda</span>
                <span class="price-value">${formatCurrency(p.venda)}</span>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-view-product="${p.id}">
                Ver detalhes
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    catalogGridEl.querySelectorAll('[data-view-product]').forEach((btn) => {
      btn.addEventListener('click', () => openProductModal(btn.getAttribute('data-view-product')));
    });
  }

  categoryBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.getAttribute('data-category');
      syncCategoryButtons();
      renderCatalog();
    });
  });

  catalogSearchEl?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderCatalog();
  });

  document.querySelectorAll('[data-footer-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.getAttribute('data-footer-category');
      searchQuery = '';
      if (catalogSearchEl) catalogSearchEl.value = '';
      syncCategoryButtons();
      renderCatalog();
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  renderCatalog();

  const productModal = document.getElementById('productModal');
  const closeProductModalBtn = document.getElementById('closeProductModal');
  const modalSkuEl = document.getElementById('modalProductSku');
  const modalTitleEl = document.getElementById('modalProductTitle');
  const modalDescEl = document.getElementById('modalProductDesc');
  const modalSpecsEl = document.getElementById('modalSpecsGrid');
  const modalSubtotalEl = document.getElementById('modalSubtotal');
  const modalPriceCaptionEl = document.getElementById('modalPriceCaption');
  const qtyDecreaseBtn = document.getElementById('qtyDecrease');
  const qtyIncreaseBtn = document.getElementById('qtyIncrease');
  const qtyValueEl = document.getElementById('qtyValue');
  const simulateCheckBtn = document.getElementById('simulateReserveBtn');
  const reserveFeedbackEl = document.getElementById('reserveFeedback');
  const reserveFeedbackTitleEl = document.getElementById('reserveFeedbackTitle');
  const reserveFeedbackTextEl = document.getElementById('reserveFeedbackText');

  let currentProduct = null;
  let currentQty = 1;

  function updateModalCalculation() {
    if (!currentProduct) return;
    qtyValueEl.textContent = String(currentQty);
    modalSubtotalEl.textContent = formatCurrency(currentProduct.venda * currentQty);
    modalPriceCaptionEl.textContent = `Saída de ${currentQty}x · saldo atual: ${currentProduct.stock} un.`;
  }

  function openProductModal(productId) {
    const prod = STORE_CATALOG.find((p) => p.id === productId);
    if (!prod) return;
    currentProduct = prod;
    currentQty = 1;

    modalSkuEl.textContent = `${prod.sku} · ${prod.category}`;
    modalTitleEl.textContent = prod.name;
    modalDescEl.textContent = prod.shortDesc;

    const status = prod.stock === 0 ? 'Zerado' : prod.stock <= prod.minStock ? 'Estoque Baixo' : 'Normal';
    modalSpecsEl.innerHTML = [
      { label: 'Código SKU', value: prod.sku },
      { label: 'Fornecedor Padrão', value: prod.fornecedor },
      { label: 'Preço de Custo', value: formatCurrency(prod.custo) },
      { label: 'Preço de Venda', value: formatCurrency(prod.venda) },
      { label: 'Saldo / Mínimo', value: `${prod.stock} / ${prod.minStock} un.` },
      { label: 'Status do Estoque', value: status }
    ].map((s) => `
      <div class="spec-box">
        <span class="spec-label">${escapeHtml(s.label)}</span>
        <span class="spec-value">${escapeHtml(s.value)}</span>
      </div>
    `).join('');

    reserveFeedbackEl.classList.remove('is-visible');
    simulateCheckBtn.textContent = 'Verificar saldo';
    updateModalCalculation();
    productModal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeProductModal() {
    productModal.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  qtyDecreaseBtn?.addEventListener('click', () => {
    if (!currentProduct || currentQty <= 1) return;
    currentQty -= 1;
    updateModalCalculation();
  });

  qtyIncreaseBtn?.addEventListener('click', () => {
    if (!currentProduct) return;
    currentQty += 1;
    updateModalCalculation();
  });

  simulateCheckBtn?.addEventListener('click', () => {
    if (!currentProduct) return;
    const novoSaldo = currentProduct.stock - currentQty;
    reserveFeedbackEl.classList.add('is-visible');

    if (novoSaldo < 0) {
      reserveFeedbackEl.classList.add('is-error');
      reserveFeedbackTitleEl.textContent = 'Saída bloqueada: saldo insuficiente';
      reserveFeedbackTextEl.textContent = `O saldo atual (${currentProduct.stock} un.) é menor que a saída de ${currentQty} un. O sistema impede estoque negativo.`;
      return;
    }

    reserveFeedbackEl.classList.remove('is-error');
    const alertaTxt = novoSaldo <= currentProduct.minStock
      ? ' Após esta saída o produto entrará em alerta de estoque mínimo.'
      : '';
    reserveFeedbackTitleEl.textContent = 'Saldo disponível para movimentação';
    reserveFeedbackTextEl.textContent = `Saldo projetado após a baixa: ${novoSaldo} un. (anterior: ${currentProduct.stock} un.).${alertaTxt} Acesse o painel para efetivar o lançamento.`;
  });

  closeProductModalBtn?.addEventListener('click', closeProductModal);
  productModal?.addEventListener('click', (e) => {
    if (e.target === productModal) closeProductModal();
  });

  document.getElementById('modalGoLoginBtn')?.addEventListener('click', () => {
    closeProductModal();
    onOpenLogin();
  });

  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach((item) => {
    const trigger = item.querySelector('.faq-trigger');
    trigger?.addEventListener('click', () => {
      const isOpen = item.classList.contains('is-open');
      faqItems.forEach((other) => {
        other.classList.remove('is-open');
        other.querySelector('.faq-trigger')?.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });

  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const menuIconOpen = document.getElementById('menuIconOpen');
  const menuIconClose = document.getElementById('menuIconClose');

  function closeMobileMenu() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.remove('is-open');
    menuToggle?.setAttribute('aria-expanded', 'false');
    if (menuIconOpen) menuIconOpen.style.display = 'block';
    if (menuIconClose) menuIconClose.style.display = 'none';
  }

  menuToggle?.addEventListener('click', () => {
    const isOpen = mobileDrawer.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    if (menuIconOpen) menuIconOpen.style.display = isOpen ? 'none' : 'block';
    if (menuIconClose) menuIconClose.style.display = isOpen ? 'block' : 'none';
  });

  mobileDrawer?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeMobileMenu);
  });

  document.querySelectorAll('[data-open-auth]').forEach((btn) => {
    btn.addEventListener('click', () => {
      closeMobileMenu();
      onOpenLogin();
    });
  });

  document.querySelectorAll('[data-quick-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSelectRoleEmail(btn.dataset.quickRole);
    });
  });

  document.querySelectorAll('[data-info-toast]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      onShowToast(link.getAttribute('data-info-toast'));
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeProductModal();
      closeMobileMenu();
    }
  });
}
