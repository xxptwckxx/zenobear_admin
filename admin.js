/**
 * Admin / Owner application logic
 */
(function () {
  Storage.seedIfNeeded();

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // Views
  const views = {
    dashboard: $('#view-dashboard'),
    products: $('#view-products'),
    inventory: $('#view-inventory'),
    sales: $('#view-sales')
  };

  // Dashboard
  const dashTodaySales = $('#dash-today-sales');
  const dashTodayCount = $('#dash-today-count');
  const dashAllTime = $('#dash-all-time');
  const dashAllCount = $('#dash-all-count');
  const dashLowStock = $('#dash-low-stock');
  const dashOutStock = $('#dash-out-stock');
  const bestSellersList = $('#best-sellers');

  // Products
  const productTableBody = $('#product-table-body');
  const btnAddProduct = $('#btn-add-product');
  const productModal = $('#product-modal');
  const productForm = $('#product-form');
  const productModalTitle = $('#product-modal-title');
  const productIdInput = $('#product-id');
  const productSearch = $('#product-search');

  // Inventory
  const inventoryTableBody = $('#inventory-table-body');
  const invFilter = $('#inv-filter');

  // Sales
  const salesTableBody = $('#sales-table-body');
  const saleDetailModal = $('#sale-detail-modal');
  const saleDetailBody = $('#sale-detail-body');

  // Toast
  const toast = $('#toast');

  // ---- Navigation ----
  function showView(name) {
    Object.keys(views).forEach(k => {
      views[k].classList.toggle('active', k === name);
    });
    $$('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.view === name);
    });
    if (name === 'dashboard') renderDashboard();
    if (name === 'products') renderProducts();
    if (name === 'inventory') renderInventory();
    if (name === 'sales') renderSales();
  }

  $$('.nav-item').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      showView(el.dataset.view);
    });
  });

  // ---- Dashboard ----
  function renderDashboard() {
    const summary = Sales.getSalesSummary();
    dashTodaySales.textContent = '$' + Sales.formatMoney(summary.todayTotal);
    dashTodayCount.textContent = summary.todayCount + ' transactions';
    dashAllTime.textContent = '$' + Sales.formatMoney(summary.allTimeTotal);
    dashAllCount.textContent = summary.allTimeCount + ' total sales';

    const low = Products.getLowStock();
    const out = Products.getOutOfStock();
    dashLowStock.textContent = low.length;
    dashOutStock.textContent = out.length;

    if (summary.bestSellers.length === 0) {
      bestSellersList.innerHTML = '<li class="muted">No sales yet</li>';
    } else {
      bestSellersList.innerHTML = summary.bestSellers.map((b, i) => `
        <li>
          <span class="rank">${i + 1}</span>
          <span class="name">${escapeHtml(b.name)}</span>
          <span class="qty">${b.qty} sold</span>
          <span class="rev">$${Sales.formatMoney(b.revenue)}</span>
        </li>
      `).join('');
    }
  }

  // ---- Products ----
  function renderProducts(filter = '') {
    let list = Storage.getProducts().slice().sort((a, b) =>
      (a.name || '').localeCompare(b.name || '')
    );
    if (filter) {
      const q = filter.toLowerCase();
      list = list.filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        String(p.barcode || '').includes(q) ||
        (p.category || '').toLowerCase().includes(q)
      );
    }

    if (list.length === 0) {
      productTableBody.innerHTML = `
        <tr><td colspan="7" class="empty-cell">No products found</td></tr>`;
      return;
    }

    productTableBody.innerHTML = list.map(p => {
      const active = p.active !== false;
      const stock = p.stock || 0;
      return `
        <tr class="${active ? '' : 'inactive'}">
          <td>
            <div class="cell-title">${escapeHtml(p.name)}</div>
            <div class="cell-sub">${escapeHtml(p.category || '')}</div>
          </td>
          <td><code>${escapeHtml(p.sku || '—')}</code></td>
          <td>${escapeHtml(String(p.barcode || '—'))}</td>
          <td>$${Products.formatPrice(p.price)}</td>
          <td class="${stock <= 0 ? 'danger' : stock <= 10 ? 'warn' : ''}">${stock}</td>
          <td>
            <span class="badge ${active ? 'badge-success' : 'badge-muted'}">
              ${active ? 'Active' : 'Inactive'}
            </span>
          </td>
          <td class="actions">
            <button type="button" class="btn btn-sm btn-ghost" data-edit="${p.id}">Edit</button>
            ${active
              ? `<button type="button" class="btn btn-sm btn-danger-outline" data-deactivate="${p.id}">Deactivate</button>`
              : `<button type="button" class="btn btn-sm btn-ghost" data-activate="${p.id}">Activate</button>`
            }
          </td>
        </tr>`;
    }).join('');

    productTableBody.querySelectorAll('[data-edit]').forEach(btn => {
      btn.addEventListener('click', () => openProductModal(btn.dataset.edit));
    });
    productTableBody.querySelectorAll('[data-deactivate]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('Deactivate this product? It will no longer appear in POS.')) {
          Products.deactivate(btn.dataset.deactivate);
          renderProducts(productSearch.value);
          showToast('Product deactivated', 'success');
        }
      });
    });
    productTableBody.querySelectorAll('[data-activate]').forEach(btn => {
      btn.addEventListener('click', () => {
        Products.updateProduct(btn.dataset.activate, { active: true });
        renderProducts(productSearch.value);
        showToast('Product activated', 'success');
      });
    });
  }

  function openProductModal(id) {
    productForm.reset();
    if (id) {
      const p = Storage.getProductById(id);
      if (!p) return;
      productModalTitle.textContent = 'Edit Product';
      productIdInput.value = p.id;
      $('#pf-name').value = p.name || '';
      $('#pf-sku').value = p.sku || '';
      $('#pf-barcode').value = p.barcode || '';
      $('#pf-price').value = p.price ?? '';
      $('#pf-cost').value = p.cost ?? '';
      $('#pf-stock').value = p.stock ?? 0;
      $('#pf-category').value = p.category || '';
      $('#pf-active').checked = p.active !== false;
    } else {
      productModalTitle.textContent = 'Add Product';
      productIdInput.value = '';
      $('#pf-active').checked = true;
      $('#pf-stock').value = 0;
    }
    productModal.classList.add('open');
  }

  function closeProductModal() {
    productModal.classList.remove('open');
  }

  productForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = productIdInput.value;
    const data = {
      name: $('#pf-name').value,
      sku: $('#pf-sku').value,
      barcode: $('#pf-barcode').value,
      price: $('#pf-price').value,
      cost: $('#pf-cost').value,
      stock: $('#pf-stock').value,
      category: $('#pf-category').value,
      active: $('#pf-active').checked
    };
    try {
      if (id) {
        Products.updateProduct(id, data);
        showToast('Product updated', 'success');
      } else {
        Products.createProduct(data);
        showToast('Product added', 'success');
      }
      closeProductModal();
      renderProducts(productSearch.value);
    } catch (err) {
      showToast(err.message || 'Error saving product', 'error');
    }
  });

  // ---- Inventory ----
  function renderInventory() {
    const filter = invFilter.value;
    let list = Storage.getProducts()
      .filter(p => p.active !== false)
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    if (filter === 'low') {
      const t = Storage.getSettings().lowStockThreshold || 10;
      list = list.filter(p => (p.stock || 0) > 0 && (p.stock || 0) <= t);
    } else if (filter === 'out') {
      list = list.filter(p => (p.stock || 0) <= 0);
    }

    if (list.length === 0) {
      inventoryTableBody.innerHTML = `
        <tr><td colspan="5" class="empty-cell">No items match this filter</td></tr>`;
      return;
    }

    inventoryTableBody.innerHTML = list.map(p => {
      const stock = p.stock || 0;
      return `
        <tr>
          <td>
            <div class="cell-title">${escapeHtml(p.name)}</div>
            <div class="cell-sub">${escapeHtml(p.sku || '')}</div>
          </td>
          <td class="${stock <= 0 ? 'danger' : stock <= 10 ? 'warn' : ''}">
            <strong>${stock}</strong>
          </td>
          <td>
            <div class="inv-adjust">
              <input type="number" class="inv-delta" data-id="${p.id}" placeholder="± qty" min="-9999">
              <button type="button" class="btn btn-sm btn-primary" data-adjust="${p.id}">Apply</button>
            </div>
          </td>
          <td>
            <div class="inv-set">
              <input type="number" class="inv-set-val" data-id="${p.id}" placeholder="Set to" min="0">
              <button type="button" class="btn btn-sm btn-ghost" data-set="${p.id}">Set</button>
            </div>
          </td>
          <td>$${Products.formatPrice(p.price)}</td>
        </tr>`;
    }).join('');

    inventoryTableBody.querySelectorAll('[data-adjust]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.adjust;
        const input = inventoryTableBody.querySelector(`.inv-delta[data-id="${id}"]`);
        const delta = Number(input.value);
        if (isNaN(delta) || delta === 0) {
          showToast('Enter a non-zero adjustment', 'error');
          return;
        }
        Storage.adjustStock(id, delta);
        input.value = '';
        renderInventory();
        showToast('Stock adjusted', 'success');
      });
    });

    inventoryTableBody.querySelectorAll('[data-set]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.set;
        const input = inventoryTableBody.querySelector(`.inv-set-val[data-id="${id}"]`);
        const val = Number(input.value);
        if (isNaN(val) || val < 0) {
          showToast('Enter a valid quantity ≥ 0', 'error');
          return;
        }
        Storage.setStock(id, val);
        input.value = '';
        renderInventory();
        showToast('Stock updated', 'success');
      });
    });
  }

  // ---- Sales history ----
  function renderSales() {
    const sales = Sales.getAllSales();
    if (sales.length === 0) {
      salesTableBody.innerHTML = `
        <tr><td colspan="5" class="empty-cell">No sales yet</td></tr>`;
      return;
    }

    salesTableBody.innerHTML = sales.map(s => {
      const itemCount = (s.items || []).reduce((n, i) => n + (i.qty || 0), 0);
      return `
        <tr>
          <td><code>${escapeHtml(s.transactionNumber)}</code></td>
          <td>${Sales.formatDate(s.createdAt)}</td>
          <td>${itemCount} item${itemCount !== 1 ? 's' : ''}</td>
          <td>$${Sales.formatMoney(s.total)}</td>
          <td>
            <span class="badge badge-muted">${s.paymentMethod === 'card' ? 'Card' : 'Cash'}</span>
            <button type="button" class="btn btn-sm btn-ghost" data-sale="${s.id}">View</button>
          </td>
        </tr>`;
    }).join('');

    salesTableBody.querySelectorAll('[data-sale]').forEach(btn => {
      btn.addEventListener('click', () => openSaleDetail(btn.dataset.sale));
    });
  }

  function openSaleDetail(id) {
    const sale = Sales.getAllSales().find(s => s.id === id);
    if (!sale) return;
    const lines = (sale.items || []).map(i => `
      <div class="receipt-line">
        <span>${escapeHtml(i.name)} × ${i.qty} @ $${Products.formatPrice(i.unitPrice)}</span>
        <span>$${Products.formatPrice(i.lineTotal)}</span>
      </div>
    `).join('');

    saleDetailBody.innerHTML = `
      <div class="receipt-header">
        <h2>${escapeHtml(sale.transactionNumber)}</h2>
        <p class="date">${Sales.formatDate(sale.createdAt)}</p>
      </div>
      <div class="receipt-items">${lines}</div>
      <div class="receipt-totals">
        <div><span>Total</span><strong>$${Sales.formatMoney(sale.total)}</strong></div>
        <div><span>Payment</span><span>${sale.paymentMethod === 'card' ? 'Card' : 'Cash'}</span></div>
        ${sale.paymentMethod === 'cash' ? `
          <div><span>Tendered</span><span>$${Sales.formatMoney(sale.amountPaid)}</span></div>
          <div><span>Change</span><span>$${Sales.formatMoney(sale.change)}</span></div>
        ` : ''}
      </div>
    `;
    saleDetailModal.classList.add('open');
  }

  // ---- Toast & utils ----
  let toastTimer;
  function showToast(msg, type = 'info') {
    toast.textContent = msg;
    toast.className = 'toast show ' + type;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str == null ? '' : String(str);
    return d.innerHTML;
  }

  // ---- Events ----
  btnAddProduct.addEventListener('click', () => openProductModal(null));
  $('#btn-close-product').addEventListener('click', closeProductModal);
  $('#btn-cancel-product').addEventListener('click', closeProductModal);
  productModal.addEventListener('click', (e) => {
    if (e.target === productModal) closeProductModal();
  });

  productSearch.addEventListener('input', () => {
    renderProducts(productSearch.value.trim());
  });

  invFilter.addEventListener('change', renderInventory);

  $('#btn-close-sale-detail').addEventListener('click', () => {
    saleDetailModal.classList.remove('open');
  });
  saleDetailModal.addEventListener('click', (e) => {
    if (e.target === saleDetailModal) saleDetailModal.classList.remove('open');
  });

  // Reset demo data
  $('#btn-reset-data')?.addEventListener('click', () => {
    if (confirm('Clear all products and sales and re-seed sample data?')) {
      Storage.clearAll();
      Storage.seedIfNeeded();
      showView('dashboard');
      showToast('Data reset to sample', 'success');
    }
  });

  // Init
  showView('dashboard');
})();
