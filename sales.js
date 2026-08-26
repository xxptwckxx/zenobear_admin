/**
 * Sales / transaction helpers.
 */
const Sales = (() => {
  function createSale({ items, paymentMethod, amountPaid, cashTendered }) {
    if (!items || items.length === 0) {
      throw new Error('Cart is empty');
    }

    // Re-validate stock & prices against current products
    const lineItems = [];
    let subtotal = 0;

    for (const item of items) {
      const product = Storage.getProductById(item.productId);
      if (!product || product.active === false) {
        throw new Error(`Product "${item.name || item.productId}" is no longer available`);
      }
      const qty = Math.max(1, Number(item.qty) || 1);
      if ((product.stock || 0) < qty) {
        throw new Error(
          `Insufficient stock for "${product.name}". Available: ${product.stock}`
        );
      }
      const unitPrice = Number(product.price) || 0;
      const lineTotal = unitPrice * qty;
      lineItems.push({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        qty,
        unitPrice,
        lineTotal
      });
      subtotal += lineTotal;
    }

    const total = Math.round(subtotal * 100) / 100;
    let change = 0;
    let paid = total;

    if (paymentMethod === 'cash') {
      paid = Number(cashTendered);
      if (isNaN(paid) || paid < total) {
        throw new Error('Cash amount must be at least the total');
      }
      change = Math.round((paid - total) * 100) / 100;
    }

    const sale = {
      id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      transactionNumber: Storage.getNextTransactionNumber(),
      items: lineItems,
      subtotal: total,
      total,
      paymentMethod: paymentMethod === 'card' ? 'card' : 'cash',
      amountPaid: paid,
      change,
      createdAt: Date.now(),
      date: new Date().toISOString()
    };

    // Deduct inventory
    for (const line of lineItems) {
      Storage.adjustStock(line.productId, -line.qty);
    }

    Storage.addSale(sale);
    return sale;
  }

  function getAllSales() {
    return Storage.getSales();
  }

  function getSalesSummary() {
    const sales = getAllSales();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayTs = todayStart.getTime();

    let todayTotal = 0;
    let todayCount = 0;
    let allTimeTotal = 0;
    let allTimeCount = sales.length;

    const productQty = {};

    for (const s of sales) {
      allTimeTotal += s.total || 0;
      if ((s.createdAt || 0) >= todayTs) {
        todayTotal += s.total || 0;
        todayCount += 1;
      }
      for (const item of s.items || []) {
        const id = item.productId;
        if (!productQty[id]) {
          productQty[id] = { productId: id, name: item.name, qty: 0, revenue: 0 };
        }
        productQty[id].qty += item.qty || 0;
        productQty[id].revenue += item.lineTotal || 0;
      }
    }

    const bestSellers = Object.values(productQty)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10);

    return {
      todayTotal: Math.round(todayTotal * 100) / 100,
      todayCount,
      allTimeTotal: Math.round(allTimeTotal * 100) / 100,
      allTimeCount,
      bestSellers
    };
  }

  function formatMoney(n) {
    return Number(n || 0).toFixed(2);
  }

  function formatDate(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return d.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  return {
    createSale,
    getAllSales,
    getSalesSummary,
    formatMoney,
    formatDate
  };
})();
