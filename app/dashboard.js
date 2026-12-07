/**
 * Module: Restaurant Executive Dashboard (dashboard.js)
 * Real-time Restaurant KPIs, Live Table Floor Status, Sales Analytics,
 * Top-Selling Dishes, Kitchen Pipeline, and Recent Activity Feed.
 */

let dashboardTimeRange = 'today'; // 'today', 'week', 'all'

async function refreshDashboard() {
  const btn = document.getElementById('dash-refresh-btn');
  if (btn) btn.innerHTML = '⏳ Refreshing...';
  if (isZohoReady) {
    await loadLiveOrders();
  }
  renderDashboard();
  if (btn) btn.innerHTML = '🔄 Refresh Stats';
}

function setDashboardTimeFilter(period) {
  dashboardTimeRange = period;
  ['today', 'week', 'all'].forEach(p => {
    const el = document.getElementById(`dash-filter-${p}`);
    if (el) {
      if (p === period) el.classList.add('active');
      else el.classList.remove('active');
    }
  });
  renderDashboard();
}

// Filter orders based on selected time range
function getFilteredDashboardOrders() {
  if (!ordersData || ordersData.length === 0) return [];
  if (dashboardTimeRange === 'all') return [...ordersData];

  const now = new Date();
  const todayStr = now.toDateString();

  return ordersData.filter(o => {
    const parseFn = (typeof parseOrderDate === 'function') ? parseOrderDate : (ord => new Date());
    const d = parseFn(o);

    if (dashboardTimeRange === 'today') {
      return d.toDateString() === todayStr;
    } else if (dashboardTimeRange === 'week') {
      const diffDays = (now.getTime() - d.getTime()) / (1000 * 3600 * 24);
      return diffDays <= 7 && diffDays >= 0;
    }
    return true;
  });
}

function renderDashboard() {
  const container = document.getElementById('view-dashboard');
  if (!container) return;

  const currentOrders = getFilteredDashboardOrders();

  // 1. Calculations & Metrics
  let totalRevenue = 0;
  let pendingRevenue = 0;
  let paidOrdersCount = 0;
  let pendingOrdersCount = 0;

  let dineInCount = 0;
  let dineInSales = 0;
  let takeawayCount = 0;
  let takeawaySales = 0;
  let deliveryCount = 0;
  let deliverySales = 0;

  const dishSalesMap = {}; // name -> { qty, revenue, category }

  currentOrders.forEach(o => {
    const total = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    const isPaid = o.payment === 'Paid';
    const type = (o.type || 'Dine-In').trim();

    if (isPaid) {
      totalRevenue += total;
      paidOrdersCount++;
    } else {
      pendingRevenue += total;
      pendingOrdersCount++;
    }

    // Type breakdown
    if (type.toLowerCase() === 'takeaway' || o.table === 'Takeaway') {
      takeawayCount++;
      takeawaySales += total;
    } else if (type.toLowerCase() === 'delivery' || o.table === 'Delivery') {
      deliveryCount++;
      deliverySales += total;
    } else {
      dineInCount++;
      dineInSales += total;
    }

    // Dish sales calculation
    if (Array.isArray(o.items)) {
      o.items.forEach(it => {
        const dishName = it.name || 'Unknown Dish';
        const qty = parseInt(it.qty) || 1;
        const price = parseFloat(it.price) || 0;
        const itemRev = qty * price;

        if (!dishSalesMap[dishName]) {
          dishSalesMap[dishName] = { name: dishName, qty: 0, revenue: 0 };
        }
        dishSalesMap[dishName].qty += qty;
        dishSalesMap[dishName].revenue += itemRev;
      });
    }
  });

  const totalOrdersCount = currentOrders.length;
  const aov = paidOrdersCount > 0 ? (totalRevenue / paidOrdersCount) : 0;

  // Tables metrics
  const totalTables = tablesData.length;
  const occupiedTables = tablesData.filter(t => t.status === 'occupied').length;
  const availableTables = totalTables - occupiedTables;
  const occupancyRate = totalTables > 0 ? Math.round((occupiedTables / totalTables) * 100) : 0;

  // Kitchen (KOT) metrics
  const activeKot = (typeof kotTickets !== 'undefined') ? kotTickets : [];
  const kotNew = activeKot.filter(k => !k.status || k.status === 'New Order').length;
  const kotCooking = activeKot.filter(k => k.status === 'Cooking in Kitchen').length;
  const kotServed = activeKot.filter(k => k.status === 'Served' || k.status === 'Completed').length;
  const totalActiveKitchen = kotNew + kotCooking;

  // Update KPI Elements
  const elRev = document.getElementById('dash-stat-revenue');
  const elPendingRev = document.getElementById('dash-stat-pending-revenue');
  const elOrders = document.getElementById('dash-stat-orders');
  const elOrdersSub = document.getElementById('dash-stat-orders-sub');
  const elOccupancy = document.getElementById('dash-stat-occupancy');
  const elOccupancySub = document.getElementById('dash-stat-occupancy-sub');
  const elOccBar = document.getElementById('dash-stat-occupancy-bar');
  const elKitchen = document.getElementById('dash-stat-kitchen');
  const elKitchenSub = document.getElementById('dash-stat-kitchen-sub');
  const elAov = document.getElementById('dash-stat-aov');
  const elPendingCount = document.getElementById('dash-stat-unsettled-count');

  if (elRev) elRev.textContent = '₹' + totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (elPendingRev) elPendingRev.textContent = '₹' + pendingRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' pending collection';
  if (elOrders) elOrders.textContent = totalOrdersCount;
  if (elOrdersSub) elOrdersSub.textContent = `${dineInCount} Dine-In • ${takeawayCount} Takeaway • ${deliveryCount} Delivery`;
  if (elOccupancy) elOccupancy.textContent = `${occupiedTables} / ${totalTables} Tables (${occupancyRate}%)`;
  if (elOccupancySub) elOccupancySub.textContent = `${availableTables} Available • ${occupiedTables} Occupied`;
  if (elOccBar) elOccBar.style.width = `${occupancyRate}%`;
  if (elKitchen) elKitchen.textContent = `${totalActiveKitchen} Live Tickets`;
  if (elKitchenSub) elKitchenSub.textContent = `${kotNew} New Orders • ${kotCooking} Cooking • ${kotServed} Ready`;
  if (elAov) elAov.textContent = '₹' + aov.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (elPendingCount) elPendingCount.textContent = `${pendingOrdersCount} Unsettled Bills (₹${pendingRevenue.toFixed(0)})`;

  // Render Charts & Breakdowns
  renderOrderTypeProgress(dineInCount, takeawayCount, deliveryCount, totalOrdersCount, dineInSales, takeawaySales, deliverySales);
  renderPaymentSplit(totalRevenue, pendingRevenue);
  renderHourlySalesTrend(currentOrders);
  renderDashboardFloorTables();
  renderTopDishes(dishSalesMap);
  renderDashboardRecentOrders(currentOrders);
}

// 1. Order Channels Progress Bar & Metrics
function renderOrderTypeProgress(dineIn, takeaway, delivery, total, dineRev, takeRev, delRev) {
  const barDine = document.getElementById('dash-bar-dinein');
  const barTake = document.getElementById('dash-bar-takeaway');
  const barDel = document.getElementById('dash-bar-delivery');

  const pDine = total > 0 ? Math.round((dineIn / total) * 100) : 0;
  const pTake = total > 0 ? Math.round((takeaway / total) * 100) : 0;
  const pDel = total > 0 ? Math.max(0, 100 - pDine - pTake) : 0;

  if (barDine) { barDine.style.width = `${pDine}%`; barDine.title = `Dine-In: ${dineIn} (${pDine}%)`; }
  if (barTake) { barTake.style.width = `${pTake}%`; barTake.title = `Takeaway: ${takeaway} (${pTake}%)`; }
  if (barDel) { barDel.style.width = `${pDel}%`; barDel.title = `Delivery: ${delivery} (${pDel}%)`; }

  const txtDine = document.getElementById('dash-txt-dinein');
  const txtTake = document.getElementById('dash-txt-takeaway');
  const txtDel = document.getElementById('dash-txt-delivery');

  if (txtDine) txtDine.innerHTML = `<strong>${dineIn}</strong> orders (${pDine}%) • ₹${dineRev.toFixed(0)}`;
  if (txtTake) txtTake.innerHTML = `<strong>${takeaway}</strong> orders (${pTake}%) • ₹${takeRev.toFixed(0)}`;
  if (txtDel) txtDel.innerHTML = `<strong>${delivery}</strong> orders (${pDel}%) • ₹${delRev.toFixed(0)}`;
}

// 2. Payment Split (Collected vs Pending)
function renderPaymentSplit(paidRev, pendingRev) {
  const total = paidRev + pendingRev;
  const pPaid = total > 0 ? Math.round((paidRev / total) * 100) : 100;
  const pPending = 100 - pPaid;

  const barPaid = document.getElementById('dash-pay-bar-paid');
  const barPending = document.getElementById('dash-pay-bar-pending');
  const txtPaid = document.getElementById('dash-pay-txt-paid');
  const txtPending = document.getElementById('dash-pay-txt-pending');

  if (barPaid) barPaid.style.width = `${pPaid}%`;
  if (barPending) barPending.style.width = `${pPending}%`;

  if (txtPaid) txtPaid.innerHTML = `<strong>₹${paidRev.toFixed(2)}</strong> (${pPaid}%)`;
  if (txtPending) txtPending.innerHTML = `<strong>₹${pendingRev.toFixed(2)}</strong> (${pPending}%)`;
}

// 3. Peak Hours / Hourly Distribution
function renderHourlySalesTrend(orders) {
  const container = document.getElementById('dash-hourly-chart');
  if (!container) return;

  // 4 main restaurant meal slots
  const slots = [
    { label: 'Morning (8AM-12PM)', count: 0, sales: 0 },
    { label: 'Lunch (12PM-4PM)', count: 0, sales: 0 },
    { label: 'Evening (4PM-7PM)', count: 0, sales: 0 },
    { label: 'Dinner (7PM-11PM)', count: 0, sales: 0 }
  ];

  orders.forEach(o => {
    let hour = 13; // default lunch
    if (o.time) {
      const match = String(o.time).match(/(\d+):(\d+)\s*(am|pm)?/i);
      if (match) {
        let h = parseInt(match[1]);
        const m = match[3] ? match[3].toLowerCase() : '';
        if (m === 'pm' && h < 12) h += 12;
        if (m === 'am' && h === 12) h = 0;
        hour = h;
      }
    }

    const total = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);

    if (hour >= 8 && hour < 12) {
      slots[0].count++;
      slots[0].sales += total;
    } else if (hour >= 12 && hour < 16) {
      slots[1].count++;
      slots[1].sales += total;
    } else if (hour >= 16 && hour < 19) {
      slots[2].count++;
      slots[2].sales += total;
    } else {
      slots[3].count++;
      slots[3].sales += total;
    }
  });

  const maxOrders = Math.max(...slots.map(s => s.count), 1);

  container.innerHTML = slots.map(slot => {
    const heightPct = Math.max(14, Math.round((slot.count / maxOrders) * 100));
    return `
      <div class="hourly-bar-col">
        <div class="hourly-bar-track">
          <div class="hourly-bar-fill" style="height: ${heightPct}%;" title="${slot.label}: ${slot.count} orders (₹${slot.sales.toFixed(0)})">
            <span class="hourly-bar-val">${slot.count}</span>
          </div>
        </div>
        <div class="hourly-bar-label">${slot.label.split(' ')[0]}</div>
        <div class="hourly-bar-sub">₹${slot.sales.toFixed(0)}</div>
      </div>
    `;
  }).join('');
}

// 4. Live Table Floor Map Cards
function renderDashboardFloorTables() {
  const container = document.getElementById('dash-tables-grid');
  if (!container) return;

  if (tablesData.length === 0) {
    container.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 24px;">No dining tables configured in Zoho.</div>`;
    return;
  }

  container.innerHTML = tablesData.map(t => {
    const isOcc = t.status === 'occupied';
    
    // Find active order for this table
    const activeOrder = ordersData.find(o => 
      o.payment !== 'Paid' && 
      o.status !== 'Completed' && 
      (o.table || '').toString().trim() === t.name
    );

    let activeOrderHtml = '';
    if (isOcc && activeOrder) {
      const orderTotal = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(activeOrder) : (activeOrder.total || 0);
      activeOrderHtml = `
        <div class="dash-table-order-info">
          <div class="dash-table-order-id">#${activeOrder.orderNumber} • ${activeOrder.customer || 'Guest'}</div>
          <div class="dash-table-order-bill">Bill: <strong>₹${orderTotal.toFixed(2)}</strong></div>
          <button class="dash-btn-table-action view-bill" onclick="dashOpenTableBill('${activeOrder.id}')">🧾 View Bill</button>
        </div>
      `;
    } else {
      activeOrderHtml = `
        <div class="dash-table-available-box">
          <span style="font-size: 11px; color: var(--success); font-weight: 600;">Ready for guests</span>
          <button class="dash-btn-table-action take-order" onclick="dashPunchOrderForTable('${t.id}', '${t.name}')">🛒 Take Order</button>
        </div>
      `;
    }

    return `
      <div class="dash-table-card ${isOcc ? 'occupied' : 'available'}">
        <div class="dash-table-card-header">
          <div class="dash-table-title">
            <span class="dash-table-icon">🪑</span>
            <strong>${t.name}</strong>
          </div>
          <span class="dash-table-badge ${isOcc ? 'occupied' : 'available'}">
            ${isOcc ? '🔴 Occupied' : '🟢 Available'}
          </span>
        </div>
        <div class="dash-table-cap">Capacity: ${t.capacity || 4} Guests</div>
        ${activeOrderHtml}
      </div>
    `;
  }).join('');
}

// 5. Top Selling Dishes Leaderboard
function renderTopDishes(dishSalesMap) {
  const container = document.getElementById('dash-top-dishes-list');
  if (!container) return;

  const sortedDishes = Object.values(dishSalesMap).sort((a, b) => b.qty - a.qty).slice(0, 5);

  if (sortedDishes.length === 0) {
    container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 24px; font-size: 13px;">No dish sales recorded yet today.</div>`;
    return;
  }

  const maxQty = sortedDishes[0].qty || 1;
  const rankIcons = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];

  container.innerHTML = sortedDishes.map((dish, idx) => {
    const pct = Math.round((dish.qty / maxQty) * 100);
    return `
      <div class="top-dish-item">
        <div class="top-dish-rank">${rankIcons[idx] || (idx + 1)}</div>
        <div class="top-dish-info">
          <div class="top-dish-name-row">
            <span class="top-dish-name">${dish.name}</span>
            <span class="top-dish-sales">₹${dish.revenue.toFixed(2)}</span>
          </div>
          <div class="top-dish-bar-track">
            <div class="top-dish-bar-fill" style="width: ${pct}%;"></div>
          </div>
          <div class="top-dish-sub">${dish.qty} orders sold</div>
        </div>
      </div>
    `;
  }).join('');
}

// 6. Recent Orders Live Stream
function renderDashboardRecentOrders(orders) {
  const tbody = document.getElementById('dash-recent-orders-body');
  if (!tbody) return;

  const recent = [...orders].sort((a, b) => {
    return String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
  }).slice(0, 6);

  if (recent.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 28px;">No orders recorded yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = recent.map(o => {
    const isPaid = o.payment === 'Paid';
    const liveStatus = (typeof getOrderLiveStatus === 'function') ? getOrderLiveStatus(o) : (o.status || 'New Order');
    const displayTime = (typeof formatOrderDisplayTime === 'function') ? formatOrderDisplayTime(o) : (o.time || 'Just now');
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

    const grand = typeof calculateOrderTotal === 'function' ? calculateOrderTotal(o) : (o.total || 0);
    const isTakeaway = o.type === 'Takeaway' || o.table === 'Takeaway';
    const isDelivery = o.type === 'Delivery' || o.table === 'Delivery';

    const itemsSummary = (o.items && o.items.length > 0)
      ? o.items.map(it => `${it.name} (${it.qty})`).join(', ')
      : 'Items in KOT';

    return `
      <tr>
        <td><strong>#${o.orderNumber}</strong></td>
        <td style="font-size: 11px; color: var(--text-muted); font-weight: 600;">${displayTime}</td>
        <td>
          ${isTakeaway ? `<span class="dash-badge-type takeaway">📦 Takeaway</span>` : 
            (isDelivery ? `<span class="dash-badge-type delivery">🛵 Delivery</span>` : 
            `<span class="dash-badge-type dinein">🪑 ${o.table}</span>`)}
        </td>
        <td>${o.customer || 'Guest'}</td>
        <td style="max-width: 180px; font-size: 11px; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${itemsSummary}">${itemsSummary}</td>
        <td><strong>₹${grand.toFixed(2)}</strong></td>
        <td><span class="status-pill status-${isPaid ? 'paid' : 'unpaid'}">${o.payment}</span></td>
      </tr>
    `;
  }).join('');
}

// Quick Actions
function dashPunchOrderForTable(tableId, tableName) {
  switchView('pos');
  const targetTable = tablesData.find(t => String(t.id) === String(tableId) || t.name === tableName);
  if (targetTable && typeof selectDiningTable === 'function') {
    selectDiningTable(targetTable);
  }
}

function dashOpenTableBill(orderId) {
  switchView('bills');
}
