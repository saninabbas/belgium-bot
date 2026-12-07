// popup.js - Controller for Belgium VFS Extension Popup (MV3)

document.addEventListener('DOMContentLoaded', async () => {
  const API_BASE = 'http://127.0.0.1:8765';
  const lockScreen = document.getElementById('popupLockScreen');
  const mainBody = document.getElementById('popupMainBody');
  const lockCodeInp = document.getElementById('popupLockCode');
  const lockErr = document.getElementById('popupLockErr');
  const btnUnlock = document.getElementById('btnPopupUnlock');

  async function verifyPopupSession() {
    // Belgium VisaOnWeb extension runs directly in Chrome storage mode
    return true;
  }

  let unlocked = await verifyPopupSession();
  if (!unlocked) {
    if (lockScreen) lockScreen.style.display = 'block';
    if (mainBody) mainBody.style.display = 'none';
    await new Promise((resolveDone) => {
      btnUnlock?.addEventListener('click', async () => {
        const code = (lockCodeInp?.value || '').trim();
        if (!code) return;
        if (lockErr) lockErr.style.display = 'none';
        btnUnlock.disabled = true;
        try {
          const res = await fetch(`${API_BASE}/api/auth/extension-login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.detail || 'Invalid code');
          await new Promise((r) => chrome.storage.local.set({ extAuthToken: data.token, extAuthExpiresAt: data.expires_at }, r));
          if (lockScreen) lockScreen.style.display = 'none';
          if (mainBody) mainBody.style.display = 'block';
          resolveDone();
        } catch (e) {
          if (lockErr) {
            lockErr.textContent = e.message || 'Unlock failed';
            lockErr.style.display = 'block';
          }
        } finally {
          btnUnlock.disabled = false;
        }
      });
    });
  }
  const btnOpenDashboard = document.getElementById('btnOpenDashboard');
  const btnSyncClients = document.getElementById('btnSyncClients');
  const btnTogglePass = document.getElementById('btnTogglePass');
  const clientDropdown = document.getElementById('clientDropdown');
  const clientName = document.getElementById('clientName');
  const clientSurname = document.getElementById('clientSurname');
  const clientPassport = document.getElementById('clientPassport');
  const clientDob = document.getElementById('clientDob');
  const clientExpiry = document.getElementById('clientExpiry');
  const clientGender = document.getElementById('clientGender');
  const clientEmail = document.getElementById('clientEmail');
  const clientPhone = document.getElementById('clientPhone');
  const clientPlaceOfBirth = document.getElementById('clientPlaceOfBirth');
  const clientCountryOfBirth = document.getElementById('clientCountryOfBirth');
  const clientNationality = document.getElementById('clientNationality');
  const clientCivilStatus = document.getElementById('clientCivilStatus');
  const clientNationalId = document.getElementById('clientNationalId');
  const clientPassportIssue = document.getElementById('clientPassportIssue');
  const clientStreet = document.getElementById('clientStreet');
  const clientHouseNo = document.getElementById('clientHouseNo');
  const clientPostalCode = document.getElementById('clientPostalCode');
  const clientCity = document.getElementById('clientCity');
  const clientOccupation = document.getElementById('clientOccupation');
  const clientPurpose = document.getElementById('clientPurpose');
  const clientVisaType = document.getElementById('clientVisaType');
  const clientEntries = document.getElementById('clientEntries');
  const clientArrivalDate = document.getElementById('clientArrivalDate');
  const clientDepartureDate = document.getElementById('clientDepartureDate');

  const portalUser = document.getElementById('portalUser');
  const portalPass = document.getElementById('portalPass');

  const btnAutoLogin = document.getElementById('btnAutoLogin');
  const btnAutoBooking = document.getElementById('btnAutoBooking');
  const btnOpenPortal = document.getElementById('btnOpenPortal');
  const statusBox = document.getElementById('statusBox');
  const proxyPill = document.getElementById('proxyPill');
  const proxyLiveSummary = document.getElementById('proxyLiveSummary');
  const btnProxyToggle = document.getElementById('btnProxyToggle');
  const btnProxyTest = document.getElementById('btnProxyTest');
  const btnProxyRotate = document.getElementById('btnProxyRotate');

  const DEFAULT_BELGIUM_CLIENTS = [
    {
      id: 'BEL-USER-1',
      name: 'AHMED',
      surname: 'RAZA',
      passport: 'AB1234567',
      dob: '15/05/1992',
      expiry: '20/08/2030',
      gender: 'Male',
      nationality: 'Pakistan',
      visa_category: 'Short Stay (Schengen C)',
      email: 'ahmed.raza.example@gmail.com',
      phone: '+923001234567',
      place_of_birth: 'Lahore',
      country_of_birth: 'Pakistan',
      civil_status: 'Married',
      national_id: '35202-1234567-1',
      passport_issue_date: '21/08/2020',
      street: 'Main Boulevard Gulberg III',
      house_no: '42-B',
      postal_code: '54660',
      city: 'Lahore',
      occupation: 'Employee',
      purpose: 'Leisure',
      visa_type: 'C: Short Stay',
      entries: 'One',
      arrival_date: '10/01/2027',
      departure_date: '25/01/2027'
    },
    {
      id: 'BEL-USER-2',
      name: 'SANA',
      surname: 'TARIQ',
      passport: 'CD7654321',
      dob: '22/11/1995',
      expiry: '14/03/2031',
      gender: 'Female',
      nationality: 'Pakistan',
      visa_category: 'Short Stay (Schengen C)',
      email: 'sana.tariq.example@gmail.com',
      phone: '+923217654321',
      place_of_birth: 'Islamabad',
      country_of_birth: 'Pakistan',
      civil_status: 'Single',
      national_id: '61101-7654321-2',
      passport_issue_date: '15/03/2021',
      street: 'Street 14 Sector F-7/2',
      house_no: '18',
      postal_code: '44000',
      city: 'Islamabad',
      occupation: 'Businessperson',
      purpose: 'Business travel',
      visa_type: 'C: Short Stay',
      entries: 'Multiple',
      arrival_date: '05/02/2027',
      departure_date: '20/02/2027'
    }
  ];

  let clientsCache = [];
  let activeClientId = '';
  let activeNationality = 'Pakistan';
  let activeVisaCategory = 'C: Short Stay — Leisure';
  let currentProxyEnabled = false;

  function sendRuntimeMsg(msg) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(msg, (resp) => {
        if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
        else resolve(resp || { ok: false });
      });
    });
  }

  function renderProxyBar(proxy, overrideIpInfo = null) {
    if (!proxyPill || !proxyLiveSummary || !btnProxyToggle) return;
    if (!proxy) {
      proxyPill.textContent = 'UNCONFIGURED';
      proxyPill.className = 'proxy-pill';
      proxyLiveSummary.textContent = 'Open Dashboard -> Sessions to set proxy.';
      return;
    }

    currentProxyEnabled = Boolean(proxy.enabled);
    const ipInfo = overrideIpInfo || proxy.lastIpInfo;
    const hasCreds = Boolean(proxy.username && proxy.hasPassword);

    if (proxy.lastError) {
      proxyPill.textContent = currentProxyEnabled ? 'ON (WARN)' : 'ERROR';
      proxyPill.className = 'proxy-pill err';
    } else if (currentProxyEnabled) {
      proxyPill.textContent = ipInfo && ipInfo.country ? `ON • ${ipInfo.country}` : 'ON • ACTIVE';
      proxyPill.className = 'proxy-pill on';
    } else {
      proxyPill.textContent = hasCreds ? 'OFF (READY)' : 'OFF';
      proxyPill.className = 'proxy-pill';
    }

    btnProxyToggle.textContent = currentProxyEnabled ? 'Turn OFF' : 'Turn ON';
    btnProxyToggle.className = currentProxyEnabled ? 'btn btn-outline' : 'btn btn-success';

    if (proxy.lastError) {
      proxyLiveSummary.textContent = proxy.lastError;
    } else if (currentProxyEnabled && ipInfo && ipInfo.ip) {
      const loc = [ipInfo.city, ipInfo.country].filter(Boolean).join(', ');
      proxyLiveSummary.textContent = `IP: ${ipInfo.ip} (${loc || 'Active'}) • ${proxy.host}:${proxy.port}`;
    } else if (hasCreds) {
      proxyLiveSummary.textContent = `${proxy.host}:${proxy.port} (${proxy.city || 'pk'})${currentProxyEnabled ? ' — Click Test IP' : ' — Ready (Click Turn ON)'}`;
    } else {
      proxyLiveSummary.textContent = 'No credentials yet — open Dashboard -> Sessions.';
    }
  }

  async function refreshPopupProxy() {
    const resp = await sendRuntimeMsg({ action: 'PROXY_GET_STATE' });
    if (resp && resp.ok) renderProxyBar(resp.proxy);
    else renderProxyBar(null);
  }

  function setStatus(msg, type = 'neutral') {
    statusBox.textContent = msg;
    if (type === 'ok' || type === true) statusBox.className = 'status-box ok';
    else if (type === 'err') statusBox.className = 'status-box err';
    else statusBox.className = 'status-box';
  }

  function toFormDate(dateStr) {
    if (!dateStr) return '';
    const trimmed = String(dateStr).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
    const parts = trimmed.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : trimmed;
  }

  function normalizeClientRecord(raw) {
    const full = (raw.full_name || `${raw.first_name || raw.name || ''} ${raw.last_name || raw.surname || ''}`).trim();
    const parts = full.split(/\s+/).filter(Boolean);
    const first = (raw.first_name || raw.name || parts[0] || '').toUpperCase();
    const last = (raw.last_name || raw.surname || (parts.length > 1 ? parts.slice(1).join(' ') : '')).toUpperCase();
    return {
      id: raw.id || '',
      name: first,
      surname: last,
      passport: raw.passport_number || raw.passport || '',
      dob: toFormDate(raw.dob || ''),
      expiry: toFormDate(raw.passport_expiry_date || raw.expiry || ''),
      gender: raw.gender || 'Male',
      nationality: raw.nationality || 'Pakistan',
      visa_category: raw.visa_category || 'Short Stay (Schengen C)',
      email: raw.email || '',
      phone: raw.phone || '',
      place_of_birth: raw.place_of_birth || '',
      country_of_birth: raw.country_of_birth || 'Pakistan',
      civil_status: raw.civil_status || 'Single',
      national_id: raw.national_id || '',
      passport_issue_date: toFormDate(raw.passport_issue_date || ''),
      street: raw.street || '',
      house_no: raw.house_no || '',
      postal_code: raw.postal_code || '',
      city: raw.city || '',
      occupation: raw.occupation || '',
      purpose: raw.purpose || 'Leisure',
      visa_type: raw.visa_type || 'C: Short Stay',
      entries: raw.entries || 'One',
      arrival_date: toFormDate(raw.arrival_date || ''),
      departure_date: toFormDate(raw.departure_date || ''),
      portal_username: raw.portal_username || raw.u || '',
      portal_password: raw.portal_password || raw.p || ''
    };
  }

  function applyClientToInputs(c) {
    if (!c) return;
    activeClientId = c.id || '';
    activeNationality = c.nationality || 'Pakistan';
    activeVisaCategory = c.visa_category || activeVisaCategory;
    clientName.value = c.name || '';
    clientSurname.value = c.surname || '';
    clientPassport.value = c.passport || '';
    clientDob.value = c.dob || '';
    clientExpiry.value = c.expiry || '';
    clientGender.value = c.gender === 'Female' ? 'Female' : 'Male';
    clientEmail.value = c.email || '';
    clientPhone.value = c.phone || '';
    if (clientPlaceOfBirth) clientPlaceOfBirth.value = c.place_of_birth || '';
    if (clientCountryOfBirth) clientCountryOfBirth.value = c.country_of_birth || 'Pakistan';
    if (clientNationality) clientNationality.value = c.nationality || 'Pakistan';
    if (clientCivilStatus && c.civil_status) clientCivilStatus.value = c.civil_status;
    if (clientNationalId) clientNationalId.value = c.national_id || '';
    if (clientPassportIssue) clientPassportIssue.value = c.passport_issue_date || '';
    if (clientStreet) clientStreet.value = c.street || '';
    if (clientHouseNo) clientHouseNo.value = c.house_no || '';
    if (clientPostalCode) clientPostalCode.value = c.postal_code || '';
    if (clientCity) clientCity.value = c.city || '';
    if (clientOccupation) clientOccupation.value = c.occupation || '';
    if (clientPurpose && c.purpose) clientPurpose.value = c.purpose;
    if (clientVisaType && c.visa_type) clientVisaType.value = c.visa_type;
    if (clientEntries && c.entries) clientEntries.value = c.entries;
    if (clientArrivalDate) clientArrivalDate.value = c.arrival_date || '';
    if (clientDepartureDate) clientDepartureDate.value = c.departure_date || '';
    if (c.portal_username !== undefined && c.portal_username !== '') portalUser.value = c.portal_username;
    if (c.portal_password !== undefined && c.portal_password !== '') portalPass.value = c.portal_password;
  }

  function renderClientDropdown(selectedId = '') {
    clientDropdown.innerHTML = '';
    if (!clientsCache.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '-- Manual entry (backend offline) --';
      clientDropdown.appendChild(opt);
      return;
    }

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = `-- Choose from ${clientsCache.length} client(s) --`;
    clientDropdown.appendChild(placeholder);

    clientsCache.forEach((raw, idx) => {
      const norm = normalizeClientRecord(raw);
      const opt = document.createElement('option');
      opt.value = String(idx);
      const labelName = `${norm.name} ${norm.surname}`.trim() || norm.id || 'Client';
      opt.textContent = `${labelName} (${norm.passport || 'No Passport'})`;
      if (selectedId && norm.id === selectedId) {
        opt.selected = true;
      }
      clientDropdown.appendChild(opt);
    });
  }

  function persistData() {
    const activeClient = {
      id: activeClientId,
      name: clientName.value.trim(),
      surname: clientSurname.value.trim(),
      passport: clientPassport.value.trim(),
      dob: clientDob.value.trim(),
      expiry: clientExpiry.value.trim(),
      gender: clientGender.value,
      nationality: (clientNationality?.value || activeNationality || 'Pakistan').trim(),
      visa_category: activeVisaCategory || 'Short Stay (Schengen C)',
      email: clientEmail.value.trim(),
      phone: clientPhone.value.trim(),
      place_of_birth: (clientPlaceOfBirth?.value || '').trim(),
      country_of_birth: (clientCountryOfBirth?.value || 'Pakistan').trim(),
      civil_status: clientCivilStatus?.value || 'Single',
      national_id: (clientNationalId?.value || '').trim(),
      passport_issue_date: (clientPassportIssue?.value || '').trim(),
      street: (clientStreet?.value || '').trim(),
      house_no: (clientHouseNo?.value || '').trim(),
      postal_code: (clientPostalCode?.value || '').trim(),
      city: (clientCity?.value || '').trim(),
      occupation: (clientOccupation?.value || '').trim(),
      purpose: clientPurpose?.value || 'Leisure',
      visa_type: clientVisaType?.value || 'C: Short Stay',
      entries: clientEntries?.value || 'One',
      arrival_date: (clientArrivalDate?.value || '').trim(),
      departure_date: (clientDepartureDate?.value || '').trim(),
      location: 'Islamabad'
    };

    const portalCredentials = {
      u: portalUser.value.trim(),
      p: portalPass.value.trim()
    };

    chrome.storage.local.set({ activeClient, portalCredentials });
  }

  async function syncClientsFromBackend(showToast = false) {
    try {
      const data = await chrome.storage.local.get(['clientList']);
      const list = Array.isArray(data.clientList) ? data.clientList : [];
      const hasLegacyGvc = list.some((c) =>
        String(c.visa_category || '').includes('Seasonal') ||
        String(c.id || '').startsWith('GVC')
      );
      clientsCache = (list.length === 0 || hasLegacyGvc) ? DEFAULT_BELGIUM_CLIENTS : list;
      if (list.length === 0 || hasLegacyGvc) {
        await chrome.storage.local.set({ clientList: clientsCache, activeClient: clientsCache[0] });
      }
      renderClientDropdown(activeClientId);
      if (showToast) setStatus(`Loaded ${clientsCache.length} Belgium client(s).`, 'ok');
    } catch (e) {
      if (showToast) setStatus('Unable to read local clients.', 'err');
    }
  }

  btnOpenDashboard.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
  });

  if (btnProxyToggle) {
    btnProxyToggle.addEventListener('click', async () => {
      btnProxyToggle.disabled = true;
      setStatus(currentProxyEnabled ? 'Disabling proxy...' : 'Enabling Pakistan proxy...');
      const resp = await sendRuntimeMsg({ action: 'PROXY_TOGGLE', enabled: !currentProxyEnabled });
      btnProxyToggle.disabled = false;
      if (!resp || !resp.ok) {
        setStatus((resp && resp.error) || 'Open Dashboard -> Sessions to save proxy credentials.', 'err');
        return;
      }
      renderProxyBar(resp.proxy);
      if (resp.proxy.enabled) {
        setStatus('Proxy ON — testing live IP...', 'ok');
        const ipRes = await sendRuntimeMsg({ action: 'PROXY_TEST_IP' });
        if (ipRes && ipRes.ok) {
          renderProxyBar(ipRes.proxy, ipRes.ipInfo);
          setStatus(`Live IP: ${ipRes.ipInfo.ip} (${ipRes.ipInfo.city}, ${ipRes.ipInfo.country})`, 'ok');
        } else {
          renderProxyBar(ipRes && ipRes.proxy ? ipRes.proxy : resp.proxy);
          setStatus((ipRes && ipRes.error) || 'Proxy ON (IP check failed)', 'err');
        }
      } else {
        setStatus('Chrome Proxy turned OFF (Direct connection).');
      }
    });
  }

  if (btnProxyTest) {
    btnProxyTest.addEventListener('click', async () => {
      btnProxyTest.disabled = true;
      setStatus('Testing live Chrome IP...');
      const resp = await sendRuntimeMsg({ action: 'PROXY_TEST_IP' });
      btnProxyTest.disabled = false;
      if (resp && resp.ok) {
        renderProxyBar(resp.proxy, resp.ipInfo);
        setStatus(`Live IP: ${resp.ipInfo.ip} (${resp.ipInfo.city}, ${resp.ipInfo.country}) • ${resp.ipInfo.latencyMs}ms`, 'ok');
      } else {
        renderProxyBar(resp && resp.proxy);
        setStatus((resp && resp.error) || 'IP test failed.', 'err');
      }
    });
  }

  if (btnProxyRotate) {
    btnProxyRotate.addEventListener('click', async () => {
      btnProxyRotate.disabled = true;
      setStatus('Rotating Islamabad sticky IP...');
      const resp = await sendRuntimeMsg({ action: 'PROXY_ROTATE_SESSION' });
      btnProxyRotate.disabled = false;
      if (resp && resp.ok) {
        const ipInfo = resp.ipResult && resp.ipResult.ok ? resp.ipResult.ipInfo : null;
        renderProxyBar(resp.proxy, ipInfo);
        if (ipInfo) {
          setStatus(`New IP: ${ipInfo.ip} (${ipInfo.city}, ${ipInfo.country})`, 'ok');
        } else {
          setStatus(`Session rotated to ${resp.proxy.sessionId}.`, 'ok');
        }
      } else {
        setStatus((resp && resp.error) || 'Rotate failed.', 'err');
      }
    });
  }

  refreshPopupProxy();

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && (changes.chromeProxyConfig || changes.lastProxyError || changes.lastProxyIpInfo)) {
        refreshPopupProxy();
      }
    });
  }

  btnTogglePass.addEventListener('click', () => {
    if (portalPass.type === 'password') {
      portalPass.type = 'text';
      btnTogglePass.textContent = 'Hide';
    } else {
      portalPass.type = 'password';
      btnTogglePass.textContent = 'Show';
    }
  });

  btnSyncClients.addEventListener('click', () => syncClientsFromBackend(true));

  clientDropdown.addEventListener('change', () => {
    const idxStr = clientDropdown.value;
    if (idxStr === '') return;
    const raw = clientsCache[Number(idxStr)];
    if (!raw) return;
    const norm = normalizeClientRecord(raw);
    applyClientToInputs(norm);
    persistData();
    setStatus(`Selected: ${norm.name} ${norm.surname}`.trim(), 'ok');
  });

  // Load initial storage state
  try {
    const data = await chrome.storage.local.get(['activeClient', 'portalCredentials', 'clientList']);
    const list = Array.isArray(data.clientList) ? data.clientList : [];
    const hasLegacyGvc = list.some((c) =>
      String(c.visa_category || '').includes('Seasonal') ||
      String(c.id || '').startsWith('GVC')
    );
    if (list.length === 0 || hasLegacyGvc) {
      clientsCache = DEFAULT_BELGIUM_CLIENTS;
      await chrome.storage.local.set({
        clientList: clientsCache,
        activeClient: DEFAULT_BELGIUM_CLIENTS[0]
      });
      applyClientToInputs(normalizeClientRecord(DEFAULT_BELGIUM_CLIENTS[0]));
    } else {
      clientsCache = list;
      if (data.activeClient) {
        applyClientToInputs(normalizeClientRecord(data.activeClient));
      }
    }
    if (data.portalCredentials) {
      if (data.portalCredentials.u) portalUser.value = data.portalCredentials.u;
      if (data.portalCredentials.p) portalPass.value = data.portalCredentials.p;
    }
    renderClientDropdown(activeClientId);
  } catch (e) {}

  // Try silent background refresh from local backend
  syncClientsFromBackend(false);

  [
    clientName, clientSurname, clientPassport, clientDob, clientExpiry, clientGender,
    clientEmail, clientPhone, clientPlaceOfBirth, clientCountryOfBirth, clientNationality,
    clientCivilStatus, clientNationalId, clientPassportIssue, clientStreet, clientHouseNo,
    clientPostalCode, clientCity, clientOccupation, clientPurpose, clientVisaType,
    clientEntries, clientArrivalDate, clientDepartureDate, portalUser, portalPass
  ].filter(Boolean).forEach((el) => {
    el.addEventListener('input', persistData);
    el.addEventListener('change', persistData);
  });

  btnOpenPortal.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://visaonweb.diplomatie.be/' });
    setStatus('Opening Belgium VisaOnWeb Portal...', 'ok');
  });

  async function waitForTabComplete(tabId, timeoutMs = 12000) {
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      }, timeoutMs);

      function listener(updatedId, info) {
        if (updatedId === tabId && info.status === 'complete' && !done) {
          done = true;
          clearTimeout(timer);
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      }
      chrome.tabs.onUpdated.addListener(listener);
    });
  }

  async function getOrOpenVfsTab() {
    const tabs = await chrome.tabs.query({});
    const portalTab = tabs.find((t) => t.url && t.url.includes('diplomatie.be'));
    if (portalTab) {
      await chrome.tabs.update(portalTab.id, { active: true });
      return portalTab;
    }
    const newTab = await chrome.tabs.create({ url: 'https://visaonweb.diplomatie.be/' });
    if (newTab && newTab.id) {
      await waitForTabComplete(newTab.id);
    }
    return newTab;
  }

  btnAutoLogin.addEventListener('click', async () => {
    const u = portalUser.value.trim();
    const p = portalPass.value.trim();
    if (!u || !p) {
      setStatus('Enter both portal username and password first.', 'err');
      return;
    }

    persistData();
    setStatus('Focusing VFS Belgium Portal...');

    const tab = await getOrOpenVfsTab();
    if (!tab || !tab.id) {
      setStatus('Unable to open VFS Belgium tab.', 'err');
      return;
    }

    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (usernameVal, passwordVal) => {
          function setNativeValue(element, value) {
            if (!element) return false;
            element.focus();
            const proto = Object.getPrototypeOf(element);
            const desc = Object.getOwnPropertyDescriptor(proto, 'value');
            if (desc && desc.set) desc.set.call(element, value);
            else element.value = value;
            if (element._valueTracker) element._valueTracker.setValue('');
            ['input', 'change', 'blur'].forEach((evtType) => {
              element.dispatchEvent(new Event(evtType, { bubbles: true, cancelable: true }));
            });
            return true;
          }

          const passEl = document.querySelector('input[type="password"]');
          if (!passEl) return { ok: false, msg: 'Login password field not found on active page.' };

          const userSelectors = ['#username', 'input[name="username"]', 'input[id*="user" i]', 'input[type="email"]', 'input[type="text"]'];
          let uInput = null;
          for (const s of userSelectors) {
            const cand = document.querySelector(s);
            if (cand && cand !== passEl) {
              uInput = cand;
              break;
            }
          }

          const uOk = setNativeValue(uInput, usernameVal);
          const pOk = setNativeValue(passEl, passwordVal);
          return { ok: uOk && pOk, msg: uOk && pOk ? 'Login fields filled.' : 'Username field missing.' };
        },
        args: [u, p]
      });

      const res = results && results[0] && results[0].result;
      if (res && res.ok) {
        setStatus('Email & Password filled. Complete verification & Sign in.', 'ok');
      } else {
        setStatus((res && res.msg) || 'Open VFS Belgium login page first.', 'err');
      }
    } catch (err) {
      setStatus('Error: ' + err.message, 'err');
    }
  });

  btnAutoBooking.addEventListener('click', async () => {
    persistData();
    setStatus('Focusing VFS Belgium Portal...');

    const tab = await getOrOpenVfsTab();
    if (!tab || !tab.id) {
      setStatus('Unable to open VFS Belgium tab.', 'err');
      return;
    }

    try {
      // Ask content.js directly first so unified header-matched logic runs
      const response = await new Promise((resolve) => {
        chrome.tabs.sendMessage(tab.id, { action: 'REFILL_ACTIVE_CLIENT' }, (resp) => {
          if (chrome.runtime.lastError) resolve(null);
          else resolve(resp);
        });
      });

      if (response && response.ok) {
        setStatus('Auto-fill triggered on VFS Belgium page!', 'ok');
        return;
      }

      // Fallback if content script wasn't attached yet: report to user
      setStatus('Open Belgium VisaOnWeb form page and click Auto-Fill again.', 'err');
    } catch (err) {
      setStatus('Error: ' + err.message, 'err');
    }
  });
});
