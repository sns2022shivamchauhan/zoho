/**
 * Module: Restaurant Profile & Settings Manager (settings.js)
 * Form management, live thermal receipt preview, and Zoho Creator synchronization.
 */

let initialSnapshot = '';

document.addEventListener('DOMContentLoaded', () => {
  loadSettingsIntoForm();
});

function loadSettingsIntoForm(forceReloadFromZoho) {
  if (forceReloadFromZoho && typeof loadAllZohoData === 'function') {
    const btn = document.getElementById('btn-save-top');
    if (btn) btn.innerHTML = '<span>⏳ Syncing...</span>';

    loadAllZohoData().then(() => {
      populateFormFields();
      updateLivePreview();
      updateDatabaseStatusUI();
      if (btn) btn.innerHTML = '<span>💾 Save &amp; Apply All Settings</span>';
      if (typeof showCustomAlert === 'function') {
        showCustomAlert('Latest settings reloaded from Zoho Creator successfully.<br><br><strong>Zoho Table:</strong> ' + (restaurantSettings._matchedReportName || 'Restaurant_Settings_Report'), 'Zoho Database Synced');
      }
    });
    return;
  }

  populateFormFields();
  updateLivePreview();
  updateDatabaseStatusUI();
}

function updateDatabaseStatusUI() {
  const pill = document.getElementById('zoho-db-pill');
  if (pill) {
    const repName = restaurantSettings._matchedReportName || 'Restaurant_Settings_Report';
    const recId = restaurantSettings.id ? ` (ID: ...${String(restaurantSettings.id).slice(-5)})` : ' (New Record)';
    pill.textContent = `Master > ${repName}${recId}`;
  }
}

function handleInputChange() {
  updateLivePreview();
  const warning = document.getElementById('unsaved-warning');
  if (warning) {
    warning.style.display = 'inline-block';
  }
}

function populateFormFields() {
  const s = restaurantSettings || {};
  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = (val !== undefined && val !== null) ? val : '';
  };

  setVal('set-name', s.name || '');
  setVal('set-tagline', s.tagline || '');
  setVal('set-phone', s.phone || '');
  setVal('set-address', s.address || '');
  setVal('set-gstin', s.gstin || '');
  setVal('set-fssai', s.fssai || '');
  setVal('set-cgst', s.cgst !== undefined ? s.cgst : 2.5);
  setVal('set-sgst', s.sgst !== undefined ? s.sgst : 2.5);
  setVal('set-logo', s.logo || '');
  setVal('set-footer', s.footerMessage || 'Thank you for dining with us! Please visit again.');

  const warning = document.getElementById('unsaved-warning');
  if (warning) warning.style.display = 'none';
}

function updateLivePreview() {
  const container = document.getElementById('live-receipt-preview');
  if (!container) return;

  const getVal = (id, fallback) => {
    const el = document.getElementById(id);
    return (el && el.value.trim()) ? el.value.trim() : (fallback || '');
  };

  const name = getVal('set-name', 'Your Restaurant Name');
  const tagline = getVal('set-tagline', 'Smart Restaurant Terminal');
  const phone = getVal('set-phone', '');
  const address = getVal('set-address', '');
  const gstin = getVal('set-gstin', '');
  const fssai = getVal('set-fssai', '');
  const logo = getVal('set-logo', '');
  const footer = getVal('set-footer', 'Thank you for dining with us! Please visit again.');
  const cgstRate = parseFloat(getVal('set-cgst', '2.5')) || 0;
  const sgstRate = parseFloat(getVal('set-sgst', '2.5')) || 0;

  const logoHtml = logo && (logo.startsWith('http') || logo.startsWith('data:') || logo.startsWith('/'))
    ? `<div style="text-align: center; margin-bottom: 6px;"><img src="${logo}" alt="Logo" style="max-height: 44px; max-width: 140px; object-fit: contain;"></div>`
    : (logo ? `<div style="text-align: center; font-size: 26px; margin-bottom: 4px;">${logo}</div>` : '');

  const addrHtml = address ? `<div style="font-size: 11px; text-align: center; color: #444; margin-bottom: 2px;">${address}</div>` : '';
  const phoneHtml = phone ? `<div style="font-size: 11px; text-align: center; color: #444; margin-bottom: 2px;">📞 Ph: ${phone}</div>` : '';
  const gstHtml = gstin ? `<div style="font-size: 11px; text-align: center; font-weight: 700; color: #111; margin-bottom: 2px;">GSTIN: ${gstin}</div>` : '';
  const fssaiHtml = fssai ? `<div style="font-size: 10px; text-align: center; color: #666; margin-bottom: 4px;">FSSAI Lic: ${fssai}</div>` : '';

  // Sample items for preview
  const subtotal = 420.00;
  const cgstAmt = (subtotal * cgstRate) / 100;
  const sgstAmt = (subtotal * sgstRate) / 100;
  const grandTotal = subtotal + cgstAmt + sgstAmt;

  container.innerHTML = `
    ${logoHtml}
    <div class="bill-title" style="font-size: 16px; font-weight: 800; text-align: center; margin-bottom: 2px; text-transform: uppercase;">${name}</div>
    <div class="bill-subtitle" style="font-size: 11px; text-align: center; color: #555; margin-bottom: 6px;">${tagline}</div>
    ${addrHtml}
    ${phoneHtml}
    ${gstHtml}
    ${fssaiHtml}
    <div style="border-bottom: 1px dashed #000; margin: 8px 0;"></div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span><strong>Order:</strong> #ORD-101</span>
      <span><strong>Table:</strong> Table 2</span>
    </div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span><strong>Date:</strong> Today, 01:30 PM</span>
      <span><strong>Type:</strong> Dine-In</span>
    </div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span><strong>Guest:</strong> Walk-In Guest</span>
      <span><strong>Status:</strong> Paid</span>
    </div>
    <div style="border-bottom: 1px dashed #000; margin: 8px 0;"></div>
    <div style="font-weight: 700; font-size: 11px; margin-bottom: 4px;">Items:</div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span>Paneer Butter Masala x 1</span>
      <span>₹280.00</span>
    </div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span>Butter Naan x 2</span>
      <span>₹90.00</span>
    </div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span>Sweet Lassi x 1</span>
      <span>₹50.00</span>
    </div>
    <div style="border-bottom: 1px dashed #000; margin: 8px 0;"></div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span>Subtotal:</span>
      <span>₹${subtotal.toFixed(2)}</span>
    </div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span>CGST (${cgstRate}%):</span>
      <span>₹${cgstAmt.toFixed(2)}</span>
    </div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2px;">
      <span>SGST (${sgstRate}%):</span>
      <span>₹${sgstAmt.toFixed(2)}</span>
    </div>
    <div style="border-bottom: 1px dashed #000; margin: 8px 0;"></div>
    <div class="bill-row" style="display: flex; justify-content: space-between; font-weight: 800; font-size: 13px; margin: 4px 0;">
      <span>Grand Total:</span>
      <span>₹${grandTotal.toFixed(2)}</span>
    </div>
    <div style="border-bottom: 1px dashed #000; margin: 8px 0;"></div>
    <div style="text-align: center; font-size: 11px; margin-top: 8px; color: #444; line-height: 1.4;">
      ${footer.replace(/\n/g, '<br>')}
    </div>
  `;
}

async function saveSettingsFromForm() {
  const btnTop = document.getElementById('btn-save-top');
  const btnBottom = document.getElementById('btn-save-bottom');
  if (btnTop) btnTop.innerHTML = '<span>⏳ Saving to Zoho...</span>';
  if (btnBottom) btnBottom.innerHTML = '<span>⏳ Saving to Zoho...</span>';

  const getVal = (id) => {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
  };

  restaurantSettings.name = getVal('set-name') || 'Restaurant POS';
  restaurantSettings.tagline = getVal('set-tagline') || 'Smart Restaurant Terminal';
  restaurantSettings.phone = getVal('set-phone');
  restaurantSettings.address = getVal('set-address');
  restaurantSettings.gstin = getVal('set-gstin');
  restaurantSettings.fssai = getVal('set-fssai');
  restaurantSettings.logo = getVal('set-logo');
  restaurantSettings.footerMessage = getVal('set-footer');
  restaurantSettings.cgst = parseFloat(getVal('set-cgst')) || 0;
  restaurantSettings.sgst = parseFloat(getVal('set-sgst')) || 0;

  taxSettings.cgst = restaurantSettings.cgst;
  taxSettings.sgst = restaurantSettings.sgst;

  // 1. Save in local memory & cache
  saveCachedRestaurantSettings();
  applyRestaurantBranding();

  // Hide unsaved warning
  const warning = document.getElementById('unsaved-warning');
  if (warning) warning.style.display = 'none';

  // 2. Broadcast across iframes and tabs
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'POS_SETTINGS_UPDATED', settings: restaurantSettings }, '*');
    }
  } catch (e) { }

  let zohoSaved = false;
  let zohoDetails = '';

  // Helper to detect Zoho Creator success responses in all versions
  function isZohoSuccess(resp) {
    if (!resp) return false;
    if (typeof resp === 'string') {
      try { resp = JSON.parse(resp); } catch (e) { }
    }
    if (resp.code === 3000 || resp.code === '3000' || resp.code === 3002) return true;
    if (resp.result === 'success' || resp.status === 'success') return true;
    if (resp.result && (resp.result.code === 3000 || resp.result.code === '3000' || resp.result === 'success')) return true;
    if (resp.data && (resp.data.code === 3000 || resp.data.code === '3000' || resp.data.ID || resp.data.id)) return true;
    return false;
  }

  // 3. Save to Zoho Creator Database Table
  if (typeof ZOHO !== 'undefined' && ZOHO.CREATOR) {
    if (!isZohoReady) {
      try {
        await ZOHO.CREATOR.init();
        isZohoReady = true;
      } catch (eInit) { }
    }

    // Known exact report names in Zoho Creator
    const repCandidates = [
      restaurantSettings._matchedReportName,
      'Restaurant_Settings_Report',
      'Restaurant_Settings_Report1',
      'Restaurant_Settings1_Report',
      'Restaurant_Settings',
      'Restaurant_Settings1',
      'All_Restaurant_Settings'
    ].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);

    let allRecords = [];
    let matchedRep = null;
    let lastError = '';

    for (const rep of repCandidates) {
      try {
        const checkResp = await ZOHO.CREATOR.API.getAllRecords({ reportName: rep });
        if (checkResp && checkResp.data && Array.isArray(checkResp.data) && checkResp.data.length > 0) {
          allRecords = checkResp.data;
          matchedRep = rep;
          restaurantSettings._matchedReportName = rep;
          break;
        }
      } catch (e) {
        lastError = String(e && e.message ? e.message : e);
      }
    }

    if (!matchedRep) {
      matchedRep = 'Restaurant_Settings_Report';
    }

    // Identify target record (always update the latest record)
    const latestRec = allRecords.length > 0 ? allRecords[allRecords.length - 1] : null;
    const targetId = latestRec ? (latestRec.ID || latestRec.id) : (restaurantSettings.id || '');
    if (targetId) restaurantSettings.id = targetId;

    // Helper to safely format Phone field if Zoho expects an object
    let phoneVal = restaurantSettings.phone || '';
    if (latestRec && typeof latestRec.Phone_Number === 'object') {
      const cleanPhone = (restaurantSettings.phone || '').replace(/[^0-9]/g, '');
      phoneVal = {
        country_code: (latestRec.Phone_Number && latestRec.Phone_Number.country_code) || '+91',
        phone_number: cleanPhone.length >= 10 ? cleanPhone.slice(-10) : cleanPhone
      };
    }

    // Helper to safely format Address field if Zoho expects composite object
    let addrVal = restaurantSettings.address || '';
    if (latestRec && typeof latestRec.Address === 'object') {
      addrVal = {
        ...(latestRec.Address || {}),
        address_line_1: restaurantSettings.address || ''
      };
    }

    // Comprehensive payload matching user's exact Zoho Form fields
    const fullPayload = {
      Restaurant_Name1: restaurantSettings.name,
      CGST: restaurantSettings.cgst,
      SGST: restaurantSettings.sgst,
      GST_Number: restaurantSettings.gstin || '',
      Phone_Number: phoneVal,
      Address: addrVal
    };

    console.log('=== Zoho Target Report ===', matchedRep, 'Target ID:', targetId);
    console.log('=== Zoho Full Payload ===', fullPayload);

    // Update existing record
    if (targetId) {
      // Step 1: Try full payload
      try {
        const resp = await ZOHO.CREATOR.API.updateRecord({
          reportName: matchedRep,
          id: targetId,
          data: { data: fullPayload }
        });
        console.log('updateRecord Full Payload response:', resp);
        if (isZohoSuccess(resp)) {
          zohoSaved = true;
          zohoDetails = `Updated in <strong>${matchedRep}</strong> (Record ID: ${targetId})`;
        } else {
          lastError = JSON.stringify(resp);
        }
      } catch (e) {
        lastError = String(e && e.message ? e.message : e);
        console.warn('Full update exception:', e);
      }

      // Step 2: If composite fields failed, try Name + Tax + GST
      if (!zohoSaved) {
        const standardPayload = {
          Restaurant_Name1: restaurantSettings.name,
          CGST: restaurantSettings.cgst,
          SGST: restaurantSettings.sgst,
          GST_Number: restaurantSettings.gstin || ''
        };
        try {
          console.log('Retrying with standardPayload:', standardPayload);
          const resp2 = await ZOHO.CREATOR.API.updateRecord({
            reportName: matchedRep,
            id: targetId,
            data: { data: standardPayload }
          });
          console.log('Standard update response:', resp2);
          if (isZohoSuccess(resp2)) {
            zohoSaved = true;
            zohoDetails = `Updated Restaurant Name & Taxes in <strong>${matchedRep}</strong>`;

            // Try updating Phone & Address individually so composite errors don't revert name
            if (restaurantSettings.phone) {
              try {
                await ZOHO.CREATOR.API.updateRecord({
                  reportName: matchedRep,
                  id: targetId,
                  data: { data: { Phone_Number: restaurantSettings.phone } }
                });
              } catch (ep) { }
            }
            if (restaurantSettings.address) {
              try {
                await ZOHO.CREATOR.API.updateRecord({
                  reportName: matchedRep,
                  id: targetId,
                  data: { data: { Address: restaurantSettings.address } }
                });
              } catch (ea) { }
            }
          } else {
            lastError = JSON.stringify(resp2);
          }
        } catch (e2) {
          lastError = String(e2 && e2.message ? e2.message : e2);
        }
      }

      // Step 3: If that also failed, try Name-only variants
      if (!zohoSaved) {
        try {
          const respName1 = await ZOHO.CREATOR.API.updateRecord({
            reportName: matchedRep,
            id: targetId,
            data: { data: { Restaurant_Name1: restaurantSettings.name } }
          });
          if (isZohoSuccess(respName1)) {
            zohoSaved = true;
            zohoDetails = `Restaurant Name saved as <strong>${restaurantSettings.name}</strong>`;
          }
        } catch (e3) {
          try {
            const respName = await ZOHO.CREATOR.API.updateRecord({
              reportName: matchedRep,
              id: targetId,
              data: { data: { Restaurant_Name: restaurantSettings.name } }
            });
            if (isZohoSuccess(respName)) {
              zohoSaved = true;
              zohoDetails = `Restaurant Name saved as <strong>${restaurantSettings.name}</strong>`;
            }
          } catch (e4) {
            lastError = String(e4 && e4.message ? e4.message : e4);
          }
        }
      }

      // Step 4: If there are multiple records in this report, sync ALL of them so no page ever sees old data
      if (zohoSaved && allRecords.length > 1) {
        for (const rec of allRecords) {
          if (rec.ID && String(rec.ID) !== String(targetId)) {
            try {
              await ZOHO.CREATOR.API.updateRecord({
                reportName: matchedRep,
                id: rec.ID,
                data: {
                  data: {
                    Restaurant_Name1: restaurantSettings.name,
                    CGST: restaurantSettings.cgst,
                    SGST: restaurantSettings.sgst,
                    GST_Number: restaurantSettings.gstin || ''
                  }
                }
              });
            } catch (syncErr) {
              // Ignore background sync errors
            }
          }
        }
      }
    } else {
      // No existing record found - Add new record to Zoho Form
      const formCandidates = ['Restaurant_Settings', 'Restaurant_Settings1', 'Restaurant_Setting'];
      for (const form of formCandidates) {
        try {
          console.log(`Adding new record to form ${form}`);
          const resp = await ZOHO.CREATOR.API.addRecord({
            formName: form,
            data: { data: fullPayload }
          });
          if (isZohoSuccess(resp)) {
            zohoSaved = true;
            if (resp.data && (resp.data.ID || resp.data.id)) {
              restaurantSettings.id = resp.data.ID || resp.data.id;
            }
            zohoDetails = `New record created in <strong>${form}</strong>`;
            break;
          }
        } catch (eAdd) {
          lastError = String(eAdd && eAdd.message ? eAdd.message : eAdd);
        }
      }
    }
  }

  // Restore button text
  if (btnTop) btnTop.innerHTML = '<span>💾 Save &amp; Apply All Settings</span>';
  if (btnBottom) btnBottom.innerHTML = '<span>💾 Save &amp; Apply All Settings</span>';

  updateDatabaseStatusUI();
  updateLivePreview();

  // Show clean confirmation popup
  let msg = '';
  if (zohoSaved) {
    msg = `
      <div style="text-align: left; line-height: 1.8;">
        <div style="font-size: 15px; font-weight: 700; color: #166534; margin-bottom: 14px; text-align: center;">
          ✅ Successfully Saved to Zoho Creator Database!
        </div>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px; font-size: 13px;">
          • Restaurant Name: <strong>${restaurantSettings.name}</strong><br>
          • Phone: <strong>${restaurantSettings.phone || 'N/A'}</strong><br>
          • Address: <strong>${restaurantSettings.address || 'N/A'}</strong><br>
          • GSTIN: <strong>${restaurantSettings.gstin || 'N/A'}</strong>
        </div>
      </div>
    `;
  } else {
    msg = `
      <div style="text-align: left; line-height: 1.8;">
        <div style="font-size: 15px; font-weight: 700; color: #b45309; margin-bottom: 14px; text-align: center;">
          ⚠️ Saved Locally in POS
        </div>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 16px; font-size: 13px;">
          • Restaurant Name: <strong>${restaurantSettings.name}</strong><br>
          • Phone: <strong>${restaurantSettings.phone || 'N/A'}</strong><br>
          • Address: <strong>${restaurantSettings.address || 'N/A'}</strong><br>
          • GSTIN: <strong>${restaurantSettings.gstin || 'N/A'}</strong>
        </div>
      </div>
    `;
  }

  if (typeof showCustomAlert === 'function') {
    showCustomAlert(msg, 'Settings Saved & Synced');
  } else {
    alert('Settings saved successfully!');
  }
}
