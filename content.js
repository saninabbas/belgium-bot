// content.js - Belgium VisaOnWeb (visaonweb.diplomatie.be) Auto-Fill Content Script (MV3)

(function () {
  'use strict';

  if (!window.location.hostname.includes('diplomatie.be')) return;
  if (window.top !== window) return;

  let lastUrl = window.location.origin + window.location.pathname;
  let loginFilledForUrl = '';
  let formFilledForClientKey = '';
  let navigatedToNewApp = false;
  let isRunning = false;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function setVal(el, val) {
    if (!el || val === undefined || val === null || val === '') return false;
    const strVal = String(val);
    if (el.value === strVal) return false;

    try {
      el.focus();
      const proto = el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : el.tagName === 'TEXTAREA'
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      const desc = Object.getOwnPropertyDescriptor(proto, 'value');
      if (desc && desc.set) {
        desc.set.call(el, strVal);
      } else {
        el.value = strVal;
      }

      if (el._valueTracker && typeof el._valueTracker.setValue === 'function') {
        el._valueTracker.setValue('');
      }

      if ((el.type || '').toLowerCase() !== 'password') {
        el.setAttribute('value', strVal);
      }

      ['input', 'change', 'blur'].forEach((evt) => {
        el.dispatchEvent(new Event(evt, { bubbles: true, cancelable: true }));
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  function showBanner(msg, color) {
    if (!document.body) return;
    let b = document.getElementById('belgium-vow-ext-banner');
    if (!b) {
      b = document.createElement('div');
      b.id = 'belgium-vow-ext-banner';
      Object.assign(b.style, {
        position: 'fixed',
        top: '12px',
        right: '12px',
        zIndex: '2147483647',
        padding: '10px 16px',
        borderRadius: '8px',
        fontSize: '13px',
        fontWeight: '700',
        color: '#ffffff',
        fontFamily: 'Segoe UI, -apple-system, sans-serif',
        boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
        transition: 'opacity 0.3s ease',
        maxWidth: '460px'
      });
      document.body.appendChild(b);
    }
    b.style.backgroundColor = color || '#059669';
    b.textContent = msg;
    b.style.opacity = '1';
    clearTimeout(b._timer);
    b._timer = setTimeout(() => {
      b.style.opacity = '0';
    }, 9000);
  }

  function toFormDate(dateStr, inputEl) {
    if (!dateStr) return '';
    const trimmed = String(dateStr).trim();
    const isHtmlDate = inputEl && (inputEl.type || '').toLowerCase() === 'date';

    if (isHtmlDate) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
      const slash = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      if (slash) return `${slash[3]}-${slash[2]}-${slash[1]}`;
      return trimmed;
    }

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)) return trimmed;
    const dash = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dash) return `${dash[3]}/${dash[2]}/${dash[1]}`;
    return trimmed;
  }

  function parseDateParts(dateStr) {
    if (!dateStr) return null;
    const s = String(dateStr).trim();
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return { day: Number(m[1]), month: Number(m[2]), year: Number(m[3]) };
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) return { day: Number(m[3]), month: Number(m[2]), year: Number(m[1]) };
    return null;
  }

  async function getClientData() {
    const empty = {
      id: '',
      surname: '',
      name: '',
      dob: '',
      passport: '',
      expiry: '',
      gender: 'Male',
      nationality: 'Pakistan',
      email: '',
      phone: '',
      place_of_birth: '',
      country_of_birth: 'Pakistan',
      civil_status: 'Single',
      national_id: '',
      passport_issue_date: '',
      street: '',
      house_no: '',
      postal_code: '',
      city: '',
      occupation: '',
      purpose: 'Leisure',
      visa_type: 'C: Short Stay',
      entries: 'One',
      arrival_date: '',
      departure_date: '',
      portal_user: '',
      portal_pass: '',
      extensionActive: true
    };

    try {
      if (typeof chrome === 'undefined' || !chrome.storage || !chrome.storage.local) {
        return empty;
      }
      const stored = await chrome.storage.local.get(['activeClient', 'portalCredentials', 'extensionActive']);
      empty.extensionActive = stored.extensionActive !== false;

      if (stored.activeClient) {
        const c = stored.activeClient;
        Object.keys(empty).forEach((k) => {
          if (c[k] !== undefined && c[k] !== null && c[k] !== '') empty[k] = c[k];
        });
      }
      if (stored.portalCredentials) {
        empty.portal_user = stored.portalCredentials.u || '';
        empty.portal_pass = stored.portalCredentials.p || '';
      }
    } catch (e) {}

    return empty;
  }

  function isVisible(el) {
    if (!el || !el.isConnected || el.disabled) return false;
    if (el.getClientRects().length === 0) return false;
    let cur = el;
    while (cur && cur !== document.documentElement) {
      if (cur.hasAttribute?.('hidden') || cur.getAttribute?.('aria-hidden') === 'true') return false;
      const st = window.getComputedStyle(cur);
      if (!st || st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) {
        return false;
      }
      if ((st.overflow === 'hidden' || st.overflowY === 'hidden') && cur.getBoundingClientRect().height <= 1) {
        return false;
      }
      cur = cur.parentElement;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isSecurityBlockPage() {
    const bodyTxt = (document.body ? document.body.textContent : '').toLowerCase();
    const titleTxt = (document.title || '').toLowerCase();
    if (titleTxt.includes('attention required') && bodyTxt.includes('cloudflare')) return true;
    if (/sorry,\s*you\s+have\s+been\s+blocked/.test(bodyTxt)) return true;
    return /access\s*denied/.test(bodyTxt) && /blocked\s+by\s+our\s+security/.test(bodyTxt);
  }

  function isVisaApplicationFormPage() {
    const txt = (document.body ? document.body.textContent : '').toLowerCase();
    return (txt.includes('basic information') && (txt.includes('internet number') || txt.includes('1. surname'))) ||
      (txt.includes('visa type') && (txt.includes('choose') || txt.includes('short stay') || txt.includes('long stay')));
  }

  function isLoginPage() {
    if (isVisaApplicationFormPage()) return false;
    const pw = Array.from(document.querySelectorAll('input[type="password"]')).find(isVisible);
    if (!pw) return false;
    const textInputs = Array.from(document.querySelectorAll('input[type="text"], input[type="email"]')).filter(isVisible);
    return textInputs.length <= 2;
  }

  async function fillLogin() {
    const urlKey = window.location.href;
    if (loginFilledForUrl === urlKey) return;
    if (!isLoginPage()) return;

    const passInput = Array.from(document.querySelectorAll('input[type="password"]')).find(isVisible);
    if (!passInput) return;

    const userCandidates = [
      'input[type="email"]',
      '#email',
      '#username',
      'input[name="email"]',
      'input[name="username"]',
      'input[name*="user" i]',
      'input[name*="email" i]',
      'input[placeholder*="email" i]',
      'input[placeholder*="e-mail" i]',
      'input[placeholder*="user" i]'
    ];
    let userInput = null;
    for (const sel of userCandidates) {
      const cand = Array.from(document.querySelectorAll(sel)).find((el) => el !== passInput && isVisible(el));
      if (cand) {
        userInput = cand;
        break;
      }
    }
    if (!userInput) {
      userInput = Array.from(document.querySelectorAll('input')).find((el) => {
        const t = (el.type || 'text').toLowerCase();
        return (t === 'text' || t === 'email') && el !== passInput && isVisible(el);
      });
    }
    if (!userInput) return;

    const client = await getClientData();
    if (!client.extensionActive || !client.portal_user || !client.portal_pass) return;

    const uChanged = setVal(userInput, client.portal_user);
    const pChanged = setVal(passInput, client.portal_pass);

    loginFilledForUrl = urlKey;
    if (uChanged || pChanged) {
      showBanner(`✔ VisaOnWeb login filled for ${client.portal_user}. Complete verification & Sign in.`, '#059669');
    }
  }

  async function autoNavigateToNewApplication() {
    if (navigatedToNewApp || isLoginPage() || isVisaApplicationFormPage()) return;

    // Only auto-navigate when user is actually logged in (Welcome / Home / Dashboard)
    const bodyTxt = (document.body ? document.body.textContent : '').toLowerCase();
    const isLoggedIn = bodyTxt.includes('welcome') || bodyTxt.includes('step 1') || Boolean(document.querySelector('a[href*="logout" i], [class*="user" i]'));
    if (!isLoggedIn) return;

    const findVisibleLink = (rx) =>
      Array.from(document.querySelectorAll('a, button, li, span')).find((el) => {
        if (!isVisible(el)) return false;
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
        return rx.test(t) && t.length < 60;
      });

    // 1. Direct "New application" link if already expanded
    const newAppLink = findVisibleLink(/^new application$/i);
    if (newAppLink) {
      navigatedToNewApp = true;
      showBanner('Opening New Application...', '#0284c7');
      newAppLink.click();
      return;
    }

    // 2. Direct link on Welcome page ("create a new electronic visa application form")
    const welcomeNewLink = findVisibleLink(/create a new electronic visa application/i);
    if (welcomeNewLink) {
      navigatedToNewApp = true;
      showBanner('Opening New Application...', '#0284c7');
      welcomeNewLink.click();
      return;
    }

    // 3. Collapsed or expanded sidebar "Applications" icon/item
    const sidebarItems = Array.from(document.querySelectorAll('a, button, li')).filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.left < 260 && rect.top > 40 && rect.top < 400 && rect.width > 0 && rect.height > 0;
    });

    const appsBtn =
      sidebarItems.find((el) => /applications/i.test((el.textContent || '') + ' ' + (el.getAttribute('title') || '') + ' ' + (el.getAttribute('aria-label') || ''))) ||
      sidebarItems[1]; // 2nd icon below Home in collapsed sidebar

    if (appsBtn) {
      navigatedToNewApp = true;
      appsBtn.click();
      await sleep(400);
      const subLink = findVisibleLink(/^new application$/i);
      if (subLink) {
        showBanner('Opening New Application...', '#0284c7');
        subLink.click();
      } else {
        // Allow retry if submenu took longer to render
        navigatedToNewApp = false;
      }
    }
  }

  // =========================================================================
  // VISAONWEB FORM HELPERS (Labels, Standard Selects, DOB 3-Selects, Radios, Searchable Dropdowns)
  // =========================================================================

  function getLabelTextForElement(el) {
    if (!el) return '';
    const parts = [
      el.getAttribute('placeholder') || '',
      el.getAttribute('aria-label') || '',
      el.getAttribute('name') || '',
      el.id || ''
    ];
    if (el.id) {
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl) parts.push(lbl.textContent || '');
      } catch (e) {}
    }
    const row = el.closest('.form-group, .row, tr, .field, div[class*="col-"]');
    if (row) {
      const lbls = Array.from(row.querySelectorAll('label, .control-label, .form-label'));
      lbls.forEach((l) => parts.push(l.textContent || ''));
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function findFormRowByLabel(labelRegex) {
    const candidates = Array.from(document.querySelectorAll('label, .control-label, .form-label, div, span')).filter((el) => {
      if (!isVisible(el)) return false;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      return t.length > 1 && t.length < 120 && labelRegex.test(t);
    });
    for (const lbl of candidates) {
      const container = lbl.closest('.form-group, .row, tr') || lbl.parentElement?.parentElement;
      if (container) return container;
    }
    return null;
  }

  function fillInputInRow(labelRegex, value, excludeRegex = null) {
    if (!value) return false;
    const inputs = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="password"]):not([type="submit"]):not([type="button"])')).filter(isVisible);
    for (const inp of inputs) {
      const meta = getLabelTextForElement(inp);
      if (labelRegex.test(meta) && (!excludeRegex || !excludeRegex.test(meta))) {
        if (setVal(inp, value)) return true;
      }
    }
    const row = findFormRowByLabel(labelRegex);
    if (row) {
      const inp = Array.from(row.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])')).find(isVisible);
      if (inp && setVal(inp, value)) return true;
    }
    return false;
  }

  function selectNativeOption(selectEl, patterns) {
    if (!selectEl) return false;
    const opts = Array.from(selectEl.options || []);
    for (const pat of patterns) {
      const hit = opts.find((o) => {
        const txt = (o.textContent || '').trim().toLowerCase();
        const val = (o.value || '').trim().toLowerCase();
        return pat.test(txt) || pat.test(val);
      });
      if (hit && selectEl.value !== hit.value) {
        selectEl.value = hit.value;
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
    }
    return false;
  }

  function selectStandardDropdownByLabel(labelRegex, valueText) {
    if (!valueText) return false;
    const low = String(valueText).trim().toLowerCase();
    const row = findFormRowByLabel(labelRegex);
    if (!row) return false;
    const sel = Array.from(row.querySelectorAll('select')).find(isVisible);
    if (!sel) return false;
    return selectNativeOption(sel, [new RegExp(`^${low}$`), new RegExp(low)]);
  }

  function fillDobTripleSelect(dobStr) {
    const parts = parseDateParts(dobStr);
    if (!parts) return false;
    const row = findFormRowByLabel(/4\.\s*date of birth|date of birth/i);
    if (!row) return false;
    const selects = Array.from(row.querySelectorAll('select')).filter(isVisible);
    if (selects.length < 3) return false;

    const monthNames = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    const mName = monthNames[parts.month - 1] || '';
    const dStr = String(parts.day);
    const dPad = dStr.padStart(2, '0');
    const mStr = String(parts.month);
    const mPad = mStr.padStart(2, '0');
    const yStr = String(parts.year);

    let changed = false;
    if (selectNativeOption(selects[0], [new RegExp(`^${dPad}$`), new RegExp(`^${dStr}$`)])) changed = true;
    if (selectNativeOption(selects[1], [new RegExp(`^${mName}$`), new RegExp(mName), new RegExp(`^${mPad}$`), new RegExp(`^${mStr}$`)])) changed = true;
    if (selectNativeOption(selects[2], [new RegExp(`^${yStr}$`)])) changed = true;
    return changed;
  }

  function selectRadioInRow(labelRegex, targetLabelText) {
    if (!targetLabelText) return false;
    const row = findFormRowByLabel(labelRegex);
    if (!row) return false;
    const targetRx = new RegExp(`^${String(targetLabelText).trim()}$`, 'i');
    const radios = Array.from(row.querySelectorAll('input[type="radio"]')).filter(isVisible);
    for (const r of radios) {
      const lbl = r.closest('label') || (r.id ? document.querySelector(`label[for="${CSS.escape(r.id)}"]`) : null);
      const txt = ((lbl ? lbl.textContent : '') || r.value || '').trim();
      if (targetRx.test(txt)) {
        if (!r.checked) {
          r.click();
          r.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
        return false;
      }
    }
    return false;
  }

  async function selectCustomSearchDropdown(labelRegex, targetText) {
    if (!targetText) return false;
    const row = findFormRowByLabel(labelRegex);
    if (!row) return false;

    if (row.querySelector('select') && isVisible(row.querySelector('select'))) {
      return selectStandardDropdownByLabel(labelRegex, targetText);
    }

    const triggerSelectors = [
      'button',
      '.select2-selection',
      '.chosen-single',
      '.k-dropdown',
      '.k-dropdown-wrap',
      '.ui-select-match',
      '.dropdown-toggle',
      '[role="combobox"]',
      'input[readonly]',
      'div[tabindex]',
      'span[tabindex]'
    ].join(', ');

    let trigger = Array.from(row.querySelectorAll(triggerSelectors))
      .find((el) => isVisible(el) && !el.closest('.dropdown-menu'));

    if (!trigger) {
      trigger = Array.from(row.querySelectorAll('a, div, span')).find((el) => {
        if (!isVisible(el)) return false;
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
        return t === 'choose' || t.startsWith('choose ') || t === 'unimportant' || t === '-';
      });
    }
    if (!trigger) return false;

    const currentTxt = (trigger.textContent || trigger.value || '').trim().toLowerCase();
    const targetLow = String(targetText).trim().toLowerCase();
    if (currentTxt.includes(targetLow)) return false;

    trigger.click();
    await sleep(250);

    const searchBox = Array.from(document.querySelectorAll(
      '.dropdown-menu input, .select2-search__field, .chosen-search input, .k-animation-container input, input[type="search"]'
    )).find(isVisible);
    if (searchBox) {
      setVal(searchBox, targetText);
      await sleep(200);
    }

    const optionSelectors = [
      '.dropdown-menu li',
      '.dropdown-menu a',
      '.dropdown-item',
      '.select2-results__option',
      '.chosen-results li',
      '.k-animation-container li',
      '.k-list .k-item',
      '[role="option"]'
    ].join(', ');

    const options = Array.from(document.querySelectorAll(optionSelectors)).filter(isVisible);
    const shortKeyword = targetLow.replace(/^[cd]:\s*/i, '').trim();
    const exact = options.find((o) => (o.textContent || '').trim().toLowerCase() === targetLow);
    const partial =
      exact ||
      options.find((o) => (o.textContent || '').trim().toLowerCase().includes(targetLow)) ||
      (shortKeyword ? options.find((o) => (o.textContent || '').trim().toLowerCase().includes(shortKeyword)) : null);

    if (partial) {
      partial.click();
      await sleep(200);
      return true;
    }

    document.body.click();
    return false;
  }

  async function fillVisaOnWebForm(forceRefill = false) {
    if (!isVisaApplicationFormPage()) return;
    const client = await getClientData();
    if (!client.extensionActive) return;

    const clientKey = `${client.id || ''}|${client.passport || ''}|${client.name || ''}|${client.surname || ''}|${window.location.pathname}`;
    if (!forceRefill && formFilledForClientKey === clientKey) return;

    let filled = 0;

    // Basic information: select Visa type first, then wait briefly if form unlocks dynamically
    const visaTypeChanged = await selectCustomSearchDropdown(/visa type/i, client.visa_type || 'C: Short Stay');
    if (visaTypeChanged) {
      filled++;
      await sleep(500);
    }

    // Open GDPR PDF link once if present (required by VisaOnWeb before CAPTCHA/form)
    const gdprLink = Array.from(document.querySelectorAll('a[href*="PrintGdpr" i], a')).find((a) => {
      if (!isVisible(a)) return false;
      const href = (a.getAttribute('href') || '').toLowerCase();
      const txt = (a.textContent || '').toLowerCase();
      return href.includes('printgdpr') || txt.includes('general data protection regulation');
    });
    if (gdprLink) {
      const gdprKey = `vow_gdpr_${window.location.pathname}`;
      if (!sessionStorage.getItem(gdprKey)) {
        sessionStorage.setItem(gdprKey, '1');
        gdprLink.click();
        showBanner('✔ GDPR PDF opened! Complete the CAPTCHA in browser to continue.', '#0284c7');
        await sleep(400);
      }
    }

    if (await selectCustomSearchDropdown(/purpose of the journey/i, client.purpose || 'Leisure')) filled++;

    // Personal data
    if (fillInputInRow(/1\.\s*surname/i, client.surname, /birth/i)) filled++;
    if (fillInputInRow(/3\.\s*first name/i, client.name)) filled++;
    if (fillDobTripleSelect(client.dob)) filled++;
    if (fillInputInRow(/5\.\s*place of birth/i, client.place_of_birth)) filled++;
    if (selectStandardDropdownByLabel(/6\.\s*country\/regio/i, client.country_of_birth || 'Pakistan')) filled++;
    if (selectStandardDropdownByLabel(/7\.\s*current nationality/i, client.nationality || 'Pakistan')) filled++;
    if (selectRadioInRow(/8\.\s*sex/i, client.gender || 'Male')) filled++;
    if (await selectCustomSearchDropdown(/9\.\s*civil status/i, client.civil_status || 'Single')) filled++;
    if (fillInputInRow(/11\.\s*national identity/i, client.national_id)) filled++;

    // Travel document
    if (await selectCustomSearchDropdown(/12\.\s*document type/i, 'Ordinary passport')) filled++;
    if (fillInputInRow(/13\.\s*document number/i, client.passport)) filled++;
    if (fillInputInRow(/14\.\s*date of issue/i, toFormDate(client.passport_issue_date))) filled++;
    if (fillInputInRow(/15\.\s*valid until/i, toFormDate(client.expiry))) filled++;
    if (await selectCustomSearchDropdown(/16\.\s*issued by/i, client.nationality || 'Pakistan')) filled++;

    // Home address
    if (fillInputInRow(/19\.\s*street/i, client.street)) filled++;
    if (fillInputInRow(/\bno\b/i, client.house_no)) filled++;
    if (fillInputInRow(/19\.\s*postal code/i, client.postal_code)) filled++;
    if (fillInputInRow(/19\.\s*city/i, client.city)) filled++;
    if (selectStandardDropdownByLabel(/19\.\s*country\/region/i, client.country_of_birth || 'Pakistan')) filled++;
    if (fillInputInRow(/19\.\s*telephone number/i, client.phone)) filled++;
    if (fillInputInRow(/19\.\s*mobile number/i, client.phone)) filled++;
    if (fillInputInRow(/19\.\s*e-mail/i, client.email)) filled++;
    if (fillInputInRow(/confirm email address/i, client.email)) filled++;

    // Current occupation
    if (client.occupation && (await selectCustomSearchDropdown(/21\.\s*current occupation/i, client.occupation))) filled++;

    // Travel data
    if (await selectCustomSearchDropdown(/25\.\s*member state/i, 'Belgium')) filled++;
    if (selectStandardDropdownByLabel(/26\.\s*member state of first entry/i, 'Belgium')) filled++;
    if (selectRadioInRow(/27\.\s*number of entries/i, client.entries || 'One')) filled++;
    if (fillInputInRow(/27\.\s*intended date of arrival/i, toFormDate(client.arrival_date))) filled++;
    if (fillInputInRow(/27\.\s*intended date of departure/i, toFormDate(client.departure_date))) filled++;

    // Group
    if (await selectCustomSearchDropdown(/are you traveling in a group/i, 'No')) filled++;

    formFilledForClientKey = clientKey;
    const label = `${client.name} ${client.surname}`.trim() || client.passport || 'Client';
    if (filled > 0) {
      showBanner(`✔ VisaOnWeb Belgium: Auto-filled ${filled} fields for ${label}`, '#0284c7');
    } else if (forceRefill) {
      showBanner(`VisaOnWeb Belgium: Fields already up to date for ${label}`, '#059669');
    }
  }

  async function runCheck(forceRefill = false) {
    if (isRunning) return;
    isRunning = true;
    try {
      if (isSecurityBlockPage()) {
        observer.disconnect();
        showBanner('Security Block detected — Automation paused.', '#dc2626');
        return;
      }

      const curBaseUrl = window.location.origin + window.location.pathname;
      if (curBaseUrl !== lastUrl) {
        lastUrl = curBaseUrl;
        loginFilledForUrl = '';
        formFilledForClientKey = '';
      }

      if (isLoginPage()) {
        await fillLogin();
      } else if (isVisaApplicationFormPage()) {
        await fillVisaOnWebForm(forceRefill);
      } else {
        await autoNavigateToNewApplication();
      }
    } finally {
      isRunning = false;
    }
  }

  let debounceTimer = null;
  function scheduleCheck(forceRefill = false) {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => runCheck(forceRefill), 250);
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && (changes.activeClient || changes.portalCredentials)) {
        loginFilledForUrl = '';
        formFilledForClientKey = '';
        scheduleCheck(true);
      }
    });
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg && msg.action === 'REFILL_ACTIVE_CLIENT') {
        loginFilledForUrl = '';
        formFilledForClientKey = '';
        runCheck(true).then(() => sendResponse({ ok: true }));
        return true;
      }
      return false;
    });
  }

  const observer = new MutationObserver(() => {
    scheduleCheck(false);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }

  setTimeout(() => runCheck(false), 350);
})();
