/**
 * Module: Active Bills & Settlement (bills.js)
 * Grid listing active orders, payment settlement, releasing tables, and printing receipts
 */

let billsDateRange = 'all';
let billsCustomStartDate = '';
let billsCustomEndDate = '';
let billsSearchQuery = '';
let billsChannelFilter = 'all';
let billsPaymentFilter = 'all';
let billsTableFilter = 'all';

function getFilteredActiveOrders() {
  if (!ordersData || ordersData.length === 0) {
    updateBillsFilterStatusBar(0, 0);
    return [];
  }

  const now = new Date();
  const todayStr = now.toDateString();
  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = yesterday.toDateString();

  let startCustom = null;
  let endCustom = null;
  if (billsCustomStartDate) {
    startCustom = new Date(billsCustomStartDate + 'T00:00:00');
  }
  if (billsCustomEndDate) {
    endCustom = new Date(billsCustomEndDate + 'T23:59:59.999');
  }

  const filtered = ordersData.filter(o => {
    // 1. DATE-WISE FILTER
    const parseFn = (typeof parseOrderDate === 'function') ? parseOrderDate : (ord => new Date());
    const orderDate = parseFn(o);
    const timeStr = String(o.time || '').toLowerCase();
    const isJustNow = timeStr.includes('just now');

    if (billsDateRange === 'custom') {
      if (startCustom && orderDate < startCustom) return false;
      if (endCustom && orderDate > endCustom) return false;
    } else if (billsDateRange === 'today') {
      if (!isJustNow && orderDate.toDateString() !== todayStr) return false;
    } else if (billsDateRange === 'yesterday') {
      if (isJustNow || orderDate.toDateString() !== yesterdayStr) return false;
    } else if (billsDateRange === 'week') {
      if (!isJustNow) {
        const diffDays = (now.getTime() - orderDate.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 7 || diffDays < 0) return false;
      }
    } else if (billsDateRange === 'month') {
      if (!isJustNow) {
        if (orderDate.getMonth() !== now.getMonth() || orderDate.getFullYear() !== now.getFullYear()) {
          return false;
        }
      }
    }

    // 2. CHANNEL / ORDER TYPE FILTER
    if (billsChannelFilter !== 'all') {
      const type = (o.type || 'Dine-In').trim();
      const table = (o.table || '').toString().trim();
      const isTakeaway = type === 'Takeaway' || table === 'Takeaway';
      const isDelivery = type === 'Delivery' || table === 'Delivery';
      const isDineIn = !isTakeaway && !isDelivery;

      if (billsChannelFilter === 'Dine-In' && !isDineIn) return false;
      if (billsChannelFilter === 'Takeaway' && !isTakeaway) return false;
      if (billsChannelFilter === 'Delivery' && !isDelivery) return false;
    }

    // 3. PAYMENT STATUS FILTER
    if (billsPaymentFilter !== 'all') {
      const isPaid = o.payment === 'Paid';
      if (billsPaymentFilter === 'Paid' && !isPaid) return false;
      if (billsPaymentFilter === 'Unpaid' && isPaid) return false;
    }

    // 4. DINING TABLE FILTER
    if (billsTableFilter !== 'all') {
      const oTable = (o.table || '').toString().trim().toLowerCase();
      if (billsTableFilter.toLowerCase() === 'takeaway') {
        if (oTable !== 'takeaway' && o.type !== 'Takeaway') return false;
      } else {
        if (oTable !== billsTableFilter.trim().toLowerCase()) return false;
      }
    }

    // 5. SEARCH (CUSTOMER NAME, ORDER #, TABLE, DISH)
    if (billsSearchQuery) {
      const q = billsSearchQuery.toLowerCase();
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

  updateBillsFilterStatusBar(filtered.length, ordersData.length);
  return filtered;
}

function setBillsDateFilter(range) {
  billsDateRange = range;
  billsCustomStartDate = '';
  billsCustomEndDate = '';
  const fromEl = document.getElementById('bills-from-date');
  const toEl = document.getElementById('bills-to-date');
  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';

  ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
    const el = document.getElementById(`bills-filter-${r}`);
    if (el) {
      if (r === range) el.classList.add('active');
      else el.classList.remove('active');
    }
  });
  renderActiveOrders();
}

function setBillsCustomDate() {
  const fromEl = document.getElementById('bills-from-date');
  const toEl = document.getElementById('bills-to-date');
  billsCustomStartDate = fromEl ? fromEl.value : '';
  billsCustomEndDate = toEl ? toEl.value : '';

  if (billsCustomStartDate || billsCustomEndDate) {
    billsDateRange = 'custom';
    ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
      const el = document.getElementById(`bills-filter-${r}`);
      if (el) el.classList.remove('active');
    });
  }
  renderActiveOrders();
}

function setBillsSearch(val) {
  billsSearchQuery = String(val || '').trim();
  const clearBtn = document.getElementById('bills-clear-search');
  if (clearBtn) {
    clearBtn.style.display = billsSearchQuery ? 'inline-block' : 'none';
  }
  renderActiveOrders();
}

function clearBillsSearch() {
  const input = document.getElementById('bills-search-input');
  if (input) input.value = '';
  setBillsSearch('');
}

function setBillsChannelFilter(val) {
  billsChannelFilter = val || 'all';
  renderActiveOrders();
}

function setBillsPaymentFilter(val) {
  billsPaymentFilter = val || 'all';
  renderActiveOrders();
}

function setBillsTableFilter(val) {
  billsTableFilter = val || 'all';
  renderActiveOrders();
}

function resetAllBillsFilters() {
  billsDateRange = 'all';
  billsCustomStartDate = '';
  billsCustomEndDate = '';
  billsSearchQuery = '';
  billsChannelFilter = 'all';
  billsPaymentFilter = 'all';
  billsTableFilter = 'all';

  const fromEl = document.getElementById('bills-from-date');
  const toEl = document.getElementById('bills-to-date');
  const searchInput = document.getElementById('bills-search-input');
  const channelSel = document.getElementById('bills-channel-select');
  const paymentSel = document.getElementById('bills-payment-select');
  const tableSel = document.getElementById('bills-table-select');
  const clearBtn = document.getElementById('bills-clear-search');

  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';
  if (searchInput) searchInput.value = '';
  if (clearBtn) clearBtn.style.display = 'none';
  if (channelSel) channelSel.value = 'all';
  if (paymentSel) paymentSel.value = 'all';
  if (tableSel) tableSel.value = 'all';

  ['today', 'yesterday', 'week', 'month', 'all'].forEach(r => {
    const el = document.getElementById(`bills-filter-${r}`);
    if (el) {
      if (r === 'all') el.classList.add('active');
      else el.classList.remove('active');
    }
  });

  renderActiveOrders();
}

function updateBillsFilterStatusBar(filteredCount, totalCount) {
  const countBadge = document.getElementById('bills-filter-count-badge');
  const tagsContainer = document.getElementById('bills-active-filter-tags');
  if (!countBadge) return;

  const isFiltered = (filteredCount !== totalCount) || (billsDateRange !== 'all') || billsSearchQuery || (billsChannelFilter !== 'all') || (billsPaymentFilter !== 'all') || (billsTableFilter !== 'all');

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
    if (billsDateRange === 'custom') {
      tags.push(`📅 ${billsCustomStartDate || 'Start'} to ${billsCustomEndDate || 'End'}`);
    } else if (billsDateRange !== 'all') {
      tags.push(`📅 ${billsDateRange.toUpperCase()}`);
    }
    if (billsSearchQuery) tags.push(`🔍 "${billsSearchQuery}"`);
    if (billsChannelFilter !== 'all') tags.push(`🛵 ${billsChannelFilter}`);
    if (billsPaymentFilter !== 'all') tags.push(`💳 ${billsPaymentFilter}`);
    if (billsTableFilter !== 'all') tags.push(`🪑 ${billsTableFilter}`);

    if (tags.length > 0) {
      tagsContainer.innerHTML = tags.map(t => `<span class="rep-active-tag">${t}</span>`).join('');
    } else {
      tagsContainer.innerHTML = '';
    }
  }
}

function populateBillsFilterDropdowns() {
  const tableSel = document.getElementById('bills-table-select');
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

async function refreshBills() {
  if (typeof hydratedOrderIds !== 'undefined' && hydratedOrderIds && typeof hydratedOrderIds.clear === 'function') {
    hydratedOrderIds.clear();
  }
  if (isZohoReady) {
    await loadLiveOrders();
  }
  populateBillsFilterDropdowns();
  renderActiveOrders();
}

function renderActiveOrders() {
  populateBillsFilterDropdowns();
  const tbody = document.getElementById('orders-table-body') || document.getElementById('active-orders-body');
  if (!tbody) return;

  const displayOrders = getFilteredActiveOrders();

  if (displayOrders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; color: var(--text-muted); padding: 30px;">No matching orders found.</td></tr>`;
    return;
  }

  tbody.innerHTML = displayOrders.map(o => {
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
    const grand = calculateOrderTotal(o);
    const isTakeaway = o.type === 'Takeaway' || o.table === 'Takeaway';
    const isDelivery = o.type === 'Delivery' || o.table === 'Delivery';

    const itemsSummary = (o.items && o.items.length > 0)
      ? o.items.map(it => `${it.name} (${it.qty})`).join(', ')
      : 'Details in KOT';

    return `
      <tr>
        <td><strong>#${o.orderNumber}</strong></td>
        <td><strong style="color: #334155; font-size: 12px;">${displayTime}</strong></td>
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
            <strong>Table ${o.table}</strong>
          `)}
        </td>
        <td><span style="font-size: 11px; font-weight: 600; color: #475569;">${o.type || 'Dine-In'}</span></td>
        <td>${o.customer}</td>
        <td style="max-width: 220px; font-size: 11px; color: var(--text-muted); word-break: break-word;">${itemsSummary}</td>
        <td><strong>₹${grand.toFixed(2)}</strong></td>
        <td><span class="status-pill status-${statusClass}">${statusIcon} ${liveStatus}</span></td>
        <td><span class="status-pill status-${isPaid ? 'paid' : 'unpaid'}">${o.payment}</span></td>
        <td>
          ${!isPaid ? `
            <button class="table-action-btn edit" style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; font-weight: 600;" onclick="editOrderInPOS('${o.id}')">✏️ Add Items</button>
            <button class="table-action-btn pay" onclick="payAndCompleteOrder('${o.id}')">💵 Pay Bill</button>
          ` : `
            <span style="color: var(--success); font-size: 11px; font-weight: 700;">Paid</span>
          `}
          <button class="table-action-btn" onclick="openReceipt('${o.id}')">🖨️ Print Bill</button>
        </td>
      </tr>
    `;
  }).join('');
}

async function payAndCompleteOrder(orderId) {
  const o = ordersData.find(item => String(item.id) === String(orderId) || String(item.orderNumber) === String(orderId));
  if (!o) return;

  o.payment = 'Paid';
  o.status = 'Completed';
  const grandTotal = (typeof calculateOrderTotal === 'function') ? calculateOrderTotal(o) : (parseFloat(o.total) || 0);
  if (grandTotal > 0) o.total = grandTotal;

  try {
    localStorage.setItem('pos_order_status_' + o.id, 'Completed');
    if (o.orderNumber) localStorage.setItem('pos_order_status_' + o.orderNumber, 'Completed');
    if (Array.isArray(o.items) && o.items.length > 0) {
      localStorage.setItem('pos_order_items_' + o.id, JSON.stringify(o.items));
      if (o.orderNumber) localStorage.setItem('pos_order_items_' + o.orderNumber, JSON.stringify(o.items));
    }
    if (o.discount) {
      localStorage.setItem('pos_order_discount_' + o.id, String(o.discount));
      if (o.orderNumber) localStorage.setItem('pos_order_discount_' + o.orderNumber, String(o.discount));
    }
    if (grandTotal > 0) {
      localStorage.setItem('pos_order_total_' + o.id, String(grandTotal));
      if (o.orderNumber) localStorage.setItem('pos_order_total_' + o.orderNumber, String(grandTotal));
    }
  } catch(e) {}

  const isTakeaway = o.type === 'Takeaway' || o.table === 'Takeaway';
  const isDelivery = o.type === 'Delivery' || o.table === 'Delivery';

  if (isZohoReady && ZOHO.CREATOR) {
    const zohoRecordId = o.id || orderId;
    const totalRounded = grandTotal > 0 ? Math.round(grandTotal * 100) / 100 : 0;
    const payloads = totalRounded > 0 ? [
      { Payment_Status: 'Paid', order_status: 'Completed', Grand_Total: totalRounded },
      { Payment_Status: 'Paid', order_status: 'Completed' },
      { Payment_Status: 'Paid', Order_Status: 'Completed', Grand_Total: totalRounded },
      { Payment_Status: 'Paid', Order_Status: 'Completed', Total_Amount: totalRounded },
      { Payment_Status: 'Paid', Order_Status: 'Completed', Total: totalRounded },
      { Payment_Status: 'Paid', Order_Status: 'Completed' },
      { Payment_Status: 'Paid', order_status: 'Served' },
      { Payment_Status: 'Paid', Order_Status: 'Served' },
      { Payment_Status: 'Paid' }
    ] : [
      { Payment_Status: 'Paid', order_status: 'Completed' },
      { Payment_Status: 'Paid', Order_Status: 'Completed' },
      { Payment_Status: 'Paid', order_status: 'Served' },
      { Payment_Status: 'Paid', Order_Status: 'Served' },
      { Payment_Status: 'Paid' }
    ];
    if (typeof updateZohoOrderRecord === 'function') {
      await updateZohoOrderRecord(zohoRecordId, payloads);
    } else {
      for (const payData of payloads) {
        try {
          const resp = await ZOHO.CREATOR.API.updateRecord({
            reportName: 'All_Orders',
            id: zohoRecordId,
            data: { data: payData }
          });
          if (resp && (resp.code === 3000 || resp.result === 'success' || (resp.data && resp.data.ID))) {
            break;
          }
        } catch (e) {
          console.warn('Zoho pay update attempt failed:', payData, e);
        }
      }
    }

    if (o.table && !isTakeaway && !isDelivery && o.table !== 'None') {
      const tbl = tablesData.find(t => t.name === o.table);
      if (tbl && tbl.id) {
        tbl.status = 'available';
        try {
          await ZOHO.CREATOR.API.updateRecord({
            reportName: 'All_Dining_Tables',
            id: tbl.id,
            data: {
              data: {
                Status: 'Available'
              }
            }
          });
        } catch (tblErr) {
          console.warn('Release table in Zoho error:', tblErr);
        }
      }
    }
  }

  if (o.table && !isTakeaway && !isDelivery && o.table !== 'None') {
    const tbl = tablesData.find(t => t.name === o.table);
    if (tbl) {
      tbl.status = 'available';
    }
  }

  // Clear all active KOT tickets for this completed order
  if (typeof kotTickets !== 'undefined') {
    kotTickets = kotTickets.filter(t => String(t.orderId) !== String(o.id) && String(t.orderNumber) !== String(o.orderNumber));
    if (typeof saveKOTTickets === 'function') saveKOTTickets();
  }

  if (typeof saveCachedMasterData === 'function') saveCachedMasterData();
  syncTableOccupancy();
  renderActiveOrders();
  if (typeof renderOrderHistory === 'function') renderOrderHistory();
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof renderActiveReport === 'function') renderActiveReport();
  if (typeof renderTables === 'function') renderTables();
  if (typeof renderKOT === 'function') renderKOT();

  if (isTakeaway) {
    alert(`✅ Bill for Takeaway Order #${o.orderNumber} (${o.customer}) is Paid!`);
  } else if (isDelivery) {
    alert(`✅ Bill for Delivery Order #${o.orderNumber} (${o.customer}) is Paid!`);
  } else {
    alert(`✅ Bill for Order #${o.orderNumber} is Paid! Table ${o.table} is now Available.`);
  }
}

function openReceipt(orderId) {
  const o = ordersData.find(item => String(item.id) === String(orderId) || String(item.orderNumber) === String(orderId));
  if (!o) {
    alert('Order details not found for receipt printing.');
    return;
  }

  const content = document.getElementById('receipt-content');
  if (!content) return;

  const subtotal = o.items.reduce((acc, it) => acc + (it.price * it.qty), 0);
  let disc = parseFloat(o.discount || 0) || 0;
  if (!disc) {
    try {
      const cachedD = localStorage.getItem('pos_order_discount_' + o.id) || localStorage.getItem('pos_order_discount_' + o.orderNumber);
      if (cachedD) disc = parseFloat(cachedD) || 0;
    } catch(e) {}
  }
  const taxable = Math.max(0, subtotal - disc);
  const cgst = (taxable * taxSettings.cgst) / 100;
  const sgst = (taxable * taxSettings.sgst) / 100;
  const grandTotal = o.total > 0 ? o.total : (taxable + cgst + sgst);
  const isTakeaway = o.type === 'Takeaway' || o.table === 'Takeaway';
  const isDelivery = o.type === 'Delivery' || o.table === 'Delivery';

  const restName = (typeof restaurantSettings !== 'undefined' && restaurantSettings.name) ? restaurantSettings.name : 'Khana Khajana';
  const restTag = (typeof restaurantSettings !== 'undefined' && restaurantSettings.tagline) ? restaurantSettings.tagline : 'Smart Restaurant Terminal';
  const restPhone = (typeof restaurantSettings !== 'undefined' && restaurantSettings.phone) ? restaurantSettings.phone : '';
  const restAddr = (typeof restaurantSettings !== 'undefined' && restaurantSettings.address) ? restaurantSettings.address : '';
  const restGst = (typeof restaurantSettings !== 'undefined' && restaurantSettings.gstin) ? restaurantSettings.gstin : '';
  const restFssai = (typeof restaurantSettings !== 'undefined' && restaurantSettings.fssai) ? restaurantSettings.fssai : '';
  const restLogo = (typeof restaurantSettings !== 'undefined' && restaurantSettings.logo) ? restaurantSettings.logo : '';
  const restFooter = (typeof restaurantSettings !== 'undefined' && restaurantSettings.footerMessage) ? restaurantSettings.footerMessage : '';

  const logoHtml = restLogo && (restLogo.startsWith('http') || restLogo.startsWith('data:') || restLogo.startsWith('/'))
    ? `<div style="text-align: center; margin-bottom: 6px;"><img src="${restLogo}" alt="Logo" style="max-height: 48px; max-width: 140px; object-fit: contain;"></div>`
    : '';

  const addrHtml = restAddr ? `<div style="font-size: 11px; text-align: center; color: #444; margin-bottom: 2px;">${restAddr}</div>` : '';
  const phoneHtml = restPhone ? `<div style="font-size: 11px; text-align: center; color: #444; margin-bottom: 2px;">📞 Ph: ${restPhone}</div>` : '';
  const gstHtml = restGst ? `<div style="font-size: 11px; text-align: center; font-weight: 700; color: #111; margin-bottom: 2px;">GSTIN: ${restGst}</div>` : '';
  const fssaiHtml = restFssai ? `<div style="font-size: 10px; text-align: center; color: #666; margin-bottom: 4px;">FSSAI Lic: ${restFssai}</div>` : '';

  const footerText = restFooter || (isTakeaway 
    ? 'Thank you for your Takeaway order!<br>Enjoy your food & please visit again.' 
    : 'Thank you for dining with us!<br>Please visit again.');

  content.innerHTML = `
    <div class="thermal-bill">
      ${logoHtml}
      <div class="bill-title">${restName}</div>
      <div class="bill-subtitle" style="font-size: 11px; text-align: center; color: #444; margin-bottom: 4px;">${restTag}</div>
      ${addrHtml}
      ${phoneHtml}
      ${gstHtml}
      ${fssaiHtml}
      <div class="bill-line"></div>
      <div class="bill-row">
        <span><strong>Order:</strong> #${o.orderNumber}</span>
        <span><strong>${isTakeaway ? 'Type' : (isDelivery ? 'Type' : 'Table')}:</strong> ${isTakeaway ? '📦 Takeaway' : (isDelivery ? '🛵 Delivery' : 'Table ' + o.table)}</span>
      </div>
      <div class="bill-row">
        <span><strong>Date:</strong> ${(typeof formatOrderDisplayTime === 'function' ? formatOrderDisplayTime(o) : o.time)}</span>
        <span><strong>Type:</strong> ${o.type}</span>
      </div>
      <div class="bill-row">
        <span><strong>Guest:</strong> ${o.customer}</span>
        <span><strong>Status:</strong> ${o.payment}</span>
      </div>
      <div class="bill-line"></div>
      <div style="font-weight: 700; margin-bottom: 4px;">Items:</div>
      ${o.items.length > 0 ? o.items.map(it => `
        <div class="bill-row">
          <span>${it.name} x ${it.qty}</span>
          <span>&#8377;${(it.price * it.qty).toFixed(2)}</span>
        </div>
      `).join('') : '<div style="font-size: 11px; padding: 4px 0;">Details in KOT</div>'}
      <div class="bill-line"></div>
      <div class="bill-row">
        <span>Subtotal:</span>
        <span>&#8377;${subtotal.toFixed(2)}</span>
      </div>
      ${disc > 0 ? `
      <div class="bill-row" style="color: #15803d; font-weight: 700;">
        <span>Discount:</span>
        <span>-&#8377;${disc.toFixed(2)}</span>
      </div>
      ` : ''}
      <div class="bill-row">
        <span>CGST (${taxSettings.cgst}%):</span>
        <span>&#8377;${cgst.toFixed(2)}</span>
      </div>
      <div class="bill-row">
        <span>SGST (${taxSettings.sgst}%):</span>
        <span>&#8377;${sgst.toFixed(2)}</span>
      </div>
      <div class="bill-line"></div>
      <div class="bill-row" style="font-weight: 800; font-size: 14px;">
        <span>Grand Total:</span>
        <span>&#8377;${grandTotal.toFixed(2)}</span>
      </div>
      <div class="bill-line"></div>
      <div style="text-align: center; font-size: 11px; margin-top: 10px; color: #444; line-height: 1.4;">
        ${footerText}
      </div>
    </div>
  `;

  const modal = document.getElementById('receipt-modal');
  if (modal) {
    modal.style.display = 'flex';
  }
}

function closeReceipt() {
  const modal = document.getElementById('receipt-modal');
  if (modal) {
    modal.style.display = 'none';
  }
}

function printReceipt() {
  const contentEl = document.getElementById('receipt-content');
  if (!contentEl) return;
  const content = contentEl.innerHTML;

  let printFrame = document.getElementById('receipt-print-frame');
  if (!printFrame) {
    printFrame = document.createElement('iframe');
    printFrame.id = 'receipt-print-frame';
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    document.body.appendChild(printFrame);
  }

  const doc = printFrame.contentWindow.document;
  const pRestName = (typeof restaurantSettings !== 'undefined' && restaurantSettings.name) ? restaurantSettings.name : 'Khana Khajana';
  doc.open();
  doc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Invoice Receipt - ${pRestName}</title>
        <style>
          @page {
            size: 80mm auto;
            margin: 0;
          }
          @media print {
            body {
              margin: 0;
              padding: 10px;
            }
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Courier New", monospace;
            margin: 0;
            padding: 12px;
            color: #000;
            background: #fff;
            width: 72mm;
            font-size: 12px;
          }
          .thermal-bill {
            width: 100%;
          }
          .bill-title {
            font-size: 16px;
            font-weight: 800;
            text-align: center;
            text-transform: uppercase;
            margin-bottom: 2px;
          }
          .bill-subtitle {
            font-size: 11px;
            text-align: center;
            color: #444;
            margin-bottom: 8px;
          }
          .bill-line {
            border-bottom: 1px dashed #000;
            margin: 6px 0;
          }
          .bill-row {
            display: flex;
            justify-content: space-between;
            font-size: 12px;
            margin: 4px 0;
          }
        </style>
      </head>
      <body>
        ${content}
      </body>
    </html>
  `);
  doc.close();

  setTimeout(() => {
    try {
      printFrame.contentWindow.focus();
      printFrame.contentWindow.print();
    } catch(e) {
      console.warn('Iframe print error, falling back to window.print():', e);
      window.print();
    }
  }, 250);
}

function editOrderInPOS(orderId) {
  const o = ordersData.find(item => String(item.id) === String(orderId) || String(item.orderNumber) === String(orderId));
  if (!o) {
    alert('Order details not found.');
    return;
  }
  if (typeof switchView === 'function') {
    switchView('pos');
  }
  if (typeof openOrderForEditing === 'function') {
    openOrderForEditing(o);
  }
}
window.editOrderInPOS = editOrderInPOS;
