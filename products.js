/**
 * Product helpers — pure functions over Storage products.
 * Keeps product logic separate from UI and storage backend.
 */
const Products = (() => {
  function generateId() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function getActiveProducts() {
    return Storage.getProducts().filter(p => p.active !== false);
  }

  function search(query) {
    if (!query || !String(query).trim()) return getActiveProducts();
    const q = String(query).trim().toLowerCase();
    return getActiveProducts().filter(p => {
      const name = (p.name || '').toLowerCase();
      const sku = (p.sku || '').toLowerCase();
      const barcode = String(p.barcode || '');
      const cat = (p.category || '').toLowerCase();
      return (
        name.includes(q) ||
        sku.includes(q) ||
        barcode.includes(q) ||
        cat.includes(q)
      );
    });
  }

  function findByIdentifier(value) {
    if (!value) return null;
    const v = String(value).trim();
    // Prefer exact barcode, then SKU, then name partial
    let p = Storage.getProductByBarcode(v);
    if (p && p.active !== false) return p;
    p = Storage.getProductBySku(v);
    if (p && p.active !== false) return p;
    const matches = search(v);
    return matches.length === 1 ? matches[0] : null;
  }

  function createProduct(data) {
    const product = {
      id: generateId(),
      name: (data.name || '').trim(),
      sku: (data.sku || '').trim(),
      barcode: (data.barcode || '').trim(),
      price: Number(data.price) || 0,
      cost: Number(data.cost) || 0,
      stock: Math.max(0, Number(data.stock) || 0),
      category: (data.category || '').trim() || 'Uncategorized',
      active: data.active !== false,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    if (!product.name) throw new Error('Product name is required');
    Storage.upsertProduct(product);
    return product;
  }

  function updateProduct(id, data) {
    const existing = Storage.getProductById(id);
    if (!existing) throw new Error('Product not found');
    const updated = {
      ...existing,
      name: data.name !== undefined ? String(data.name).trim() : existing.name,
      sku: data.sku !== undefined ? String(data.sku).trim() : existing.sku,
      barcode: data.barcode !== undefined ? String(data.barcode).trim() : existing.barcode,
      price: data.price !== undefined ? Number(data.price) : existing.price,
      cost: data.cost !== undefined ? Number(data.cost) : existing.cost,
      stock: data.stock !== undefined ? Math.max(0, Number(data.stock)) : existing.stock,
      category: data.category !== undefined ? String(data.category).trim() : existing.category,
      active: data.active !== undefined ? !!data.active : existing.active,
      updatedAt: Date.now()
    };
    if (!updated.name) throw new Error('Product name is required');
    Storage.upsertProduct(updated);
    return updated;
  }

  function deactivate(id) {
    return Storage.deactivateProduct(id);
  }

  function getLowStock(threshold) {
    const t = threshold ?? Storage.getSettings().lowStockThreshold ?? 10;
    return Storage.getProducts().filter(
      p => p.active !== false && (p.stock || 0) <= t
    );
  }

  function getOutOfStock() {
    return Storage.getProducts().filter(
      p => p.active !== false && (p.stock || 0) <= 0
    );
  }

  function formatPrice(n) {
    return Number(n || 0).toFixed(2);
  }

  return {
    generateId,
    getActiveProducts,
    search,
    findByIdentifier,
    createProduct,
    updateProduct,
    deactivate,
    getLowStock,
    getOutOfStock,
    formatPrice
  };
})();
