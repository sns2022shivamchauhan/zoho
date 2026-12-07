/**
 * Module: Order History (history.js)
 * Complete log of all past & present orders, summary analytics, filtering, and receipt re-printing
 */

let histDateRange = 'all';
let histCustomStartDate = '';
let histCustomEndDate = '';
let histSearchQuery = '';
let histChannelFilter = 'all';
let histPaymentFilter = 'all';
let histTableFilter = 'all';

function getFilteredHistoryOrders() {
  if (!ordersData || ordersData.length === 0) {
    updateHistoryFilterStatusBar(0, 0);
    return [];
  }

  const now = new Date();
  const todayStr = now.toDateString();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  let startCustom = null;
  let endCustom = null;
  if (histCustomStartDate) {
    startCustom = new Date(histCustomStartDate + 'T00:00:00');
  }
  if (histCustomEndDate) {
    endCustom = new Date(histCustomEndDate + 'T23:59:59.999');
  }

  const filtered = ordersData.filter(o => {
    // 1. DATE-WISE FILTER
    const parseFn = (typeof parseOrderDate === 'function') ? parseOrderDate : (ord => new Date());
    const orderDate = parseFn(o);
    const timeStr = String(o.time || '').toLowerCase();
    const isJustNow = timeStr.includes('just now');

    if (histDateRange === 'custom') {
      if (startCustom && orderDate < startCustom) return false;
      if (endCustom && orderDate > endCustom) return false;
    } else if (histDateRange === 'today') {
      if (!isJustNow && orderDate.toDateString() !== todayStr) return false;
    } else if (histDateRange === 'yesterday') {
      if (isJustNow || orderDate.toDateString() !== yesterdayStr) return false;
    } else if (histDateRange === 'week') {
      if (!isJustNow) {
        const diffDays = (now.getTime() - orderDate.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 7 || diffDays < 0) return false;
      }
    } else if (histDateRange === 'month') {
      if (!isJustNow) {
        if (orderDate.getMonth() !== now.getMonth() || orderDate.getFullYear() !== now.getFullYear()) {
          return false;
        }
      }
    }

    // 2. CHANNEL / ORDER TYPE FILTER
    if (histChannelFilter !== 'all') {
      const type = (o.type || 'Dine-In').trim();
      const table = (o.table || '').toString().trim();
      const isTakeaway = type === 'Takeaway' || table === 'Takeaway';
      const isDelivery = type === 'Delivery' || table === 'Delivery';
      const isDineIn = !isTakeaway && !isDelivery;

      if (histChannelFilter === 'Dine-In' && !isDineIn) return false;
      if (histChannelFilter === 'Takeaway' && !isTakeaway) return false;
      if (histChannelFilter === 'Delivery' && !isDelivery) return false;
    }

    // 3. PAYMENT STATUS FILTER
    if (histPaymentFilter !== 'all') {
      const isPaid = o.payment === 'Paid';
      if (histPaymentFilter === 'Paid' && !isPaid) return false;
      if (histPaymentFilter === 'Unpaid' && isPaid) return false;
    }

    // 4. DINING TABLE FILTER
    if (histTableFilter !== 'all') {
      const oTable = (o.table || '').toString().trim().toLowerCase();
      if (histTableFilter.toLowerCase() === 'takeaway') {
        if (oTable !== 'takeaway' && o.type !== 'Takeaway') return false;
      } else {
        if (oTable !== histTableFilter.trim().toLowerCase()) return false;
      }
    }

    // 5. SEARCH (CUSTOMER NAME, ORDER #, TABLE, DISH)
    if (histSearchQuery) {
      const q = histSearchQuery.toLowerCase();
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

  updateHistoryFilterStatusBar(filtered.length, ordersData.length);
  return filtered;
}

function setHistoryDateFilter(range) {
  histDateRange = range;
  histCustomStartDate = '';
  histCustomEndDate = '';
  const fromEl = document.getElementById('hist-from-date');
  const toEl = document.getElementById('hist-to-date');
  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';

  ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
    const el = document.getElementById(`hist-filter-${r}`);
    if (el) {
      if (r === range) el.classList.add('active');
      else el.classList.remove('active');
    }
  });
  renderOrderHistory();
}

function setHistoryCustomDate() {
  const fromEl = document.getElementById('hist-from-date');
  const toEl = document.getElementById('hist-to-date');
  histCustomStartDate = fromEl ? fromEl.value : '';
  histCustomEndDate = toEl ? toEl.value : '';

  if (histCustomStartDate || histCustomEndDate) {
    histDateRange = 'custom';
    ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
      const el = document.getElementById(`hist-filter-${r}`);
      if (el) el.classList.remove('active');
    });
  }
  renderOrderHistory();
}

function setHistorySearch(val) {
  histSearchQuery = String(val || '').trim();
  const clearBtn = document.getElementById('hist-clear-search');
  if (clearBtn) {
    clearBtn.style.display = histSearchQuery ? 'inline-block' : 'none';
  }
  renderOrderHistory();
}

function clearHistorySearch() {
  const input = document.getElementById('hist-search-input');
  if (input) input.value = '';
  setHistorySearch('');
}

function setHistoryChannelFilter(val) {
  histChannelFilter = val || 'all';
  renderOrderHistory();
}

function setHistoryPaymentFilter(val) {
  histPaymentFilter = val || 'all';
  renderOrderHistory();
}

function setHistoryTableFilter(val) {
  histTableFilter = val || 'all';
  renderOrderHistory();
}

function resetAllHistoryFilters() {
  histDateRange = 'all';
  histCustomStartDate = '';
  histCustomEndDate = '';
  histSearchQuery = '';
  histChannelFilter = 'all';
  histPaymentFilter = 'all';
  histTableFilter = 'all';

  const fromEl = document.getElementById('hist-from-date');
  const toEl = document.getElementById('hist-to-date');
  const searchInput = document.getElementById('hist-search-input');
  const channelSel = document.getElementById('hist-channel-select');
  const paymentSel = document.getElementById('hist-payment-select');
  const tableSel = document.getElementById('hist-table-select');
  const clearBtn = document.getElementById('hist-clear-search');

  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';
  if (searchInput) searchInput.value = '';
  if (clearBtn) clearBtn.style.display = 'none';
  if (channelSel) channelSel.value = 'all';
  if (paymentSel) paymentSel.value = 'all';
  if (tableSel) tableSel.value = 'all';

  ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
    const el = document.getElementById(`hist-filter-${r}`);
    if (el) {
      if (r === 'all') el.classList.add('active');
      else el.classList.remove('active');
    }
  });

  renderOrderHistory();
}

function updateHistoryFilterStatusBar(filteredCount, totalCount) {
  const countBadge = document.getElementById('hist-filter-count-badge');
  const tagsContainer = document.getElementById('hist-active-filter-tags');
  if (!countBadge) return;

  const isFiltered = (filteredCount !== totalCount) || (histDateRange !== 'all') || histSearchQuery || (histChannelFilter !== 'all') || (histPaymentFilter !== 'all') || (histTableFilter !== 'all');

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
    if (histDateRange === 'custom') {
      tags.push(`📅 ${histCustomStartDate || 'Start'} to ${histCustomEndDate || 'End'}`);
    } else if (histDateRange !== 'all') {
      tags.push(`📅 ${histDateRange.toUpperCase()}`);
    }
    if (histSearchQuery) tags.push(`🔍 "${histSearchQuery}"`);
    if (histChannelFilter !== 'all') tags.push(`🛵 ${histChannelFilter}`);
    if (histPaymentFilter !== 'all') tags.push(`💳 ${histPaymentFilter}`);
    if (histTableFilter !== 'all') tags.push(`🪑 ${histTableFilter}`);

    if (tags.length > 0) {
      tagsContainer.innerHTML = tags.map(t => `<span class="rep-active-tag">${t}</span>`).join('');
    } else {
      tagsContainer.innerHTML = '';
    }
  }
}

function populateHistoryFilterDropdowns() {
  const tableSel = document.getElementById('hist-table-select');
  if (!tableSel) return;

  const currentVal = tableSel.value || 'all';

  let html = '<option value="all">All Dining Tables</option>';
  html += '<option value="Takeaway">📦 Takeaway Orders</option>';

  const uniqueTables = new Set();
  if (typeof tablesData !== 'undefined' && Array.isArray(tablesData)) {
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

async function refreshHistory() {
  if (typeof hydratedOrderIds !== 'undefined' && hydratedOrderIds && typeof hydratedOrderIds.clear === 'function') {
    hydratedOrderIds.clear();
  }
  if (isZohoReady) {
    await loadLiveOrders();
  }
  populateHistoryFilterDropdowns();
  renderOrderHistory();
}

function renderOrderHistory() {
  populateHistoryFilterDropdowns();
  const tbody = document.getElementById('history-table-body');
  if (!tbody) return;

  // 1. Get filtered list
  const filtered = getFilteredHistoryOrders();

  // Sort newest first
  filtered.sort((a, b) => {
    return String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
  });

  // 2. Calculate Dynamic KPI Metrics based on filtered slice!
  const totalCount = filtered.length;
  const paidOrders = filtered.filter(o => o.payment === 'Paid');
  const pendingOrders = filtered.filter(o => o.payment !== 'Paid');
  const totalRevenue = paidOrders.reduce((sum, o) => {
    const t = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (parseFloat(o.total) || 0);
    if (t > 0 && (!o.total || o.total <= 0)) o.total = t;
    return sum + t;
  }, 0);

  const countEl = document.getElementById('hist-total-count');
  const salesEl = document.getElementById('hist-total-sales');
  const paidCountEl = document.getElementById('hist-paid-count');
  const pendingCountEl = document.getElementById('hist-pending-count');

  if (countEl) countEl.textContent = totalCount;
  if (salesEl) salesEl.textContent = '₹' + totalRevenue.toFixed(2);
  if (paidCountEl) paidCountEl.textContent = paidOrders.length;
  if (pendingCountEl) pendingCountEl.textContent = pendingOrders.length;

  const tagsEl = document.getElementById('hist-active-filter-tags');
  if (tagsEl && typeof isZohoReady !== 'undefined' && isZohoReady && totalCount > 0 && totalRevenue === 0) {
    const warnId = 'hist-zoho-zero-hint';
    if (!document.getElementById(warnId)) {
      const hint = document.createElement('span');
      hint.id = warnId;
      hint.className = 'rep-active-tag';
      hint.style.cssText = 'background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa; cursor: pointer;';
      hint.textContent = '⚠️ Zoho returned ₹0 — Click "Check Zoho Fields"';
      hint.onclick = () => { if (typeof inspectZohoOrderData === 'function') inspectZohoOrderData(); };
      tagsEl.appendChild(hint);
    }
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 36px; font-size: 13px;">🔍 No matching orders found in history.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(o => {
    const isPaid = o.payment === 'Paid';
    const liveStatus = (typeof getOrderLiveStatus === 'function') ? getOrderLiveStatus(o) : (o.status || 'New Order');
    let statusClass = 'new';
    let statusIcon = '🆕';
    if (liveStatus === 'Cooking in Kitchen' || liveStatus === 'Cooking') {
      statusClass = 'cooking';
      statusIcon = '🍳';
    } else if (liveStatus === 'Served' || liveStatus === 'Completed') {
      statusClass = 'served';
      statusIcon = '✅';
    } else if (liveStatus === 'Ready to Serve' || liveStatus === 'Food Ready') {
      statusClass = 'ready';
      statusIcon = '🔔';
    }

    // Auto-recover items if empty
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

    const displayTime = (typeof formatOrderDisplayTime === 'function') ? formatOrderDisplayTime(o) : (o.time || 'Just now');
    const grand = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    const isTakeaway = o.type === 'Takeaway' || o.table === 'Takeaway';
    const isDelivery = o.type === 'Delivery' || o.table === 'Delivery';

    const itemsSummary = (o.items && o.items.length > 0)
      ? o.items.map(it => `${it.name} <strong style="color: var(--text-main);">x${it.qty}</strong>`).join(', ')
      : 'Details in KOT';

    return `
      <tr>
        <td><strong>#${o.orderNumber}</strong></td>
        <td style="font-size: 12px; color: var(--text-muted); font-weight: 600;">${displayTime}</td>
        <td>
          ${isTakeaway ? `
            <span style="background: #ffedd5; color: #c2410c; border: 1px solid #fed7aa; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">
              📦 Takeaway
            </span>
          ` : (isDelivery ? `
            <span style="background: #ede9fe; color: #6d28d9; border: 1px solid #ddd6fe; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">
              🛵 Delivery
            </span>
          ` : `
            <span style="background: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; padding: 2px 8px; border-radius: 6px; font-weight: 700; font-size: 11px;">
              🍽️ Table ${o.table}
            </span>
          `)}
        </td>
        <td><strong>${o.customer || 'Guest'}</strong></td>
        <td style="max-width: 260px; font-size: 11px; color: var(--text-muted); line-height: 1.4;">${itemsSummary}</td>
        <td><strong style="color: #0f172a; font-size: 13px;">₹${grand.toFixed(2)}</strong></td>
        <td><span class="status-pill status-${statusClass}">${statusIcon} ${liveStatus}</span></td>
        <td><span class="status-pill status-${isPaid ? 'paid' : 'unpaid'}">${o.payment}</span></td>
        <td>
          <button class="table-action-btn" onclick="openReceipt('${o.id}')" title="Re-print Thermal Receipt">
            🖨️ Re-Print Bill
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// Backward compatibility handlers
function filterHistoryTable() {
  renderOrderHistory();
}
function setHistoryStatusFilter(status) {
  setHistoryPaymentFilter(status === 'all' ? 'all' : (status === 'paid' ? 'Paid' : 'Unpaid'));
}
function setHistoryTypeFilter(type) {
  setHistoryChannelFilter(type);
}
