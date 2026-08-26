/**
 * POS (Sales) application logic
 */
(function () {
  Storage.seedIfNeeded();

  // Cart state: { productId, name, sku, price, stock, qty }[]
  let cart = [];
  let paymentMethod = 'cash';

  // DOM refs
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const searchInput = $('#search-input');
  const productGrid = $('#product-grid');
  const cartItems = $('#cart-items');
  const cartEmpty = $('#cart-empty');
  const subtotalEl = $('#subtotal');
  const totalEl = $('#total');
  const btnCash = $('#btn-cash');
  const btnCard = $('#btn-card');
  const cashSection = $('#cash-section');
  const cashInput = $('#cash-tendered');
  const changeEl = $('#change-amount');
  const btnComplete = $('#btn-complete');
  const btnClearCart = $('#btn-clear-cart');
  const toast = $('#toast');
  const receiptModal = $('#receipt-modal');
  const receiptBody = $('#receipt-body');
  const btnCloseReceipt = $('#btn-close-receipt');
  const stockWarning = $('#stock-warning');

  // ---- Cart helpers ----
  function findCartIndex(productId) {
    return cart.findIndex(c => c.productId === productId);
  }

  function addToCart(product, qty = 1) {
    if (!product || product.active === false) {
      showToast('Product not available', 'error');
      return;
    }
    const available = product.stock || 0;
    if (available <= 0) {
      showToast(`"${product.name}" is out of stock`, 'error');
      return;
    }

    const idx = findCartIndex(product.id);
    if (idx >= 0) {
      const newQty = cart[idx].qty + qty;
      if (newQty > available) {
        showToast(`Only ${available} available for "${product.name}"`, 'error');
        return;
      }
      cart[idx].qty = newQty;
      cart[idx].price = product.price; // refresh price
      cart[idx].stock = available;
    } else {
      if (qty > available) {
        showToast(`Only ${available} available for "${product.name}"`, 'error');
        return;
      }
      cart.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        price: product.price,
        stock: available,
        qty
      });
    }
    renderCart();
    showToast(`Added ${product.name}`, 'success');
  }

  function updateQty(productId, qty) {
    const idx = findCartIndex(productId);
    if (idx < 0) return;
    const product = Storage.getProductById(productId);
    const available = product ? (product.stock || 0) : 0;
    qty = Math.max(0, Math.floor(Number(qty) || 0));
    if (qty === 0) {
      cart.splice(idx, 1);
    } else if (qty > available) {
      showToast(`Only ${available} in stock`, 'error');
      cart[idx].qty = available;
      cart[idx].stock = available;
    } else {
      cart[idx].qty = qty;
      if (product) {
        cart[idx].price = product.price;
        cart[idx].stock = available;
      }
    }
    renderCart();
  }

  function removeFromCart(productId) {
    cart = cart.filter(c => c.productId !== productId);
    renderCart();
  }

  function clearCart() {
    cart = [];
    cashInput.value = '';
    renderCart();
  }

  function cartSubtotal() {
    return cart.reduce((sum, c) => sum + c.price * c.qty, 0);
  }

  // ---- Render ----
  function renderProducts(list) {
    if (!list || list.length === 0) {
      productGrid.innerHTML = `
        <div class="empty-state">
          <p>No products found</p>
          <span>Try a different search or check Admin</span>
        </div>`;
      return;
    }
    productGrid.innerHTML = list.map(p => {
      const stock = p.stock || 0;
      const out = stock <= 0;
      const low = stock > 0 && stock <= 10;
      return `
        <button type="button" class="product-card ${out ? 'out-of-stock' : ''}"
                data-id="${p.id}" ${out ? 'disabled' : ''}>
          <div class="product-name">${escapeHtml(p.name)}</div>
          <div class="product-meta">
            <span class="sku">${escapeHtml(p.sku || '—')}</span>
            <span class="stock ${out ? 'danger' : low ? 'warn' : ''}">
              ${out ? 'Out of stock' : stock + ' left'}
            </span>
          </div>
          <div class="product-price">$${Products.formatPrice(p.price)}</div>
        </button>`;
    }).join('');

    productGrid.querySelectorAll('.product-card:not([disabled])').forEach(btn => {
      btn.addEventListener('click', () => {
        const product = Storage.getProductById(btn.dataset.id);
        if (product) addToCart(product, 1);
      });
    });
  }

  function renderCart() {
    if (cart.length === 0) {
      cartItems.innerHTML = '';
      cartEmpty.style.display = 'block';
      btnComplete.disabled = true;
    } else {
      cartEmpty.style.display = 'none';
      cartItems.innerHTML = cart.map(c => `
        <div class="cart-line" data-id="${c.productId}">
          <div class="cart-line-info">
            <div class="cart-line-name">${escapeHtml(c.name)}</div>
            <div class="cart-line-price">$${Products.formatPrice(c.price)} each</div>
          </div>
          <div class="cart-line-qty">
            <button type="button" class="qty-btn minus" data-id="${c.productId}" aria-label="Decrease">−</button>
            <input type="number" min="1" max="${c.stock}" value="${c.qty}"
                   class="qty-input" data-id="${c.productId}">
            <button type="button" class="qty-btn plus" data-id="${c.productId}" aria-label="Increase">+</button>
          </div>
          <div class="cart-line-total">$${Products.formatPrice(c.price * c.qty)}</div>
          <button type="button" class="btn-remove" data-id="${c.productId}" aria-label="Remove">×</button>
        </div>
      `).join('');

      cartItems.querySelectorAll('.qty-btn.minus').forEach(b => {
        b.addEventListener('click', () => {
          const item = cart.find(c => c.productId === b.dataset.id);
          if (item) updateQty(b.dataset.id, item.qty - 1);
        });
      });
      cartItems.querySelectorAll('.qty-btn.plus').forEach(b => {
        b.addEventListener('click', () => {
          const item = cart.find(c => c.productId === b.dataset.id);
          if (item) updateQty(b.dataset.id, item.qty + 1);
        });
      });
      cartItems.querySelectorAll('.qty-input').forEach(inp => {
        inp.addEventListener('change', () => updateQty(inp.dataset.id, inp.value));
      });
      cartItems.querySelectorAll('.btn-remove').forEach(b => {
        b.addEventListener('click', () => removeFromCart(b.dataset.id));
      });
      btnComplete.disabled = false;
    }

    const sub = cartSubtotal();
    subtotalEl.textContent = '$' + Products.formatPrice(sub);
    totalEl.textContent = '$' + Products.formatPrice(sub);
    updateChange();
  }

  function updateChange() {
    if (paymentMethod !== 'cash') {
      changeEl.textContent = '—';
      return;
    }
    const total = cartSubtotal();
    const tendered = Number(cashInput.value) || 0;
    if (tendered >= total && total > 0) {
      changeEl.textContent = '$' + Products.formatPrice(tendered - total);
      changeEl.classList.remove('negative');
    } else if (tendered > 0) {
      changeEl.textContent = 'Insufficient';
      changeEl.classList.add('negative');
    } else {
      changeEl.textContent = '—';
      changeEl.classList.remove('negative');
    }
  }

  function setPaymentMethod(method) {
    paymentMethod = method;
    btnCash.classList.toggle('active', method === 'cash');
    btnCard.classList.toggle('active', method === 'card');
    cashSection.style.display = method === 'cash' ? 'block' : 'none';
    if (method === 'card') {
      cashInput.value = '';
    }
    updateChange();
  }

  // ---- Complete sale ----
  function completeSale() {
    if (cart.length === 0) return;

    try {
      // Refresh stock from storage before sale
      for (const c of cart) {
        const p = Storage.getProductById(c.productId);
        if (!p || (p.stock || 0) < c.qty) {
          showToast(`Stock changed for "${c.name}". Please review cart.`, 'error');
          // re-render products & cart with current data
          loadProducts();
          // clamp cart
          cart.forEach(item => {
            const prod = Storage.getProductById(item.productId);
            if (prod) {
              item.stock = prod.stock || 0;
              item.price = prod.price;
              if (item.qty > item.stock) item.qty = item.stock;
            }
          });
          cart = cart.filter(c => c.qty > 0);
          renderCart();
          return;
        }
      }

      const sale = Sales.createSale({
        items: cart.map(c => ({
          productId: c.productId,
          name: c.name,
          qty: c.qty
        })),
        paymentMethod,
        cashTendered: paymentMethod === 'cash' ? Number(cashInput.value) : undefined
      });

      showReceipt(sale);
      clearCart();
      loadProducts(); // refresh stock display
      showToast('Sale completed: ' + sale.transactionNumber, 'success');
    } catch (err) {
      showToast(err.message || 'Could not complete sale', 'error');
    }
  }

  function showReceipt(sale) {
    const lines = (sale.items || []).map(i => `
      <div class="receipt-line">
        <span>${escapeHtml(i.name)} × ${i.qty}</span>
        <span>$${Products.formatPrice(i.lineTotal)}</span>
      </div>
    `).join('');

    receiptBody.innerHTML = `
      <div class="receipt-header">
        <h2>Sale Complete</h2>
        <p class="txn">${escapeHtml(sale.transactionNumber)}</p>
        <p class="date">${Sales.formatDate(sale.createdAt)}</p>
      </div>
      <div class="receipt-items">${lines}</div>
      <div class="receipt-totals">
        <div><span>Total</span><strong>$${Products.formatPrice(sale.total)}</strong></div>
        <div><span>Payment</span><span>${sale.paymentMethod === 'card' ? 'Card' : 'Cash'}</span></div>
        ${sale.paymentMethod === 'cash' ? `
          <div><span>Tendered</span><span>$${Products.formatPrice(sale.amountPaid)}</span></div>
          <div><span>Change</span><span>$${Products.formatPrice(sale.change)}</span></div>
        ` : ''}
      </div>
    `;
    receiptModal.classList.add('open');
  }

  // ---- Search ----
  function loadProducts(query) {
    const list = Products.search(query || '');
    renderProducts(list);
  }

  let searchTimer;
  function onSearch() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const q = searchInput.value.trim();
      // If looks like barcode/SKU exact, try add directly on Enter
      loadProducts(q);
    }, 150);
  }

  function onSearchKeydown(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const q = searchInput.value.trim();
      if (!q) return;
      const product = Products.findByIdentifier(q);
      if (product) {
        addToCart(product, 1);
        searchInput.value = '';
        loadProducts();
      } else {
        loadProducts(q);
      }
    }
  }

  // ---- Toast ----
  let toastTimer;
  function showToast(msg, type = 'info') {
    toast.textContent = msg;
    toast.className = 'toast show ' + type;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2800);
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  // ---- Init ----
  function init() {
    loadProducts();
    renderCart();
    setPaymentMethod('cash');

    searchInput.addEventListener('input', onSearch);
    searchInput.addEventListener('keydown', onSearchKeydown);
    btnCash.addEventListener('click', () => setPaymentMethod('cash'));
    btnCard.addEventListener('click', () => setPaymentMethod('card'));
    cashInput.addEventListener('input', updateChange);
    btnComplete.addEventListener('click', completeSale);
    btnClearCart.addEventListener('click', () => {
      if (cart.length && confirm('Clear the cart?')) clearCart();
    });
    btnCloseReceipt.addEventListener('click', () => {
      receiptModal.classList.remove('open');
    });
    receiptModal.addEventListener('click', (e) => {
      if (e.target === receiptModal) receiptModal.classList.remove('open');
    });

    // Focus search for keyboard/barcode scanners
    searchInput.focus();
  }

  init();
})();
