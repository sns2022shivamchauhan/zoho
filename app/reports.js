/**
 * Module: Restaurant Business Intelligence & Reports Hub (reports.js)
 * Consolidated reporting engine: Sales Summary, Item-wise, Channels,
 * Payment Settlement, Table Performance, Hourly Trends & GST Tax Reports.
 */

let activeReportTab = window.DEFAULT_REPORT_TAB || 'sales';

// Auto-detect active tab from pathname or query param
if (window.location.pathname.includes('report-items')) activeReportTab = 'items';
else if (window.location.pathname.includes('report-channels')) activeReportTab = 'channels';
else if (window.location.pathname.includes('report-payments')) activeReportTab = 'payments';
else if (window.location.pathname.includes('report-tables')) activeReportTab = 'tables';
else if (window.location.pathname.includes('report-hourly')) activeReportTab = 'hourly';
else if (window.location.pathname.includes('report-gst')) activeReportTab = 'gst';
else if (window.location.pathname.includes('report-sales')) activeReportTab = 'sales';

try {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('tab')) {
    activeReportTab = urlParams.get('tab');
  }
} catch(e) {}

let reportDateRange = 'all';
let reportCustomStartDate = '';
let reportCustomEndDate = '';
let reportSearchQuery = '';
let reportChannelFilter = 'all';
let reportPaymentFilter = 'all';
let reportTableFilter = 'all';

// Master Multi-Filter Engine (Date, Name, Channel, Payment, Table)
function getReportFilteredOrders() {
  if (!ordersData || ordersData.length === 0) {
    updateFilterStatusBar(0, 0);
    return [];
  }

  const now = new Date();
  const todayStr = now.toDateString();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  let startCustom = null;
  let endCustom = null;
  if (reportCustomStartDate) {
    startCustom = new Date(reportCustomStartDate + 'T00:00:00');
  }
  if (reportCustomEndDate) {
    endCustom = new Date(reportCustomEndDate + 'T23:59:59.999');
  }

  const parseFn = (typeof parseOrderDate === 'function') ? parseOrderDate : (() => new Date());

  const filtered = ordersData.filter(o => {
    // 1. DATE-WISE FILTER
    const orderDate = parseFn(o);
    const timeStr = String(o.time || '').toLowerCase();
    const isJustNow = timeStr.includes('just now');

    if (reportDateRange === 'custom') {
      if (startCustom && orderDate < startCustom) return false;
      if (endCustom && orderDate > endCustom) return false;
    } else if (reportDateRange === 'today') {
      if (!isJustNow && orderDate.toDateString() !== todayStr) return false;
    } else if (reportDateRange === 'yesterday') {
      if (isJustNow || orderDate.toDateString() !== yesterdayStr) return false;
    } else if (reportDateRange === 'week') {
      if (!isJustNow) {
        const diffDays = (now.getTime() - orderDate.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 7 || diffDays < 0) return false;
      }
    } else if (reportDateRange === 'month') {
      if (!isJustNow) {
        if (orderDate.getMonth() !== now.getMonth() || orderDate.getFullYear() !== now.getFullYear()) {
          return false;
        }
      }
    }
    // 'all' passes date check

    // 2. CHANNEL / ORDER TYPE FILTER
    if (reportChannelFilter !== 'all') {
      const type = (o.type || 'Dine-In').trim();
      const table = (o.table || '').toString().trim();
      const isTakeaway = type === 'Takeaway' || table === 'Takeaway';
      const isDelivery = type === 'Delivery' || table === 'Delivery';
      const isDineIn = !isTakeaway && !isDelivery;

      if (reportChannelFilter === 'Dine-In' && !isDineIn) return false;
      if (reportChannelFilter === 'Takeaway' && !isTakeaway) return false;
      if (reportChannelFilter === 'Delivery' && !isDelivery) return false;
    }

    // 3. PAYMENT STATUS FILTER
    if (reportPaymentFilter !== 'all') {
      const isPaid = o.payment === 'Paid';
      if (reportPaymentFilter === 'Paid' && !isPaid) return false;
      if (reportPaymentFilter === 'Unpaid' && isPaid) return false;
    }

    // 4. DINING TABLE FILTER
    if (reportTableFilter !== 'all') {
      const oTable = (o.table || '').toString().trim().toLowerCase();
      if (reportTableFilter.toLowerCase() === 'takeaway') {
        if (oTable !== 'takeaway' && o.type !== 'Takeaway') return false;
      } else {
        if (oTable !== reportTableFilter.trim().toLowerCase()) return false;
      }
    }

    // 5. NAME-WISE & KEYWORD SEARCH (CUSTOMER NAME, ORDER #, DISH, TABLE)
    if (reportSearchQuery) {
      const q = reportSearchQuery.toLowerCase();
      const num = String(o.orderNumber || '').toLowerCase();
      const cust = String(o.customer || '').toLowerCase();
      const tbl = String(o.table || '').toLowerCase();
      const itms = (o.items || []).some(it => String(it.name || '').toLowerCase().includes(q));
      if (!num.includes(q) && !cust.includes(q) && !tbl.includes(q) && !itms) {
        return false;
      }
    }

    return true;
  });

  // Sort newest orders first
  filtered.sort((a, b) => String(b.id).localeCompare(String(a.id), undefined, { numeric: true }));

  updateFilterStatusBar(filtered.length, ordersData.length);
  return filtered;
}

function setReportDateFilter(range) {
  reportDateRange = range;
  reportCustomStartDate = '';
  reportCustomEndDate = '';
  const fromEl = document.getElementById('rep-from-date');
  const toEl = document.getElementById('rep-to-date');
  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';

  ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
    const el = document.getElementById(`rep-filter-${r}`);
    if (el) {
      if (r === range) el.classList.add('active');
      else el.classList.remove('active');
    }
  });
  renderActiveReport();
}

function setReportCustomDate() {
  const fromEl = document.getElementById('rep-from-date');
  const toEl = document.getElementById('rep-to-date');
  reportCustomStartDate = fromEl ? fromEl.value : '';
  reportCustomEndDate = toEl ? toEl.value : '';

  if (reportCustomStartDate || reportCustomEndDate) {
    reportDateRange = 'custom';
    ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
      const el = document.getElementById(`rep-filter-${r}`);
      if (el) el.classList.remove('active');
    });
  }
  renderActiveReport();
}

function setReportSearch(val) {
  reportSearchQuery = String(val || '').trim();
  const clearBtn = document.getElementById('rep-clear-search');
  if (clearBtn) {
    clearBtn.style.display = reportSearchQuery ? 'inline-block' : 'none';
  }
  renderActiveReport();
}

function clearReportSearch() {
  const input = document.getElementById('rep-search-input');
  if (input) input.value = '';
  setReportSearch('');
}

function setReportChannelFilter(val) {
  reportChannelFilter = val || 'all';
  renderActiveReport();
}

function setReportPaymentFilter(val) {
  reportPaymentFilter = val || 'all';
  renderActiveReport();
}

function setReportTableFilter(val) {
  reportTableFilter = val || 'all';
  renderActiveReport();
}

function resetAllReportFilters() {
  reportDateRange = 'all';
  reportCustomStartDate = '';
  reportCustomEndDate = '';
  reportSearchQuery = '';
  reportChannelFilter = 'all';
  reportPaymentFilter = 'all';
  reportTableFilter = 'all';

  const fromEl = document.getElementById('rep-from-date');
  const toEl = document.getElementById('rep-to-date');
  const searchInput = document.getElementById('rep-search-input');
  const channelSel = document.getElementById('rep-channel-select');
  const paymentSel = document.getElementById('rep-payment-select');
  const tableSel = document.getElementById('rep-table-select');
  const clearBtn = document.getElementById('rep-clear-search');

  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';
  if (searchInput) searchInput.value = '';
  if (clearBtn) clearBtn.style.display = 'none';
  if (channelSel) channelSel.value = 'all';
  if (paymentSel) paymentSel.value = 'all';
  if (tableSel) tableSel.value = 'all';

  ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
    const el = document.getElementById(`rep-filter-${r}`);
    if (el) {
      if (r === 'all') el.classList.add('active');
      else el.classList.remove('active');
    }
  });

  renderActiveReport();
}

function updateFilterStatusBar(filteredCount, totalCount) {
  const countBadge = document.getElementById('rep-filter-count-badge');
  const tagsContainer = document.getElementById('rep-active-filter-tags');
  if (!countBadge) return;

  const isFiltered = (filteredCount !== totalCount) || (reportDateRange !== 'all') || reportSearchQuery || (reportChannelFilter !== 'all') || (reportPaymentFilter !== 'all') || (reportTableFilter !== 'all');

  if (isFiltered) {
    countBadge.innerHTML = `Showing <strong>${filteredCount}</strong> of <strong>${totalCount}</strong> Orders (Filtered)`;
    countBadge.style.background = '#e0f2fe';
    countBadge.style.color = '#0369a1';
    countBadge.style.borderColor = '#bae6fd';
  } else {
    countBadge.innerHTML = `Showing all <strong>${totalCount}</strong> Orders`;
    countBadge.style.background = '#f1f5f9';
    countBadge.style.color = '#475569';
    countBadge.style.borderColor = '#e2e8f0';
  }

  if (tagsContainer) {
    let tags = [];
    if (reportDateRange === 'custom') {
      tags.push(`📅 ${reportCustomStartDate || 'Start'} to ${reportCustomEndDate || 'End'}`);
    } else if (reportDateRange !== 'all') {
      tags.push(`📅 ${reportDateRange.toUpperCase()}`);
    }
    if (reportSearchQuery) tags.push(`👤 "${reportSearchQuery}"`);
    if (reportChannelFilter !== 'all') tags.push(`🛵 ${reportChannelFilter}`);
    if (reportPaymentFilter !== 'all') tags.push(`💳 ${reportPaymentFilter}`);
    if (reportTableFilter !== 'all') tags.push(`🪑 ${reportTableFilter}`);

    if (tags.length > 0) {
      tagsContainer.innerHTML = tags.map(t => `<span class="rep-active-tag">${t}</span>`).join('');
    } else {
      tagsContainer.innerHTML = '';
    }
  }
}

function populateReportFilterDropdowns() {
  const tableSel = document.getElementById('rep-table-select');
  if (!tableSel) return;

  const currentVal = tableSel.value || 'all';

  let html = '<option value="all">All Dining Tables</option>';
  html += '<option value="Takeaway">📦 Takeaway Orders</option>';

  const uniqueTables = new Set();
  if (Array.isArray(tablesData)) {
    tablesData.forEach(t => { if (t.name) uniqueTables.add(t.name); });
  }
  if (Array.isArray(ordersData)) {
    ordersData.forEach(o => {
      const tbl = (o.table || '').toString().trim();
      if (tbl && tbl !== 'Takeaway' && tbl !== 'Delivery' && tbl !== 'None') {
        uniqueTables.add(tbl);
      }
    });
  }

  Array.from(uniqueTables).sort().forEach(tblName => {
    html += `<option value="${tblName}">🪑 Table ${tblName.replace(/^Table\s*/i, '')}</option>`;
  });

  tableSel.innerHTML = html;
  tableSel.value = currentVal;
}

function switchReportTab(tabName) {
  activeReportTab = tabName;
  ['sales', 'items', 'channels', 'payments', 'tables', 'hourly', 'gst'].forEach(t => {
    const btn = document.getElementById(`rep-tab-${t}`);
    if (btn) {
      if (t === tabName) btn.classList.add('active');
      else btn.classList.remove('active');
    }
  });

  const titles = {
    sales: { title: '📊 Sales Summary Report', sub: 'Consolidated revenue, order counts, tax breakdown and average ticket size' },
    items: { title: '🍲 Item-wise Dish Sales Report', sub: 'Dish popularity, units sold, total revenue and category performance' },
    channels: { title: '🛵 Order Channels Report', sub: 'Comparative analysis of Dine-In, Takeaway, and Home Delivery orders' },
    payments: { title: '💳 Payment & Settlement Report', sub: 'Collected cash/online payments vs unsettled active collections' },
    tables: { title: '🪑 Table Performance Report', sub: 'Dining table utilization rate, orders served, and revenue per table' },
    hourly: { title: '⏰ Peak Hours & Meal Slots Report', sub: 'Hourly demand analysis across Morning, Lunch, Evening, and Dinner slots' },
    gst: { title: '🧾 GST & Tax Compliance Report', sub: 'Taxable food value, CGST (2.5%), SGST (2.5%), and total GST liability' }
  };

  const info = titles[tabName] || titles.sales;
  const h2 = document.getElementById('rep-title');
  const p = document.getElementById('rep-subtitle');
  if (h2) h2.textContent = info.title;
  if (p) p.textContent = info.sub;

  renderActiveReport();
}

async function refreshReports() {
  const btn = document.getElementById('rep-refresh-btn');
  if (btn) btn.innerHTML = '⏳ Loading...';
  if (typeof hydratedOrderIds !== 'undefined' && hydratedOrderIds && typeof hydratedOrderIds.clear === 'function') {
    hydratedOrderIds.clear();
  }
  if (typeof isZohoReady !== 'undefined' && isZohoReady) {
    await loadLiveOrders();
  }
  populateReportFilterDropdowns();
  renderActiveReport();
  if (btn) btn.innerHTML = '🔄 Refresh';
}

function renderActiveReport() {
  populateReportFilterDropdowns();
  const orders = getReportFilteredOrders();

  // Update Top High-level KPIs
  updateReportsKPIs(orders);

  if (activeReportTab === 'sales') {
    renderSalesReport(orders);
  } else if (activeReportTab === 'items') {
    renderItemsReport(orders);
  } else if (activeReportTab === 'channels') {
    renderChannelsReport(orders);
  } else if (activeReportTab === 'payments') {
    renderPaymentsReport(orders);
  } else if (activeReportTab === 'tables') {
    renderTablesReport(orders);
  } else if (activeReportTab === 'hourly') {
    renderHourlyReport(orders);
  } else if (activeReportTab === 'gst') {
    renderGstReport(orders);
  }
}

// 1. TOP GLOBAL KPIS
function updateReportsKPIs(orders) {
  let totalRevenue = 0;
  let totalPaid = 0;
  let totalPending = 0;
  let totalItemsCount = 0;

  orders.forEach(o => {
    const tot = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    totalRevenue += tot;
    if (o.payment === 'Paid') totalPaid += tot;
    else totalPending += tot;

    if (Array.isArray(o.items)) {
      o.items.forEach(it => { totalItemsCount += (parseInt(it.qty) || 1); });
    }
  });

  const aov = orders.length > 0 ? (totalRevenue / orders.length) : 0;

  const elRev = document.getElementById('rep-kpi-revenue');
  const elOrders = document.getElementById('rep-kpi-orders');
  const elAov = document.getElementById('rep-kpi-aov');
  const elItems = document.getElementById('rep-kpi-items');

  if (elRev) elRev.textContent = '₹' + totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (elOrders) elOrders.textContent = orders.length;
  if (elAov) elAov.textContent = '₹' + aov.toFixed(2);
  if (elItems) elItems.textContent = totalItemsCount;
}

// 2. SALES SUMMARY REPORT
function renderSalesReport(orders) {
  const container = document.getElementById('report-table-container');
  if (!container) return;

  if (orders.length === 0) {
    container.innerHTML = `<div class="rep-empty">No orders found for the selected time filter.</div>`;
    return;
  }

  let grossTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let netTotal = 0;

  const rowsHtml = orders.map((o, idx) => {
    const tot = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    const taxRate = (taxSettings.cgst + taxSettings.sgst);
    const subtotal = taxRate > 0 ? (tot / (1 + (taxRate / 100))) : tot;
    const cgst = (subtotal * taxSettings.cgst) / 100;
    const sgst = (subtotal * taxSettings.sgst) / 100;

    grossTotal += subtotal;
    cgstTotal += cgst;
    sgstTotal += sgst;
    netTotal += tot;

    const isPaid = o.payment === 'Paid';

    if (!o.items || o.items.length === 0) {
      if (Array.isArray(kotTickets)) {
        const kot = kotTickets.find(t => String(t.orderId) === String(o.id) || String(t.orderNumber) === String(o.orderNumber));
        if (kot && Array.isArray(kot.items) && kot.items.length > 0) {
          o.items = [...kot.items];
        }
      }
      if (!o.items || o.items.length === 0) {
        if (typeof getCachedItemsForOrder === 'function') {
          const recovered = getCachedItemsForOrder(o.id, o.orderNumber);
          if (recovered.length > 0) o.items = recovered;
        } else {
          try {
            const cached = localStorage.getItem('pos_order_items_' + o.id) || localStorage.getItem('pos_order_items_' + o.orderNumber);
            if (cached) {
              const parsed = JSON.parse(cached);
              if (Array.isArray(parsed) && parsed.length > 0) o.items = parsed;
            }
          } catch(e) {}
        }
      }
    }

    let totalQty = 0;
    if (Array.isArray(o.items) && o.items.length > 0) {
      totalQty = o.items.reduce((acc, it) => acc + (parseInt(it.qty) || 1), 0);
    }

    const displayTime = (typeof formatOrderDisplayTime === 'function') ? formatOrderDisplayTime(o) : (o.time || '-');

    return `
      <tr>
        <td><strong>#${o.orderNumber}</strong></td>
        <td>${displayTime}</td>
        <td>${o.type || 'Dine-In'}</td>
        <td>${o.customer || 'Guest'}</td>
        <td>${totalQty > 0 ? `${totalQty} items` : (tot > 0 ? '1 item' : '0 items')}</td>
        <td>₹${subtotal.toFixed(2)}</td>
        <td>₹${cgst.toFixed(2)}</td>
        <td>₹${sgst.toFixed(2)}</td>
        <td><strong>₹${tot.toFixed(2)}</strong></td>
        <td><span class="status-pill status-${isPaid ? 'paid' : 'unpaid'}">${o.payment}</span></td>
      </tr>
    `;
  }).join('');

  container.innerHTML = `
    <table class="pos-table rep-table" id="exportable-report-table">
      <thead>
        <tr>
          <th>Order #</th>
          <th>Date / Time</th>
          <th>Channel</th>
          <th>Customer</th>
          <th>Quantity</th>
          <th>Subtotal</th>
          <th>CGST (${taxSettings.cgst}%)</th>
          <th>SGST (${taxSettings.sgst}%)</th>
          <th>Grand Total</th>
          <th>Payment</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
      <tfoot>
        <tr class="rep-total-row">
          <td colspan="5"><strong>TOTALS (${orders.length} Orders)</strong></td>
          <td><strong>₹${grossTotal.toFixed(2)}</strong></td>
          <td><strong>₹${cgstTotal.toFixed(2)}</strong></td>
          <td><strong>₹${sgstTotal.toFixed(2)}</strong></td>
          <td><strong>₹${netTotal.toFixed(2)}</strong></td>
          <td></td>
        </tr>
      </tfoot>
    </table>
  `;
}

// 3. ITEM-WISE DISH SALES REPORT
function renderItemsReport(orders) {
  const container = document.getElementById('report-table-container');
  if (!container) return;

  const itemMap = {}; // name -> { name, category, qty, price, revenue }
  let totalRevenueAll = 0;
  let totalQtyAll = 0;

  orders.forEach(o => {
    if ((!o.items || o.items.length === 0) && typeof calculateOrderTotal === 'function') {
      calculateOrderTotal(o);
    }
    (o.items || []).forEach(it => {
      const name = it.name || 'Dish';
      const qty = parseInt(it.qty) || 1;
      let price = parseFloat(it.price) || 0;
      const menuItem = Array.isArray(menuData) ? menuData.find(m => m.name && m.name.toLowerCase() === name.toLowerCase()) : null;
      if (price === 0 && menuItem && menuItem.price) price = parseFloat(menuItem.price) || 0;
      const rev = qty * price;

      if (!itemMap[name]) {
        itemMap[name] = {
          name: name,
          category: menuItem ? menuItem.category : 'Main Course',
          qty: 0,
          price: price,
          revenue: 0
        };
      } else if (itemMap[name].price === 0 && price > 0) {
        itemMap[name].price = price;
      }
      itemMap[name].qty += qty;
      itemMap[name].revenue += rev;
      totalRevenueAll += rev;
      totalQtyAll += qty;
    });
  });

  const sorted = Object.values(itemMap).sort((a, b) => b.revenue - a.revenue);

  if (sorted.length === 0) {
    container.innerHTML = `<div class="rep-empty">No item sales recorded for this period.</div>`;
    return;
  }

  const rows = sorted.map((it, idx) => {
    const share = totalRevenueAll > 0 ? ((it.revenue / totalRevenueAll) * 100).toFixed(1) : 0;
    return `
      <tr>
        <td><strong>#${idx + 1}</strong></td>
        <td><strong>${it.name}</strong></td>
        <td><span class="rep-cat-badge">${it.category}</span></td>
        <td>₹${it.price.toFixed(2)}</td>
        <td><strong>${it.qty}</strong></td>
        <td><strong>₹${it.revenue.toFixed(2)}</strong></td>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <div class="rep-mini-bar-track">
              <div class="rep-mini-bar-fill" style="width: ${share}%;"></div>
            </div>
            <span>${share}%</span>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  container.innerHTML = `
    <table class="pos-table rep-table" id="exportable-report-table">
      <thead>
        <tr>
          <th>Rank</th>
          <th>Dish / Item Name</th>
          <th>Category</th>
          <th>Unit Price</th>
          <th>Quantity Sold</th>
          <th>Total Sales (₹)</th>
          <th>Share %</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
      <tfoot>
        <tr class="rep-total-row">
          <td colspan="4"><strong>TOTALS</strong></td>
          <td><strong>${totalQtyAll} Units</strong></td>
          <td><strong>₹${totalRevenueAll.toFixed(2)}</strong></td>
          <td><strong>100%</strong></td>
        </tr>
      </tfoot>
    </table>
  `;
}

// 4. CHANNELS (DINE-IN / TAKEAWAY / DELIVERY) REPORT
function renderChannelsReport(orders) {
  const container = document.getElementById('report-table-container');
  if (!container) return;

  const channels = {
    'Dine-In': { count: 0, revenue: 0, itemsCount: 0 },
    'Takeaway': { count: 0, revenue: 0, itemsCount: 0 },
    'Delivery': { count: 0, revenue: 0, itemsCount: 0 }
  };

  let grandTotal = 0;
  let totalChannelItems = 0;

  orders.forEach(o => {
    const t = (o.type || 'Dine-In').trim();
    const ch = (t === 'Takeaway' || o.table === 'Takeaway') ? 'Takeaway' :
               ((t === 'Delivery' || o.table === 'Delivery') ? 'Delivery' : 'Dine-In');

    const tot = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    channels[ch].count++;
    channels[ch].revenue += tot;
    grandTotal += tot;

    (o.items || []).forEach(it => {
      const q = parseInt(it.qty) || 1;
      channels[ch].itemsCount += q;
      totalChannelItems += q;
    });
  });

  const rows = Object.keys(channels).map(chName => {
    const ch = channels[chName];
    const pct = grandTotal > 0 ? ((ch.revenue / grandTotal) * 100).toFixed(1) : 0;
    const aov = ch.count > 0 ? (ch.revenue / ch.count) : 0;
    return `
      <tr>
        <td><strong>${chName === 'Dine-In' ? '🪑 Dine-In' : (chName === 'Takeaway' ? '📦 Takeaway' : '🛵 Delivery')}</strong></td>
        <td><strong>${ch.count}</strong></td>
        <td>${ch.itemsCount}</td>
        <td>₹${aov.toFixed(2)}</td>
        <td><strong>₹${ch.revenue.toFixed(2)}</strong></td>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <div class="rep-mini-bar-track">
              <div class="rep-mini-bar-fill" style="width: ${pct}%;"></div>
            </div>
            <span>${pct}%</span>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  container.innerHTML = `
    <table class="pos-table rep-table" id="exportable-report-table">
      <thead>
        <tr>
          <th>Order Channel</th>
          <th>Total Orders</th>
          <th>Items Prepared</th>
          <th>Avg Ticket Size</th>
          <th>Total Sales (₹)</th>
          <th>Share %</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
      <tfoot>
        <tr class="rep-total-row">
          <td><strong>TOTALS</strong></td>
          <td><strong>${orders.length}</strong></td>
          <td><strong>${totalChannelItems}</strong></td>
          <td><strong>₹${orders.length > 0 ? (grandTotal / orders.length).toFixed(2) : '0.00'}</strong></td>
          <td><strong>₹${grandTotal.toFixed(2)}</strong></td>
          <td><strong>100%</strong></td>
        </tr>
      </tfoot>
    </table>
  `;
}

// 5. PAYMENT & SETTLEMENT REPORT
function renderPaymentsReport(orders) {
  const container = document.getElementById('report-table-container');
  if (!container) return;

  let paidCount = 0;
  let paidRev = 0;
  let unpaidCount = 0;
  let unpaidRev = 0;

  orders.forEach(o => {
    const tot = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    if (o.payment === 'Paid') {
      paidCount++;
      paidRev += tot;
    } else {
      unpaidCount++;
      unpaidRev += tot;
    }
  });

  const totalRev = paidRev + unpaidRev;
  const pPaid = totalRev > 0 ? ((paidRev / totalRev) * 100).toFixed(1) : 100;
  const pUnpaid = totalRev > 0 ? ((unpaidRev / totalRev) * 100).toFixed(1) : 0;

  container.innerHTML = `
    <table class="pos-table rep-table" id="exportable-report-table">
      <thead>
        <tr>
          <th>Payment Status</th>
          <th>Order Count</th>
          <th>Amount (₹)</th>
          <th>Collection Ratio</th>
          <th>Remarks</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><span class="status-pill status-paid">✅ Settled / Paid</span></td>
          <td><strong>${paidCount}</strong></td>
          <td><strong>₹${paidRev.toFixed(2)}</strong></td>
          <td><strong>${pPaid}%</strong></td>
          <td style="color: var(--success); font-weight: 600;">Fully Collected</td>
        </tr>
        <tr>
          <td><span class="status-pill status-unpaid">⏳ Unsettled / Active</span></td>
          <td><strong>${unpaidCount}</strong></td>
          <td><strong>₹${unpaidRev.toFixed(2)}</strong></td>
          <td><strong>${pUnpaid}%</strong></td>
          <td style="color: var(--warning); font-weight: 600;">Awaiting Customer Payment</td>
        </tr>
      </tbody>
      <tfoot>
        <tr class="rep-total-row">
          <td><strong>TOTAL</strong></td>
          <td><strong>${orders.length}</strong></td>
          <td><strong>₹${totalRev.toFixed(2)}</strong></td>
          <td><strong>100%</strong></td>
          <td></td>
        </tr>
      </tfoot>
    </table>
  `;
}

// 6. TABLE PERFORMANCE REPORT
function renderTablesReport(orders) {
  const container = document.getElementById('report-table-container');
  if (!container) return;

  const tableMap = {}; // tableName -> { name, capacity, orderCount, revenue }
  const normalizedLookup = {}; // stripped lower name -> tableMap key

  tablesData.forEach(t => {
    tableMap[t.name] = {
      name: t.name,
      capacity: t.capacity || 4,
      orderCount: 0,
      revenue: 0,
      activeStatus: t.status
    };
    const norm = String(t.name).replace(/^Table\s*/i, '').trim().toLowerCase();
    if (norm) normalizedLookup[norm] = t.name;
  });

  let totalServed = 0;
  let totalTableRevenue = 0;

  orders.forEach(o => {
    const tbl = (o.table || '').toString().trim();
    const normTbl = tbl.replace(/^Table\s*/i, '').trim().toLowerCase();
    const targetKey = tableMap[tbl] ? tbl : normalizedLookup[normTbl];
    if (targetKey && tableMap[targetKey]) {
      const tot = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
      tableMap[targetKey].orderCount++;
      tableMap[targetKey].revenue += tot;
      totalServed++;
      totalTableRevenue += tot;
    }
  });

  const list = Object.values(tableMap);

  if (list.length === 0) {
    container.innerHTML = `<div class="rep-empty">No dining tables found.</div>`;
    return;
  }

  const rows = list.map(t => {
    const avgSpend = t.orderCount > 0 ? (t.revenue / t.orderCount) : 0;
    return `
      <tr>
        <td><strong>🪑 ${t.name}</strong></td>
        <td>${t.capacity} Guests</td>
        <td><span class="legend-badge ${t.activeStatus}">${t.activeStatus === 'occupied' ? '🔴 Occupied' : '🟢 Available'}</span></td>
        <td><strong>${t.orderCount}</strong></td>
        <td>₹${avgSpend.toFixed(2)}</td>
        <td><strong>₹${t.revenue.toFixed(2)}</strong></td>
      </tr>
    `;
  }).join('');

  const overallAvg = totalServed > 0 ? (totalTableRevenue / totalServed) : 0;

  container.innerHTML = `
    <table class="pos-table rep-table" id="exportable-report-table">
      <thead>
        <tr>
          <th>Table Name</th>
          <th>Seating Capacity</th>
          <th>Current Status</th>
          <th>Total Orders Served</th>
          <th>Avg Spend per Order</th>
          <th>Total Revenue Generated</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
      <tfoot>
        <tr class="rep-total-row">
          <td colspan="3"><strong>TOTALS</strong></td>
          <td><strong>${totalServed}</strong></td>
          <td><strong>₹${overallAvg.toFixed(2)}</strong></td>
          <td><strong>₹${totalTableRevenue.toFixed(2)}</strong></td>
        </tr>
      </tfoot>
    </table>
  `;
}

// 7. HOURLY TRENDS REPORT
function renderHourlyReport(orders) {
  const container = document.getElementById('report-table-container');
  if (!container) return;

  const slots = [
    { name: 'Morning (08:00 AM - 12:00 PM)', orders: 0, revenue: 0 },
    { name: 'Lunch (12:00 PM - 04:00 PM)', orders: 0, revenue: 0 },
    { name: 'Evening (04:00 PM - 07:00 PM)', orders: 0, revenue: 0 },
    { name: 'Dinner (07:00 PM - 11:30 PM)', orders: 0, revenue: 0 }
  ];

  let totalSales = 0;

  orders.forEach(o => {
    let hour = 13;
    const dispTimeVal = (typeof formatOrderDisplayTime === 'function') ? formatOrderDisplayTime(o) : (o.time || '');
    if (dispTimeVal) {
      const match = String(dispTimeVal).match(/(\d+):(\d+)\s*(am|pm)?/i);
      if (match) {
        let h = parseInt(match[1]);
        const m = match[3] ? match[3].toLowerCase() : '';
        if (m === 'pm' && h < 12) h += 12;
        if (m === 'am' && h === 12) h = 0;
        hour = h;
      }
    }

    const tot = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    totalSales += tot;

    if (hour >= 8 && hour < 12) {
      slots[0].orders++;
      slots[0].revenue += tot;
    } else if (hour >= 12 && hour < 16) {
      slots[1].orders++;
      slots[1].revenue += tot;
    } else if (hour >= 16 && hour < 19) {
      slots[2].orders++;
      slots[2].revenue += tot;
    } else {
      slots[3].orders++;
      slots[3].revenue += tot;
    }
  });

  const rows = slots.map(s => {
    const pct = totalSales > 0 ? ((s.revenue / totalSales) * 100).toFixed(1) : 0;
    return `
      <tr>
        <td><strong>⏰ ${s.name}</strong></td>
        <td><strong>${s.orders}</strong></td>
        <td><strong>₹${s.revenue.toFixed(2)}</strong></td>
        <td>
          <div style="display: flex; align-items: center; gap: 8px;">
            <div class="rep-mini-bar-track">
              <div class="rep-mini-bar-fill" style="width: ${pct}%;"></div>
            </div>
            <span>${pct}%</span>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  container.innerHTML = `
    <table class="pos-table rep-table" id="exportable-report-table">
      <thead>
        <tr>
          <th>Meal Slot / Time Window</th>
          <th>Orders Count</th>
          <th>Total Sales (₹)</th>
          <th>Revenue Share %</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
      <tfoot>
        <tr class="rep-total-row">
          <td><strong>TOTALS</strong></td>
          <td><strong>${orders.length}</strong></td>
          <td><strong>₹${totalSales.toFixed(2)}</strong></td>
          <td><strong>100%</strong></td>
        </tr>
      </tfoot>
    </table>
  `;
}

// 8. GST TAX REPORT
function renderGstReport(orders) {
  const container = document.getElementById('report-table-container');
  if (!container) return;

  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalInvoice = 0;

  const rows = orders.map(o => {
    const tot = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    const taxRate = (taxSettings.cgst + taxSettings.sgst);
    const taxable = taxRate > 0 ? (tot / (1 + (taxRate / 100))) : tot;
    const cgst = (taxable * taxSettings.cgst) / 100;
    const sgst = (taxable * taxSettings.sgst) / 100;

    totalTaxable += taxable;
    totalCgst += cgst;
    totalSgst += sgst;
    totalInvoice += tot;

    const displayTime = (typeof formatOrderDisplayTime === 'function') ? formatOrderDisplayTime(o) : (o.time || '-');

    return `
      <tr>
        <td><strong>#${o.orderNumber}</strong></td>
        <td>${displayTime}</td>
        <td>${o.customer || 'Guest'}</td>
        <td>₹${taxable.toFixed(2)}</td>
        <td>₹${cgst.toFixed(2)}</td>
        <td>₹${sgst.toFixed(2)}</td>
        <td>₹${(cgst + sgst).toFixed(2)}</td>
        <td><strong>₹${tot.toFixed(2)}</strong></td>
      </tr>
    `;
  }).join('');

  container.innerHTML = `
    <table class="pos-table rep-table" id="exportable-report-table">
      <thead>
        <tr>
          <th>Invoice / Order #</th>
          <th>Date</th>
          <th>Customer</th>
          <th>Taxable Value (₹)</th>
          <th>CGST (${taxSettings.cgst}%)</th>
          <th>SGST (${taxSettings.sgst}%)</th>
          <th>Total GST</th>
          <th>Invoice Total (₹)</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
      <tfoot>
        <tr class="rep-total-row">
          <td colspan="3"><strong>TAX SUMMARY TOTALS</strong></td>
          <td><strong>₹${totalTaxable.toFixed(2)}</strong></td>
          <td><strong>₹${totalCgst.toFixed(2)}</strong></td>
          <td><strong>₹${totalSgst.toFixed(2)}</strong></td>
          <td><strong>₹${(totalCgst + totalSgst).toFixed(2)}</strong></td>
          <td><strong>₹${totalInvoice.toFixed(2)}</strong></td>
        </tr>
      </tfoot>
    </table>
  `;
}

// 9. EXPORT REPORT TO CSV SPREADSHEET
function exportReportToCSV() {
  const table = document.getElementById('exportable-report-table');
  if (!table) {
    alert('No report data available to export.');
    return;
  }

  let csv = [];
  const rows = table.querySelectorAll('tr');

  for (let i = 0; i < rows.length; i++) {
    const row = [];
    const cols = rows[i].querySelectorAll('th, td');
    for (let j = 0; j < cols.length; j++) {
      let text = cols[j].innerText.replace(/(\r\n|\n|\r)/gm, ' ').replace(/"/g, '""').trim();
      row.push(`"${text}"`);
    }
    csv.push(row.join(','));
  }

  const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv.join('\n'));
  const link = document.createElement('a');
  link.setAttribute('href', csvContent);
  const now = new Date().toISOString().slice(0, 10);
  link.setAttribute('download', `restaurant_${activeReportTab}_report_${now}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// 10. PRINT REPORT
function printCurrentReport() {
  window.print();
}

// Initial tab setup
document.addEventListener('DOMContentLoaded', () => {
  switchReportTab(activeReportTab);
});
