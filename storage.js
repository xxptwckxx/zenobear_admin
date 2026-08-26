/**
 * Storage abstraction layer.
 * Currently uses LocalStorage. Designed so the same API can later
 * be backed by Firebase/Firestore without changing POS or Admin code.
 */
const Storage = (() => {
  const KEYS = {
    PRODUCTS: 'pos_products',
    SALES: 'pos_sales',
    SETTINGS: 'pos_settings'
  };

  function get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error('Storage get error:', e);
      return fallback;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage set error:', e);
      return false;
    }
  }

  // ---- Products ----
  function getProducts() {
    return get(KEYS.PRODUCTS, []);
  }

  function saveProducts(products) {
    return set(KEYS.PRODUCTS, products);
  }

  function getProductById(id) {
    return getProducts().find(p => p.id === id) || null;
  }

  function getProductBySku(sku) {
    const s = String(sku).trim().toLowerCase();
    return getProducts().find(p =>
      p.sku && p.sku.toLowerCase() === s
    ) || null;
  }

  function getProductByBarcode(barcode) {
    const b = String(barcode).trim();
    return getProducts().find(p =>
      p.barcode && String(p.barcode) === b
    ) || null;
  }

  function upsertProduct(product) {
    const products = getProducts();
    const idx = products.findIndex(p => p.id === product.id);
    if (idx >= 0) {
      products[idx] = { ...products[idx], ...product, updatedAt: Date.now() };
    } else {
      products.push({
        ...product,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }
    saveProducts(products);
    return product;
  }

  function deactivateProduct(id) {
    const products = getProducts();
    const p = products.find(x => x.id === id);
    if (p) {
      p.active = false;
      p.updatedAt = Date.now();
      saveProducts(products);
    }
    return p;
  }

  // ---- Inventory helpers (stock lives on product) ----
  function adjustStock(productId, delta) {
    const products = getProducts();
    const p = products.find(x => x.id === productId);
    if (!p) return null;
    p.stock = Math.max(0, (p.stock || 0) + delta);
    p.updatedAt = Date.now();
    saveProducts(products);
    return p;
  }

  function setStock(productId, quantity) {
    const products = getProducts();
    const p = products.find(x => x.id === productId);
    if (!p) return null;
    p.stock = Math.max(0, Number(quantity) || 0);
    p.updatedAt = Date.now();
    saveProducts(products);
    return p;
  }

  // ---- Sales ----
  function getSales() {
    return get(KEYS.SALES, []);
  }

  function saveSales(sales) {
    return set(KEYS.SALES, sales);
  }

  function addSale(sale) {
    const sales = getSales();
    sales.unshift(sale); // newest first
    saveSales(sales);
    return sale;
  }

  function getNextTransactionNumber() {
    const sales = getSales();
    if (sales.length === 0) return 'TXN-0001';
    const last = sales[0].transactionNumber || 'TXN-0000';
    const num = parseInt(last.replace(/\D/g, ''), 10) || 0;
    return 'TXN-' + String(num + 1).padStart(4, '0');
  }

  // ---- Settings / seed ----
  function getSettings() {
    return get(KEYS.SETTINGS, { seeded: false, lowStockThreshold: 10 });
  }

  function saveSettings(settings) {
    return set(KEYS.SETTINGS, settings);
  }

  function seedIfNeeded() {
    const settings = getSettings();
    if (settings.seeded) return;

    const sampleProducts = [
      {
        id: 'p1',
        name: 'Classic White T-Shirt',
        sku: 'TSH-WHT-001',
        barcode: '8901001001001',
        price: 19.99,
        cost: 8.00,
        stock: 48,
        category: 'Apparel',
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'p2',
        name: 'Blue Denim Jeans',
        sku: 'JNS-BLU-002',
        barcode: '8901001001002',
        price: 49.99,
        cost: 22.00,
        stock: 32,
        category: 'Apparel',
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'p3',
        name: 'Wireless Earbuds',
        sku: 'ELC-EAR-003',
        barcode: '8901001001003',
        price: 79.99,
        cost: 35.00,
        stock: 15,
        category: 'Electronics',
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'p4',
        name: 'Ceramic Coffee Mug',
        sku: 'HOM-MUG-004',
        barcode: '8901001001004',
        price: 12.50,
        cost: 4.50,
        stock: 60,
        category: 'Home',
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'p5',
        name: 'Notebook A5',
        sku: 'STA-NBK-005',
        barcode: '8901001001005',
        price: 6.99,
        cost: 2.20,
        stock: 8,
        category: 'Stationery',
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'p6',
        name: 'USB-C Cable 1m',
        sku: 'ELC-CAB-006',
        barcode: '8901001001006',
        price: 9.99,
        cost: 3.00,
        stock: 0,
        category: 'Electronics',
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'p7',
        name: 'Black Cap',
        sku: 'ACC-CAP-007',
        barcode: '8901001001007',
        price: 15.00,
        cost: 5.50,
        stock: 25,
        category: 'Accessories',
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
      {
        id: 'p8',
        name: 'Water Bottle 750ml',
        sku: 'HOM-BTL-008',
        barcode: '8901001001008',
        price: 18.00,
        cost: 7.00,
        stock: 5,
        category: 'Home',
        active: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
    ];

    saveProducts(sampleProducts);
    saveSettings({ ...settings, seeded: true });
  }

  function clearAll() {
    localStorage.removeItem(KEYS.PRODUCTS);
    localStorage.removeItem(KEYS.SALES);
    localStorage.removeItem(KEYS.SETTINGS);
  }

  // Public API
  return {
    getProducts,
    saveProducts,
    getProductById,
    getProductBySku,
    getProductByBarcode,
    upsertProduct,
    deactivateProduct,
    adjustStock,
    setStock,
    getSales,
    saveSales,
    addSale,
    getNextTransactionNumber,
    getSettings,
    saveSettings,
    seedIfNeeded,
    clearAll,
    KEYS
  };
})();
