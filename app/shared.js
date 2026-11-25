/**
 * Module: Shared Engine (shared.js)
 * Master View Switcher, Zoho Creator SDK Init, Data Store, and KOT Tickets Manager
 */

// Custom In-App Alert Modal (Replaces browser's ugly "An embedded page at ... says" popup)
function showCustomAlert(message, customTitle) {
  let title = customTitle;
  let icon = '🍽️';

  if (!title) {
    if (message.includes('Paid') || message.includes('Payment')) {
      title = 'Payment Received';
      icon = '💵';
    } else if (message.includes('placed successfully') || message.includes('sent to Kitchen') || message.includes('placed')) {
      title = 'Order Confirmed';
      icon = '✅';
    } else if (message.includes('Repeat') || message.includes('Add-on')) {
      title = 'Kitchen Ticket Sent';
      icon = '⚡';
    } else if (message.includes('Please select') || message.includes('Please add') || message.includes('Notice')) {
      title = 'Notice';
      icon = '⚠️';
    } else {
      title = 'Khana Khajana POS';
      icon = '🍽️';
    }
  }

  let modal = document.getElementById('custom-alert-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'custom-alert-modal';
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(3px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999999;
      font-family: inherit;
    `;
    document.body.appendChild(modal);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        if (modal.style.display === 'flex') modal.style.display = 'none';
      }
    });
  }

  modal.innerHTML = `
    <div style="
      background: #ffffff;
      border-radius: 16px;
      width: 90%;
      max-width: 420px;
      padding: 26px 24px;
      box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
      text-align: center;
      animation: popUpAlert 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    ">
      <div style="font-size: 42px; margin-bottom: 12px; line-height: 1;">${icon}</div>
      <h3 style="margin: 0 0 10px 0; font-size: 18px; font-weight: 800; color: #0f172a; letter-spacing: -0.3px;">${title}</h3>
      <div style="font-size: 14px; color: #475569; line-height: 1.5; margin-bottom: 22px; word-break: break-word;">
        ${message.replace(/\n/g, '<br>')}
      </div>
      <button id="custom-alert-btn-ok" style="
        background: #059669;
        color: #ffffff;
        border: none;
        padding: 12px 24px;
        border-radius: 10px;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
        width: 100%;
        box-shadow: 0 4px 10px -1px rgba(5, 150, 105, 0.3);
        transition: all 0.2s ease;
      " onmouseover="this.style.background='#047857'" onmouseout="this.style.background='#059669'" onclick="document.getElementById('custom-alert-modal').style.display = 'none'">
        OK
      </button>
    </div>
  `;

  modal.style.display = 'flex';
  setTimeout(() => {
    const btn = document.getElementById('custom-alert-btn-ok');
    if (btn) btn.focus();
  }, 50);
}

// Override window.alert globally
window.alert = function(msg) {
  showCustomAlert(String(msg || ''));
};
window.showCustomAlert = showCustomAlert;

let isZohoReady = false;
let currentActiveView = 'pos';
let tablesData = [];
let menuData = [];
let categoriesData = ['All'];
let ordersData = [];
let kotTickets = []; // Individual KOT tickets for the kitchen board
let taxSettings = { cgst: 2.5, sgst: 2.5 };

// Dynamic Restaurant Configuration & Branding Store
let restaurantSettings = {
  id: '',
  name: '',
  tagline: '',
  phone: '',
  address: '',
  gstin: '',
  fssai: '',
  logo: '',
  cgst: 2.5,
  sgst: 2.5,
  currency: '₹',
  footerMessage: 'Thank you for dining with us! Please visit again.',
  _matchedReportName: '',
  _availableFields: []
};

// Cached Master Data Store (Persistent Across All Forms & Widgets)
function saveCachedMasterData() {
  try {
    if (tablesData && tablesData.length > 0) {
      localStorage.setItem('pos_cached_tables', JSON.stringify(tablesData));
    }
    if (menuData && menuData.length > 0) {
      localStorage.setItem('pos_cached_menu', JSON.stringify(menuData));
    }
    if (categoriesData && categoriesData.length > 0) {
      localStorage.setItem('pos_cached_categories', JSON.stringify(categoriesData));
    }
    if (ordersData && ordersData.length > 0) {
      localStorage.setItem('pos_cached_orders', JSON.stringify(ordersData));
    }
  } catch(e) {}
}

function loadCachedMasterData() {
  try {
    const rawTables = localStorage.getItem('pos_cached_tables');
    if (rawTables) {
      const parsed = JSON.parse(rawTables);
      if (Array.isArray(parsed) && parsed.length > 0) tablesData = parsed;
    }
    const rawMenu = localStorage.getItem('pos_cached_menu');
    if (rawMenu) {
      const parsed = JSON.parse(rawMenu);
      if (Array.isArray(parsed) && parsed.length > 0) menuData = parsed;
    }
    const rawCats = localStorage.getItem('pos_cached_categories');
    if (rawCats) {
      const parsed = JSON.parse(rawCats);
      if (Array.isArray(parsed) && parsed.length > 0) categoriesData = parsed;
    }
    const rawOrders = localStorage.getItem('pos_cached_orders');
    if (rawOrders) {
      const parsed = JSON.parse(rawOrders);
      if (Array.isArray(parsed) && parsed.length > 0) ordersData = parsed;
    }
  } catch(e) {}
}
loadCachedMasterData();

// Universal Cross-Page & Cross-Widget Tab Navigator
function navigatePosTab(viewName) {
  try {
    localStorage.setItem('pos_target_view', viewName);
  } catch(e) {}

  // 1. First Priority: Navigate top Zoho Creator window to Smart POS page
  try {
    if (window.top && window.top.location) {
      const topHash = String(window.top.location.hash || '');
      if (topHash.includes('#Page:') || topHash.includes('#')) {
        const newHash = topHash.replace(/#Page:[^&?#]+/, '#Page:Smart_POS');
        if (newHash !== topHash) {
          window.top.location.hash = newHash;
          return;
        }
      }
    }
  } catch(e) {}

  try {
    if (window.top && window.top.location) {
      window.top.location.hash = '#Page:Smart_POS';
      return;
    }
  } catch(e) {}

  // 2. Fallback for iframe navigation: PRESERVE ALL QUERY PARAMS (serviceOrigin, etc.)!
  const currentParams = new URLSearchParams(window.location.search);
  currentParams.set('view', viewName);
  window.location.href = 'index.html?' + currentParams.toString();
}
window.navigatePosTab = navigatePosTab;
window.openPOSTab = navigatePosTab;

function loadCachedRestaurantSettings() {
  try {
    const raw = localStorage.getItem('pos_restaurant_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.id) restaurantSettings.id = parsed.id;
      if (parsed._matchedReportName) restaurantSettings._matchedReportName = parsed._matchedReportName;
      if (parsed.name && parsed.name.trim()) restaurantSettings.name = parsed.name.trim();
      if (parsed.tagline) restaurantSettings.tagline = parsed.tagline;
      if (parsed.phone) restaurantSettings.phone = parsed.phone;
      if (parsed.address) restaurantSettings.address = parsed.address;
      if (parsed.gstin) restaurantSettings.gstin = parsed.gstin;
      if (parsed.fssai) restaurantSettings.fssai = parsed.fssai;
      if (parsed.logo) restaurantSettings.logo = parsed.logo;
      if (parsed.footerMessage) restaurantSettings.footerMessage = parsed.footerMessage;
      if (parsed.cgst !== undefined) {
        restaurantSettings.cgst = parseFloat(parsed.cgst) || 2.5;
        taxSettings.cgst = restaurantSettings.cgst;
      }
      if (parsed.sgst !== undefined) {
        restaurantSettings.sgst = parseFloat(parsed.sgst) || 2.5;
        taxSettings.sgst = restaurantSettings.sgst;
      }
    }
  } catch(e) {}
}
loadCachedRestaurantSettings();

function saveCachedRestaurantSettings() {
  try {
    localStorage.setItem('pos_restaurant_settings', JSON.stringify(restaurantSettings));
  } catch(e) {}
}

// Cross-window and cross-iframe sync
window.addEventListener('storage', (e) => {
  if (e.key === 'pos_restaurant_settings') {
    loadCachedRestaurantSettings();
    applyRestaurantBranding();
  }
});

window.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'POS_SETTINGS_UPDATED') {
    loadCachedRestaurantSettings();
    applyRestaurantBranding();
  }
});

function applyRestaurantBranding() {
  const currentName = (restaurantSettings.name && restaurantSettings.name.trim()) 
    ? restaurantSettings.name 
    : 'Restaurant POS';

  const currentTagline = (restaurantSettings.tagline && restaurantSettings.tagline.trim()) 
    ? restaurantSettings.tagline 
    : 'Smart Restaurant Terminal';

  // 1. Header Titles
  document.querySelectorAll('.brand-title').forEach(el => {
    el.textContent = currentName;
  });

  // 2. Subtitles
  document.querySelectorAll('.brand-subtitle').forEach(el => {
    el.textContent = currentTagline;
  });

  // 3. Logo Icon or Image
  document.querySelectorAll('.brand-icon').forEach(el => {
    if (restaurantSettings.logo && (restaurantSettings.logo.startsWith('http') || restaurantSettings.logo.startsWith('data:') || restaurantSettings.logo.startsWith('/'))) {
      el.innerHTML = `<img src="${restaurantSettings.logo}" alt="Logo" style="height: 38px; width: 38px; object-fit: contain; border-radius: 8px;">`;
    } else if (restaurantSettings.logo && restaurantSettings.logo.length <= 4) {
      el.textContent = restaurantSettings.logo;
    }
  });

  // 4. Update Taxes UI
  const cgstEl = document.getElementById('cgst-rate');
  const sgstEl = document.getElementById('sgst-rate');
  if (cgstEl) cgstEl.textContent = taxSettings.cgst;
  if (sgstEl) sgstEl.textContent = taxSettings.sgst;

  // 5. Document Title
  if (currentName) {
    document.title = `${currentName} - POS Terminal`;
  }
}

// Flexible field finder across any Zoho Creator record
function findFieldValue(record, keywords) {
  if (!record || typeof record !== 'object') return null;
  // 1. Direct check
  for (const k of keywords) {
    if (record[k] !== undefined && record[k] !== null && String(record[k]).trim() !== '') {
      return record[k];
    }
  }
  // 2. Case-insensitive key comparison
  const keys = Object.keys(record);
  for (const kw of keywords) {
    const cleanKw = kw.toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const key of keys) {
      const cleanKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (cleanKey === cleanKw) {
        const val = record[key];
        if (val !== undefined && val !== null && String(val).trim() !== '') {
          return val;
        }
      }
    }
  }
  return null;
}

// Smart View Detector: Accurately detects whether loaded inside Zoho Creator Dashboard or Smart POS
function detectCurrentView() {
  // 1. Direct URL Query Parameter (e.g. ?view=dashboard or ?view=pos or ?view=kot or ?view=bills)
  try {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('view')) return urlParams.get('view');
    const pg = (urlParams.get('page') || urlParams.get('pageName') || urlParams.get('page_name') || urlParams.get('pageLinkName') || '').toLowerCase();
    if (pg.includes('smart') || pg.includes('pos')) return 'pos';
    if (pg.includes('dash')) return 'dashboard';
  } catch(e) {}

  // 2. Zoho Creator SDK Parameters (initParams, queryParams, widgetParams)
  try {
    if (typeof ZOHO !== 'undefined' && ZOHO.CREATOR && ZOHO.CREATOR.UTIL) {
      const initParams = (typeof ZOHO.CREATOR.UTIL.getInitParams === 'function') ? (ZOHO.CREATOR.UTIL.getInitParams() || {}) : {};
      const queryParams = (typeof ZOHO.CREATOR.UTIL.getQueryParams === 'function') ? (ZOHO.CREATOR.UTIL.getQueryParams() || {}) : {};

      if (queryParams && queryParams.view) return queryParams.view;

      const pName = String(
        initParams.page_name || 
        initParams.pageName || 
        initParams.pageLinkName || 
        initParams.page || 
        queryParams.pageName || 
        queryParams.page || 
        ''
      ).toLowerCase();

      if (pName.includes('smart')) return 'pos';
      if (pName.includes('dash')) return 'dashboard';

      const envFrag = (initParams.envUrlFragment || '').toLowerCase();
      if (envFrag.includes('smart')) return 'pos';
      if (envFrag.includes('dashboard') || envFrag.includes('dash')) return 'dashboard';
    }
  } catch(e) {}

  // 3. Early detected view from <head> script (if explicit match)
  if (window.__earlyDetectedView) {
    return window.__earlyDetectedView;
  }

  // 4. Parent Window Hash Check (Specifically checks Zoho Creator #Page:Smart_POS vs #Page:Dashboard)
  try {
    if (window.parent && window.parent.location) {
      const parentHash = (window.parent.location.hash || '').toLowerCase();
      if (parentHash.includes('smart')) return 'pos';
      if (parentHash.includes('dash')) return 'dashboard';
    }
  } catch(e) {}

  // 5. Parent Document Title Check
  try {
    if (window.parent && window.parent.document) {
      const pTitle = (window.parent.document.title || '').toLowerCase();
      if (pTitle.includes('smart')) return 'pos';
      if (pTitle.includes('dash')) return 'dashboard';
    }
  } catch(e) {}

  // 6. Frame Name or Window Hash
  try {
    const wn = (window.name || '').toLowerCase();
    if (wn.includes('smart')) return 'pos';
    if (wn.includes('dash')) return 'dashboard';

    const wh = (window.location.hash || '').toLowerCase();
    if (wh.includes('smart')) return 'pos';
    if (wh.includes('dash')) return 'dashboard';
  } catch(e) {}

  return 'pos';
}
window.detectCurrentView = detectCurrentView;

// Instant Tab Switcher
function switchView(viewName) {
  currentActiveView = viewName;

  // Remove early head style if present so inline display styles take full effect
  const earlyStyle = document.getElementById('early-view-style');
  if (earlyStyle) earlyStyle.remove();

  ['dashboard', 'pos', 'kot', 'bills', 'history'].forEach(v => {
    const tabBtn = document.getElementById(`tab-${v}`);
    const viewContainer = document.getElementById(`view-${v}`);
    if (tabBtn) tabBtn.classList.remove('active');
    if (viewContainer) {
      viewContainer.style.setProperty('display', 'none', 'important');
    }
  });

  const activeBtn = document.getElementById(`tab-${viewName}`);
  const activeView = document.getElementById(`view-${viewName}`);
  if (activeBtn) activeBtn.classList.add('active');
  if (activeView) {
    activeView.style.setProperty('display', 'flex', 'important');
  }

  if (viewName === 'dashboard') {
    if (typeof renderDashboard === 'function') renderDashboard();
  } else if (viewName === 'pos') {
    syncTableOccupancy();
    renderTables();
    renderCategories();
    renderMenu();
  } else if (viewName === 'kot') {
    renderKOT();
  } else if (viewName === 'bills') {
    renderActiveOrders();
  } else if (viewName === 'history') {
    if (typeof renderOrderHistory === 'function') renderOrderHistory();
  }
}

// Clock
function startClock() {
  const clockEl = document.getElementById('live-clock');
  if (!clockEl) return;
  setInterval(() => {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString('en-IN', { hour12: true });
  }, 1000);
}

// Formatters
function formatTableVal(tbl, defaultType) {
  if (!tbl) return defaultType || 'Dine-In';
  if (typeof tbl === 'object') {
    return tbl.display_value || tbl.Table_Number || tbl.Table_Name || 'Table';
  }
  return tbl;
}

function formatItemNameVal(it) {
  if (!it) return 'Dish';
  if (it.name) return it.name;
  if (it.Food_Menu) {
    if (typeof it.Food_Menu === 'object') {
      return it.Food_Menu.display_value || it.Food_Menu.Dish_Name || it.Food_Menu.Item_Name || 'Dish';
    }
    const found = menuData.find(m => m.id == it.Food_Menu);
    if (found) return found.name;
    return it.Food_Menu;
  }
  return it.Dish_Name || it.Item_Name || 'Dish';
}

// Sequential Order Number System (Starts from 1: #ORD-1, #ORD-2, #ORD-3...)
let orderSeqMap = {};

function initOrderSeqMap() {
  try {
    const raw = localStorage.getItem('pos_order_seq_map');
    if (raw) orderSeqMap = JSON.parse(raw);
  } catch(e) {
    orderSeqMap = {};
  }
}
initOrderSeqMap();

function saveOrderSeqMap() {
  try {
    localStorage.setItem('pos_order_seq_map', JSON.stringify(orderSeqMap));
  } catch(e) {}
}

function getNextOrderSeq() {
  const values = Object.values(orderSeqMap);
  if (values.length === 0) return 1;
  const max = Math.max(...values.map(v => parseInt(v) || 0));
  return max + 1;
}

function getOrderSeqNumber(id, orderNum) {
  // If Zoho Creator already provides an auto-number like "1", "ORD-1", etc.
  if (orderNum && String(orderNum).trim() && !String(orderNum).includes('427573600000')) {
    const clean = String(orderNum).trim();
    return clean.startsWith('ORD-') ? clean : `ORD-${clean}`;
  }

  const idStr = String(id || '');
  if (!idStr) return 'ORD-1';

  if (!orderSeqMap[idStr]) {
    orderSeqMap[idStr] = getNextOrderSeq();
    saveOrderSeqMap();
  }

  return `ORD-${orderSeqMap[idStr]}`;
}

function formatOrderNumber(orderNum, id) {
  return getOrderSeqNumber(id, orderNum);
}

// Robust Date Parsing Helper across ISO and Zoho Creator date-time formats
function parseOrderDate(o) {
  if (!o) return new Date();
  if (o._parsedDate) return o._parsedDate;
  const raw = o.date || o.time || o.rawTime || o.Added_Time || o.Order_Time || '';
  if (!raw || String(raw).toLowerCase().includes('just now')) {
    o._parsedDate = new Date();
    return o._parsedDate;
  }
  let d = new Date(raw);
  if (!isNaN(d.getTime())) {
    o._parsedDate = d;
    return d;
  }
  const parts = String(raw).trim().split(/[\s,]+/);
  if (parts.length > 0) {
    const slashParts = parts[0].split(/[-\/]/);
    if (slashParts.length === 3) {
      const months = { jan:0, feb:1, mar:2, apr:3, may:4, jun:5, jul:6, aug:7, sep:8, oct:9, nov:10, dec:11 };
      const mStr = slashParts[1].toLowerCase().substring(0, 3);
      if (months[mStr] !== undefined) {
        d = new Date(parseInt(slashParts[2]), months[mStr], parseInt(slashParts[0]));
        if (!isNaN(d.getTime())) {
          o._parsedDate = d;
          return d;
        }
      }
    }
  }
  o._parsedDate = new Date();
  return o._parsedDate;
}
window.parseOrderDate = parseOrderDate;

// Zoho Report Fetch Helper
async function fetchZohoReport(candidateReportNames) {
  const res = await fetchZohoReportWithMeta(candidateReportNames);
  return res ? res.data : null;
}

async function fetchZohoReportWithMeta(candidateReportNames) {
  if (!isZohoReady || !ZOHO.CREATOR) return null;
  for (const repName of candidateReportNames) {
    try {
      const resp = await ZOHO.CREATOR.API.getAllRecords({ reportName: repName });
      if (resp && resp.data && Array.isArray(resp.data) && resp.data.length > 0) {
        return { reportName: repName, data: resp.data };
      }
    } catch (e) {
      // Continue next
    }
  }
  return null;
}

// KOT Tickets Persistence (Local storage cache so tickets survive tab switches & reloads)
function loadKOTTickets() {
  try {
    const raw = localStorage.getItem('pos_kot_tickets');
    if (raw) {
      kotTickets = JSON.parse(raw);
    }
  } catch(e) {
    kotTickets = [];
  }

  // If kotTickets is empty (e.g. initial setup), seed with existing active orders
  if (!kotTickets || kotTickets.length === 0) {
    kotTickets = [];
    ordersData.forEach(o => {
      if (o.payment !== 'Paid' && o.status !== 'Completed' && o.status !== 'Served') {
        kotTickets.push({
          id: 'kot_' + o.id + '_init',
          orderId: o.id,
          orderNumber: o.orderNumber,
          table: o.table,
          customer: o.customer,
          time: o.time,
          isAddon: false,
          items: (o.items && o.items.length > 0) ? [...o.items] : [],
          status: o.status || 'New Order'
        });
      }
    });
    saveKOTTickets();
  }
}

function saveKOTTickets() {
  try {
    localStorage.setItem('pos_kot_tickets', JSON.stringify(kotTickets));
  } catch(e) {}
}

// Master Zoho Creator Initialization
document.addEventListener('DOMContentLoaded', () => {
  startClock();
  applyRestaurantBranding();

  // 1. Check if another page/form requested a specific tab via localStorage
  let currentReqView = detectCurrentView();
  try {
    const target = localStorage.getItem('pos_target_view');
    if (target) {
      localStorage.removeItem('pos_target_view');
      currentReqView = target;
    }
  } catch(e) {}

  // 2. Load cached master data immediately for ZERO-DELAY display (tables, dishes, active orders)
  loadCachedMasterData();
  loadKOTTickets();
  if (typeof renderTables === 'function') renderTables();
  if (typeof renderCategories === 'function') renderCategories();
  if (typeof renderMenu === 'function') renderMenu();
  if (typeof renderActiveOrders === 'function') renderActiveOrders();
  if (typeof renderKOT === 'function') renderKOT();
  if (typeof renderOrderHistory === 'function') renderOrderHistory();

  // INSTANT ZERO-DELAY VIEW SWITCH: Set requested tab immediately before any network calls
  if (typeof switchView === 'function' && document.getElementById('tab-pos')) {
    switchView(currentReqView);
  }

  if (typeof ZOHO !== 'undefined' && ZOHO.CREATOR) {
    const syncEl = document.getElementById('sync-status');
    if (syncEl) syncEl.textContent = 'Connecting to Zoho...';

    ZOHO.CREATOR.init()
      .then(async function() {
        isZohoReady = true;
        if (syncEl) syncEl.textContent = 'Zoho Live Connected';
        console.log('Zoho Creator SDK successfully initialized!');

        // Re-detect view ONLY IF no explicit ?view= query parameter was passed in URL
        const urlParams = new URLSearchParams(window.location.search);
        if (!urlParams.get('view')) {
          currentReqView = detectCurrentView();
        }

        await loadAllZohoData();

        const cgstEl = document.getElementById('cgst-rate');
        const sgstEl = document.getElementById('sgst-rate');
        if (cgstEl) cgstEl.textContent = taxSettings.cgst;
        if (sgstEl) sgstEl.textContent = taxSettings.sgst;

        if (typeof renderTables === 'function') renderTables();
        if (typeof renderCategories === 'function') renderCategories();
        if (typeof renderMenu === 'function') renderMenu();
        if (typeof renderKOT === 'function') renderKOT();
        if (typeof renderActiveOrders === 'function') renderActiveOrders();
        if (typeof renderOrderHistory === 'function') renderOrderHistory();
        if (typeof renderDashboard === 'function') renderDashboard();
        if (typeof renderActiveReport === 'function') renderActiveReport();

        if (typeof switchView === 'function' && document.getElementById('tab-pos')) {
          switchView(currentReqView);
        }
      })
      .catch(function(err) {
        console.warn('Zoho SDK init failed:', err);
        if (syncEl) syncEl.textContent = 'Connection Error';
        if (typeof switchView === 'function' && document.getElementById('tab-pos')) {
          switchView(currentReqView);
        }
      });
  } else {
    const syncEl = document.getElementById('sync-status');
    if (syncEl) syncEl.textContent = 'Standalone Mode';
    loadKOTTickets();
    if (typeof switchView === 'function' && document.getElementById('tab-pos')) {
      switchView(currentReqView);
    }
  }
});

// Load Data from Zoho
async function loadAllZohoData() {
  // 1. Settings (Priority 1: Dynamic Restaurant Profile, Phone, Address, GSTIN, Logo, Taxes)
  try {
    const settingsReports = [
      'Restaurant_Settings_Report',
      'Restaurant_Settings_Report1',
      'Restaurant_Settings1_Report',
      'Restaurant_Settings',
      'Restaurant_Settings1',
      'All_Restaurant_Settings',
      'All_Restaurant_Settings1',
      'Restaurant_Setting_Report',
      'Restaurant_Setting_Report1',
      'Restaurant_Setting',
      'restaurant_settings_report',
      'restaurant_settings'
    ];

    for (const rep of settingsReports) {
      try {
        const resp = await ZOHO.CREATOR.API.getAllRecords({ reportName: rep });
        if (resp && resp.data && Array.isArray(resp.data) && resp.data.length > 0) {
          // Always pick the latest record (newest submitted record)
          const s = resp.data[resp.data.length - 1];
          restaurantSettings._matchedReportName = rep;
          restaurantSettings.id = s.ID || s.id || '';
          restaurantSettings._availableFields = Object.keys(s);

          const rName = findFieldValue(s, ['Restaurant_Name1', 'restaurant_name1', 'Restaurant_Name', 'restaurant_name', 'single_line', 'single_line1', 'name', 'restaurant']);
          if (rName && String(rName).trim()) restaurantSettings.name = String(rName).trim();

          const rTag = findFieldValue(s, ['tagline', 'subtitle', 'tag_line', 'slogan', 'single_line1']);
          if (rTag && String(rTag).trim()) restaurantSettings.tagline = String(rTag).trim();

          const rPhone = findFieldValue(s, ['phone_number', 'phonenumber', 'phone', 'mobile', 'mobile_number', 'contact', 'contact_number', 'phone_no']);
          if (rPhone) {
            restaurantSettings.phone = (typeof rPhone === 'object') ? (rPhone.display_value || rPhone.phone_number || rPhone.value || '') : String(rPhone).trim();
          }

          const rAddr = findFieldValue(s, ['address', 'location', 'restaurant_address', 'full_address', 'address_line_1', 'city']);
          if (rAddr) {
            if (typeof rAddr === 'object') {
              const parts = [
                rAddr.address_line_1,
                rAddr.address_line_2,
                rAddr.district_city,
                rAddr.state_province,
                rAddr.postal_code,
                rAddr.country
              ].filter(Boolean);
              restaurantSettings.address = rAddr.display_value || parts.join(', ') || '';
            } else {
              restaurantSettings.address = String(rAddr).trim();
            }
          }

          const rGst = findFieldValue(s, ['gst_number', 'gstnumber', 'gstin', 'gst_no', 'gst', 'tax_number', 'single_line2']);
          if (rGst && String(rGst).trim()) restaurantSettings.gstin = String(rGst).trim();

          const rFssai = findFieldValue(s, ['fssai', 'fssai_number', 'fssai_no', 'license_number']);
          if (rFssai && String(rFssai).trim()) restaurantSettings.fssai = String(rFssai).trim();

          const rCgst = findFieldValue(s, ['cgst', 'cgst_rate', 'tax_cgst']);
          if (rCgst !== undefined && rCgst !== null && rCgst !== '') {
            restaurantSettings.cgst = parseFloat(rCgst) || 0;
            taxSettings.cgst = restaurantSettings.cgst;
          }
          const rSgst = findFieldValue(s, ['sgst', 'sgst_rate', 'tax_sgst']);
          if (rSgst !== undefined && rSgst !== null && rSgst !== '') {
            restaurantSettings.sgst = parseFloat(rSgst) || 0;
            taxSettings.sgst = restaurantSettings.sgst;
          }

          const rLogo = findFieldValue(s, ['logo', 'restaurant_logo', 'logo_image', 'image', 'photo', 'icon', 'file_upload']);
          if (rLogo) {
            if (typeof rLogo === 'string') restaurantSettings.logo = rLogo;
            else if (typeof rLogo === 'object' && rLogo.url) restaurantSettings.logo = rLogo.url;
          }

          const rFooter = findFieldValue(s, ['receipt_footer', 'footer_message', 'footer_note', 'thank_you_message', 'notes']);
          if (rFooter && String(rFooter).trim()) restaurantSettings.footerMessage = String(rFooter).trim();

          saveCachedRestaurantSettings();
          applyRestaurantBranding();
          break; // Stop after first successful settings report
        }
      } catch (err) {
        // Continue to next report candidate
      }
    }
  } catch (e) {
    console.warn('Error loading restaurant settings:', e);
  }

  // Auto-populate settings form if currently on settings page
  if (typeof populateFormFields === 'function') {
    populateFormFields();
    if (typeof updateLivePreview === 'function') updateLivePreview();
  }

  // 2. Food Menu
  try {
    const dishes = await fetchZohoReport(['All_Food_Menus', 'Food_Menu', 'Food_Menu_Report', 'All_Food_Menu', 'Food_Menus']);
    if (dishes && dishes.length > 0) {
      menuData = dishes.map(m => {
        let cat = 'Main Course';
        if (m.Category) {
          cat = typeof m.Category === 'object' ? (m.Category.Category_Name || m.Category.display_value || 'Main Course') : m.Category;
        }
        return {
          id: m.ID,
          name: m.Dish_Name || 'Dish',
          price: parseFloat(m.Price || 0),
          category: cat,
          isVeg: true
        };
      });

      const cats = new Set(['All']);
      menuData.forEach(m => cats.add(m.category));
      categoriesData = Array.from(cats);
    }
  } catch (e) {
    console.warn('Error loading Food Menu:', e);
  }

  // 3. Tables
  try {
    const tables = await fetchZohoReport(['All_Dining_Tables', 'Dining_Tables', 'Dining_Tables_Report', 'All_Tables']);
    if (tables && tables.length > 0) {
      tablesData = tables.map(t => ({
        id: t.ID,
        name: (t.Table_Number || t.display_value || t.Table_Name || `Table ${t.ID}`).toString().trim(),
        status: (t.Status && t.Status.toString().toLowerCase() === 'occupied') ? 'occupied' : 'available',
        capacity: t.Seating_Capacity || 4
      }));
    }
  } catch (e) {
    console.warn('Error loading Tables:', e);
  }

  // 4. Live Orders
  try {
    await loadLiveOrders();
  } catch (e) {
    console.warn('Error loading Orders:', e);
  }

  // 5. Load and sync KOT tickets
  try {
    loadKOTTickets();
  } catch (e) {}

  // 6. Synchronize table status
  try {
    syncTableOccupancy();
  } catch (e) {}

  // 7. Save master data to localStorage for instant cross-form loading
  saveCachedMasterData();
}

async function loadLiveOrders() {
  const liveOrders = await fetchZohoReport(['All_Orders', 'Orders', 'Orders_Report']);
  if (liveOrders && liveOrders.length > 0) {
    // Sort chronologically so earliest order is #1, then #2, #3, #4...
    const sorted = [...liveOrders].sort((a, b) => {
      return String(a.ID).localeCompare(String(b.ID), undefined, { numeric: true });
    });

    sorted.forEach((o, idx) => {
      const idStr = String(o.ID);
      if (!orderSeqMap[idStr]) {
        orderSeqMap[idStr] = idx + 1;
      }
    });
    saveOrderSeqMap();

    ordersData = liveOrders.map(o => {
      const rawSubform = o.order_items || o.Order_Items || o['Order_Items'] || o.order_item || o.Order_Item;
      let itemsList = [];

      if (Array.isArray(rawSubform) && rawSubform.length > 0) {
        itemsList = rawSubform.map(it => ({
          name: formatItemNameVal(it),
          qty: it.Quantity || it.Qty || 1,
          price: it.Price || it.Rate || 0
        }));
      }

      if (itemsList.length === 0) {
        try {
          const cached = localStorage.getItem('pos_order_items_' + o.ID) || 
                         localStorage.getItem('pos_order_items_' + (o.Order_Number || ''));
          if (cached) {
            itemsList = JSON.parse(cached);
          }
        } catch(e) {}
      }

      return {
        id: o.ID,
        orderNumber: formatOrderNumber(o.Order_Number, o.ID),
        time: o.Order_Time || 'Just now',
        table: formatTableVal(o.Dining_Tables, o.Order_Type).toString().trim(),
        type: o.Order_Type || 'Dine-In',
        customer: o.Customer_Name || 'Guest',
        items: itemsList,
        total: parseFloat(o.Grand_Total || 0),
        status: o.Order_Status || 'New Order',
        payment: o.Payment_Status || 'Unpaid'
      };
    });

    syncTableOccupancy();
  }
}

// Synchronize Table Occupancy with Active (Unpaid) Orders
function syncTableOccupancy() {
  if (!tablesData || tablesData.length === 0) return;

  const activeOccupiedTables = new Set();
  ordersData.forEach(o => {
    if (o.payment !== 'Paid' && o.status !== 'Completed') {
      const tblName = (o.table || '').toString().trim();
      if (tblName && tblName !== 'Takeaway' && tblName !== 'Delivery' && tblName !== 'None') {
        activeOccupiedTables.add(tblName);
      }
    }
  });

  tablesData.forEach(t => {
    const isOccupied = activeOccupiedTables.has(t.name);
    t.status = isOccupied ? 'occupied' : 'available';
  });

  renderTables();
}
