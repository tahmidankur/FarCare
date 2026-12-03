/* Today: the date tile, the "I'm okay" button, this month, onboarding */
import * as FarCore from '../core';
import type { Contact, Method } from '../core';
import { store } from '../app';
import { navigate, type View } from '../router';
import {
  $, val, avatarColor, canShare, closeSheet, escapeHtml, icon, initials, markerRing, methodLabel,
  monthGridHtml, onAction, onChange, openSheet, resumePendingCheckin, sendCheckin, shortText, showToast,
  timeAgo, tzSelect,
} from '../ui';

const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 256 256" width="30" height="30" aria-hidden="true"><g transform="translate(-12 -4)"><path fill="#FFFFFF" d="M60 222V58a20 20 0 0 1 20-20h120a20 20 0 0 1 0 40H100v40h68a20 20 0 0 1 0 40h-68v64a20 20 0 0 1-40 0Z"/><circle fill="#F2A33A" cx="186" cy="202" r="24"/></g></svg>`;

/* ---- State for this screen ---- */
let activeContactId: string | null = null;
let selectedMethod: Method = 'whatsapp';
let tzInterval: ReturnType<typeof setInterval> | undefined;
let drawRingNext = false; // set right after a confirmed send, so the ring animates once
let obStep = 0;
let obMethod: 'whatsapp' | 'email' = 'whatsapp';
let obContact: Omit<Contact, 'id'> | null = null;

const afterSend = () => { drawRingNext = true; renderDashboard(); };

export function todayView(): View {
  return {
    title: 'Today',
    html: () => `
  <header class="page-header">
    <div class="title-block">
      <h1 class="brand-title">${BRAND_MARK}FarCare</h1>
      <div class="subtitle" id="hdr-date">Hello</div>
    </div>
    <div id="streak-area"></div>
  </header>

  <div id="contact-tabs-wrap" style="display:none">
    <div class="contact-tabs" id="contact-tabs" role="group" aria-label="Who to check in with"></div>
  </div>

  <section class="today-tile" aria-label="Today, for you and your family">
    <div class="today-side mine">
      <div class="today-who">You <span class="city" id="my-city"></span></div>
      <div class="day-num" id="my-day">&nbsp;</div>
      <div class="today-time" id="my-time">--:--</div>
      <div class="today-wd" id="my-date">&nbsp;</div>
    </div>
    <div class="today-side theirs">
      <div class="today-who"><span id="family-tz-label">Family</span> <span class="city" id="fam-city"></span></div>
      <div class="day-num" id="fam-day">&nbsp;</div>
      <div class="today-time" id="fam-time">--:--</div>
      <div class="today-wd" id="fam-date">&nbsp;</div>
      <div class="today-hint" id="fam-hint"></div>
    </div>
  </section>

  <div id="missed-banner" class="missed-banner" style="display:none" role="status">
    <div class="mb-icon" data-icon="clock" data-size="20"></div>
    <div class="mb-text">
      <span class="mb-bold" id="missed-title">Time for a check-in</span>
      <span id="missed-sub">Your family will be glad to hear from you.</span>
    </div>
  </div>

  <div class="checkin-wrap">
    <button class="checkin-btn" id="checkin-btn" data-action="today-checkin">
      <span class="cb-icon" id="cb-icon" data-icon="heart" data-size="26"></span>
      <span class="cb-text" id="cb-text">I'm okay</span>
    </button>
  </div>
  <p class="send-to" id="send-to"></p>

  <div class="quick-label" id="quick-label">Or start from a message</div>
  <div class="chips-scroll" id="tpl-chips"></div>

  <section class="month" id="home-month" aria-label="This month"></section>

  <div id="last-card" class="card" style="display:none">
    <div class="card-label">Last check-in</div>
    <div id="last-content"></div>
  </div>`,

    sheets: () => `
<div id="onboarding-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-label="Welcome to FarCare">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <div class="step-dots">
      <div class="step-dot active" id="dot-0"></div>
      <div class="step-dot" id="dot-1"></div>
      <div class="step-dot" id="dot-2"></div>
    </div>

    <div class="step active" id="ob-step-0">
      <div style="text-align:center; margin-bottom:20px">
        <div class="big-icon" data-icon="heart" data-size="30"></div>
        <h2>Welcome to FarCare</h2>
        <p class="sheet-sub" style="margin-top:6px">Let your family know you’re okay in one tap. Two quick questions and you’re ready.</p>
      </div>
      <div class="form-group">
        <label class="form-label" for="ob-name">Your first name</label>
        <input class="form-input" id="ob-name" type="text" placeholder="e.g. Ankur" autocomplete="given-name">
      </div>
      <div class="form-group">
        <label class="form-label" for="ob-mytz">Your timezone</label>
        <div id="ob-mytz-wrap"></div>
      </div>
      <button class="btn btn-primary btn-full mt-12" data-action="ob-next" data-step="0">Continue →</button>
      <button class="ob-restore" type="button" data-action="ob-restore-pick">Moving phones? Restore from a backup</button>
      <input type="file" id="ob-import-file" accept=".json,application/json" style="display:none" data-change="ob-restore">
    </div>

    <div class="step" id="ob-step-1">
      <h2>Who worries about you most?</h2>
      <p class="sheet-sub">We’ll open WhatsApp or email with a ready message for them. You can add more people later.</p>
      <div class="form-group">
        <label class="form-label" for="ob-cname">Their name</label>
        <input class="form-input" id="ob-cname" type="text" placeholder="e.g. Ammu" autocomplete="name">
      </div>
      <div class="form-group">
        <label class="form-label" for="ob-crel">Relationship</label>
        <input class="form-input" id="ob-crel" type="text" placeholder="e.g. Mom, Dad, Sister…">
      </div>
      <div class="form-group">
        <label class="form-label" for="ob-famtz">Their timezone</label>
        <div id="ob-famtz-wrap"></div>
      </div>
      <div class="form-group">
        <div class="form-label" id="ob-method-label">How would you like to reach them?</div>
        <div class="method-selector" id="ob-method" role="group" aria-labelledby="ob-method-label">
          <button class="method-btn active" data-method="whatsapp" aria-pressed="true" data-action="ob-method">
            <span class="mb-ico" data-icon="message" data-size="20"></span>WhatsApp
          </button>
          <button class="method-btn" data-method="email" aria-pressed="false" data-action="ob-method">
            <span class="mb-ico" data-icon="mail" data-size="20"></span>Email
          </button>
        </div>
      </div>
      <div class="form-group" id="ob-phone-group">
        <label class="form-label" for="ob-phone">Their WhatsApp number</label>
        <input class="form-input" id="ob-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+880 1712 345678" aria-describedby="ob-phone-help">
        <div class="form-help" id="ob-phone-help">Include the + and country code.</div>
      </div>
      <div class="form-group" id="ob-email-group" style="display:none">
        <label class="form-label" for="ob-email">Their email address</label>
        <input class="form-input" id="ob-email" type="email" placeholder="parent@email.com">
      </div>
      <div style="display:flex; gap:10px; margin-top:4px">
        <button class="btn btn-soft" data-action="ob-back">← Back</button>
        <button class="btn btn-primary" style="flex:1" data-action="ob-next" data-step="1">Continue →</button>
      </div>
    </div>

    <div class="step" id="ob-step-2">
      <div style="text-align:center; padding:16px 0 24px">
        <div class="big-icon big-icon--safe" data-icon="check" data-size="30"></div>
        <h2 style="margin-bottom:8px">You're all set!</h2>
        <p style="color:var(--ink-2); line-height:1.55; font-size:16px">
          Tap the big <strong>“I’m okay”</strong> button any time<br>to tell your loved ones you’re fine.
        </p>
      </div>
      <div id="ob-summary" style="background:var(--surface-2); border-radius:var(--radius); padding:14px 16px; margin-bottom:20px"></div>
      <button class="btn btn-safe btn-full" data-action="ob-finish">Start Using FarCare</button>
    </div>
  </div>
</div>

<div id="checkin-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="ci-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <h2 id="ci-title">Send a Check-In</h2>
    <p class="sheet-sub">Pick a message, edit it if you like, then send.</p>
    <div class="confirm-contact" id="ci-contact"></div>
    <div class="msg-preview-label">Message</div>
    <div id="ci-tpl-chips" class="chips-scroll mb-16"></div>
    <label class="sr-only" for="ci-msg-preview">Message to send</label>
    <textarea class="msg-preview" id="ci-msg-preview" rows="3" maxlength="1000"></textarea>
    <div class="msg-preview-label">Send via</div>
    <div class="method-row" id="ci-methods"></div>
    <button class="btn btn-safe btn-full" data-action="ci-send" id="ci-send">Open &amp; Send</button>
    <button class="btn btn-soft btn-full mt-8" data-action="close-sheet" data-sheet="checkin-overlay">Cancel</button>
  </div>
</div>

<div id="tpl-sheet-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="tpl-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <h2 id="tpl-title">Choose a Message</h2>
    <p class="sheet-sub">Tap a message to use it for your check-in.</p>
    <div id="tpl-sheet-list"></div>
    <button class="btn btn-soft btn-full mt-12" data-action="close-sheet" data-sheet="tpl-sheet-overlay">Cancel</button>
  </div>
</div>`,

    mount() {
      if (!store.isOnboarded()) {
        const user = store.getUser();
        obStep = 0;
        obMethod = 'whatsapp';
        obContact = null;
        $('ob-mytz-wrap').innerHTML = tzSelect('ob-mytz', user.myTimezone);
        $('ob-famtz-wrap').innerHTML = tzSelect('ob-famtz', user.familyTimezone);
        openSheet('onboarding-overlay');
      } else {
        renderDashboard();
        resumePendingCheckin(afterSend);
      }
      document.addEventListener('visibilitychange', onVisibility);
    },
    unmount() {
      clearInterval(tzInterval);
      tzInterval = undefined;
      document.removeEventListener('visibilitychange', onVisibility);
    },
    refresh() { if (store.isOnboarded()) renderDashboard(); },
  };
}

// Pause the clock while the page is hidden
function onVisibility() {
  if (document.hidden) { clearInterval(tzInterval); tzInterval = undefined; }
  else if (store.isOnboarded()) updateFamilyClock();
}

/* =====================================================
   Onboarding
   ===================================================== */
onAction('ob-restore-pick', () => $('ob-import-file').click());

onAction('ob-next', el => {
  const from = Number(el.dataset.step);
  if (from === 0) {
    const name = val('ob-name').trim();
    if (!name) { showToast('Please enter your name', 'error'); return; }
    store.setUser({ name, myTimezone: val('ob-mytz') });
    goObStep(1);
    return;
  }
  const cname = val('ob-cname').trim();
  const crel = val('ob-crel').trim();
  const check = FarCore.validateContact({
    name: cname, relationship: crel, timezone: val('ob-famtz'), preferredMethod: obMethod,
    phone: val('ob-phone').trim(), email: val('ob-email').trim(),
  });
  if (!check.ok) { showToast(check.error, 'error'); return; }
  obContact = check.value;
  if (obMethod === 'whatsapp') $<HTMLInputElement>('ob-phone').value = FarCore.formatPhone(obContact.phone);
  $('ob-summary').innerHTML = `
    <div style="display:flex;align-items:center;gap:12px">
      <div class="avatar avatar-md ${avatarColor(cname)}">${escapeHtml(initials(cname))}</div>
      <div>
        <div style="font-weight:800;font-size:15px">${escapeHtml(cname)}</div>
        <div style="font-size:13px;color:var(--text-2);font-weight:600">${escapeHtml(crel || 'Family')} · ${methodLabel(obMethod)}</div>
        <div style="font-size:12px;color:var(--text-3);font-weight:600">${escapeHtml(obMethod === 'whatsapp' ? FarCore.formatPhone(obContact.phone) : obContact.email)}</div>
      </div>
    </div>`;
  goObStep(2);
});

onAction('ob-back', () => goObStep(Math.max(0, obStep - 1)));

function goObStep(n: number) {
  $('ob-step-' + obStep).classList.remove('active');
  $('dot-' + obStep).classList.remove('active');
  obStep = n;
  $('ob-step-' + n).classList.add('active');
  $('dot-' + n).classList.add('active');
}

onAction('ob-method', el => {
  obMethod = el.dataset.method === 'email' ? 'email' : 'whatsapp';
  document.querySelectorAll<HTMLElement>('#ob-method .method-btn').forEach(b => {
    const on = b === el;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('ob-phone-group').style.display = obMethod === 'whatsapp' ? '' : 'none';
  $('ob-email-group').style.display = obMethod === 'email' ? '' : 'none';
});

onAction('ob-finish', () => {
  if (obContact) {
    store.addContact(obContact);
    store.setUser({ familyTimezone: obContact.timezone });
  }
  store.setOnboarded();
  closeSheet('onboarding-overlay');
  renderDashboard();
});

/* Restore a backup straight from onboarding (new phone) */
onChange('ob-restore', el => {
  const input = el as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  file.text().then(text => {
    try {
      store.applyBackup(store.parseBackup(text));
      closeSheet('onboarding-overlay');
      renderDashboard();
      showToast('Backup restored', 'success');
    } catch (err) {
      const msg = (err as Error)?.message || '';
      showToast(msg.includes('template') ? msg : 'That file is not a FarCare backup', 'error');
    }
    input.value = '';
  });
});

/* =====================================================
   Dashboard
   ===================================================== */
function greeting(tz: string) {
  const h = FarCore.hourIn(tz);
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function renderDashboard() {
  if (!document.getElementById('checkin-btn')) return;
  const user = store.getUser();
  const contacts = store.getContacts();
  const history = store.getSentHistory();
  const tz = store.tz();

  $('hdr-date').textContent = greeting(tz) + (user.name ? ', ' + user.name : '');
  const streak = store.getStreak();
  $('streak-area').innerHTML = streak > 0
    ? `<div class="streak-pill" title="Days in a row">${icon('flame', 16)} ${streak} day${streak !== 1 ? 's' : ''}</div>`
    : '';

  // Missed note
  const days = store.getDaysSinceLast();
  const banner = $('missed-banner');
  banner.style.display = 'none';
  if (FarCore.shouldShowMissedBanner(days, tz, store.getSettings().reminderTime)) {
    banner.style.display = 'flex';
    $('missed-title').textContent = days === 1 ? "You haven't checked in today" : `It's been ${days} days`;
  }

  // Who to check in with
  if (!contacts.some(c => c.id === activeContactId)) activeContactId = null;
  if (contacts.length > 0 && !activeContactId) activeContactId = contacts[0].id;
  $('contact-tabs-wrap').style.display = contacts.length > 1 ? '' : 'none';
  if (contacts.length > 1) renderContactTabs(contacts);

  // The button says what happens, and changes once you've checked in today
  const btn = $('checkin-btn');
  const checkedToday = days === 0;
  btn.classList.toggle('done', checkedToday);
  $('cb-text').textContent = contacts.length === 0 ? 'Add someone to check in with'
    : checkedToday ? 'Send another check-in' : "I'm okay";
  $('cb-icon').innerHTML = icon(checkedToday ? 'check' : 'heart', 26);
  renderSendTo();

  // Quick messages
  const showChips = contacts.length > 0;
  $('quick-label').style.display = showChips ? '' : 'none';
  $('tpl-chips').style.display = showChips ? '' : 'none';
  if (showChips) renderTplChips();

  // This month
  $('home-month').innerHTML = monthGridHtml(store.getHistory(), tz);

  // Last check-in
  if (history.length) {
    const last = history[0];
    $('last-card').style.display = '';
    $('last-content').innerHTML = `
      <div class="lci-row">
        <div class="avatar avatar-md ${avatarColor(last.contactName)}">${escapeHtml(initials(last.contactName))}</div>
        <div class="lci-info">
          <div class="lci-name">${escapeHtml(last.contactName)}</div>
          <div class="lci-msg">${escapeHtml(last.message)}</div>
        </div>
        <div class="lci-time">${timeAgo(last.timestamp)}</div>
      </div>`;
  } else {
    $('last-card').style.display = 'none';
  }

  updateFamilyClock();
  drawRingNext = false;
}

function renderSendTo() {
  const contact = store.getContact(activeContactId);
  const el = $('send-to');
  if (!contact) { el.textContent = 'FarCare opens WhatsApp or email with your message ready.'; return; }
  const via = contact.preferredMethod === 'email' ? 'email' : 'WhatsApp';
  el.innerHTML = `Sends to <b>${escapeHtml(contact.name)}</b> by ${via}. You tap Send there.`;
}

function updateFamilyClock() {
  const user = store.getUser();
  const contact = store.getContact(activeContactId);
  $('family-tz-label').textContent = contact ? contact.name : 'Family';
  const famTz = contact?.timezone || user.familyTimezone || 'Asia/Dhaka';
  startClocks(store.tz(), famTz);
}

function renderContactTabs(contacts: Contact[]) {
  $('contact-tabs').innerHTML = contacts.map(c => `
    <button class="contact-tab ${c.id === activeContactId ? 'active' : ''}"
            data-id="${escapeHtml(c.id)}" aria-pressed="${c.id === activeContactId}" data-action="today-contact">
      <span class="ct-dot ${avatarColor(c.name)}" aria-hidden="true">${escapeHtml(initials(c.name))}</span>${escapeHtml(c.name)}
    </button>`).join('');
}

onAction('today-contact', el => {
  activeContactId = el.dataset.id || null;
  document.querySelectorAll<HTMLElement>('.contact-tab').forEach(t => {
    const on = t.dataset.id === activeContactId;
    t.classList.toggle('active', on);
    t.setAttribute('aria-pressed', String(on));
  });
  renderSendTo();
  renderTplChips();
  updateFamilyClock();
});

/** Fill {name}, {me} and {myTime} for the person you're checking in with */
function fill(text: string, contact: Contact | null): string {
  const tz = store.tz();
  return FarCore.fillTemplate(text, {
    name: contact?.name,
    me: store.getUser().name,
    myTime: new Date().toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }),
  });
}

function renderTplChips() {
  const contact = store.getContact(activeContactId);
  const shown = store.getTemplates().slice(0, 4);
  $('tpl-chips').innerHTML = shown.map(t => `
    <button class="chip" data-id="${escapeHtml(t.id)}" data-action="today-tpl">${escapeHtml(shortText(fill(t.text, contact), 28))}</button>
  `).join('') + '<button class="chip" data-action="today-all-tpls">All messages</button>';
}

/* ---- Clocks: both dates, ticking every 10 seconds ---- */
function startClocks(myTz: string, famTz: string) {
  clearInterval(tzInterval);
  const sentToday = store.getDaysSinceLast() === 0;
  let lastMyDay: string | null = null;
  const tick = () => {
    if (!document.getElementById('my-day')) { clearInterval(tzInterval); return; }
    const now = new Date();
    const part = (tz: string) => ({
      day: now.toLocaleDateString('en-US', { timeZone: tz, day: 'numeric' }),
      time: now.toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }),
      date: now.toLocaleDateString('en-US', { timeZone: tz, weekday: 'long' }) + ' · ' +
            now.toLocaleDateString('en-US', { timeZone: tz, month: 'long' }),
    });
    const my = part(myTz), fam = part(famTz);
    if (my.day !== lastMyDay) {
      // Redraw the numeral (and its ring) only when the day changes
      $('my-day').innerHTML = escapeHtml(my.day) + (sentToday ? markerRing(drawRingNext) : '');
      lastMyDay = my.day;
    }
    $('fam-day').textContent = fam.day;
    $('my-time').textContent = my.time;
    $('fam-time').textContent = fam.time;
    $('my-date').textContent = my.date;
    $('fam-date').textContent = fam.date;
    $('my-city').textContent = '· ' + FarCore.tzCity(myTz);
    $('fam-city').textContent = '· ' + FarCore.tzCity(famTz);
    $('fam-hint').textContent = FarCore.familyTimeHint(famTz);
  };
  tick();
  tzInterval = setInterval(tick, 10000);
}

/* =====================================================
   Check-in sheet
   ===================================================== */
onAction('today-checkin', () => openCheckinSheet());

function openCheckinSheet(tplIndex?: number) {
  const contacts = store.getContacts();
  if (!contacts.length) {
    showToast('Add someone first', 'default');
    navigate('/people');
    return;
  }
  const templates = store.getTemplates();
  const contact = store.getContact(activeContactId) || contacts[0];
  // The contact's own default message, unless a specific one was picked
  const idx = tplIndex !== undefined && templates[tplIndex] ? tplIndex : FarCore.defaultTemplateFor(contact, templates);
  const famTz = contact.timezone || store.getUser().familyTimezone;
  const hint = FarCore.familyTimeHint(famTz);

  $('ci-contact').innerHTML = `
    <div class="avatar avatar-md ${avatarColor(contact.name)}">${escapeHtml(initials(contact.name))}</div>
    <div class="cc-info">
      <h3>${escapeHtml(contact.name)}</h3>
      <p>${escapeHtml(contact.relationship || 'Family')} · ${escapeHtml(FarCore.tzLabel(famTz))}</p>
      ${hint ? `<p class="fam-hint">${escapeHtml(hint)}</p>` : ''}
    </div>`;

  $('ci-tpl-chips').innerHTML = templates.map((t, i) => `
    <button class="chip ${i === idx ? 'selected' : ''}" data-index="${i}" data-action="ci-tpl">${escapeHtml(shortText(fill(t.text, contact), 22))}</button>
  `).join('');
  $<HTMLTextAreaElement>('ci-msg-preview').value = fill(templates[idx].text, contact);
  buildMethodBtns(contact);
  openSheet('checkin-overlay');
}

onAction('today-tpl', el => {
  const idx = store.getTemplates().findIndex(t => t.id === el.dataset.id);
  openCheckinSheet(idx >= 0 ? idx : 0);
});

onAction('ci-tpl', el => {
  const templates = store.getTemplates();
  const i = Number(el.dataset.index);
  if (!templates[i]) return;
  $<HTMLTextAreaElement>('ci-msg-preview').value = fill(templates[i].text, store.getContact(activeContactId));
  document.querySelectorAll('#ci-tpl-chips .chip').forEach(c => c.classList.toggle('selected', c === el));
});

function buildMethodBtns(contact: Contact) {
  const methods: { id: Method; label: string; icon: string }[] = [
    { id: 'whatsapp', label: 'WhatsApp', icon: 'message' },
    { id: 'email', label: 'Email', icon: 'mail' },
  ];
  // Reaches WhatsApp groups, Messenger, iMessage, Telegram…
  if (canShare()) methods.push({ id: 'share', label: 'Other app', icon: 'share' });
  selectedMethod = contact.preferredMethod || 'whatsapp';
  $('ci-methods').innerHTML = methods.map(m => `
    <button class="meth-btn ${m.id === selectedMethod ? 'active' : ''}" data-method="${m.id}"
            aria-pressed="${m.id === selectedMethod}" data-action="ci-method">
      <span class="mi">${icon(m.icon, 18)}</span>${m.label}
    </button>`).join('');
  $('ci-send').textContent = 'Open & Send';
}

onAction('ci-method', el => {
  selectedMethod = el.dataset.method as Method;
  document.querySelectorAll<HTMLElement>('#ci-methods .meth-btn').forEach(b => {
    const on = b === el;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('ci-send').textContent = selectedMethod === 'share' ? 'Choose app & Send' : 'Open & Send';
});

onAction('ci-send', () => {
  const contact = store.getContact(activeContactId) || store.getContacts()[0];
  if (!contact) return;
  const msg = val('ci-msg-preview').trim();
  if (!msg) { showToast('Write a message first', 'error'); return; }

  // Catch a bad number or address while the sheet is still open
  if (selectedMethod !== 'share') {
    const link = FarCore.buildSendUrl(selectedMethod, contact, msg);
    if (!link.ok) { showToast(link.error + '. Edit the contact to fix it.', 'error'); return; }
  }
  closeSheet('checkin-overlay');
  sendCheckin(contact, msg, selectedMethod, afterSend);
});

/* ---- All-messages sheet ---- */
onAction('today-all-tpls', () => {
  const contact = store.getContact(activeContactId);
  $('tpl-sheet-list').innerHTML = store.getTemplates().map(t => `
    <div class="list-item" style="cursor:pointer" role="button" tabindex="0"
         data-id="${escapeHtml(t.id)}" data-action="today-pick-tpl">
      <div style="flex:1; font-size:15px; font-weight:600; color:var(--text-2)">${escapeHtml(fill(t.text, contact))}</div>
      <span style="color:var(--text-3)">${icon('chevron', 16)}</span>
    </div>`).join('');
  openSheet('tpl-sheet-overlay');
});

onAction('today-pick-tpl', el => {
  closeSheet('tpl-sheet-overlay');
  const idx = store.getTemplates().findIndex(t => t.id === el.dataset.id);
  setTimeout(() => openCheckinSheet(idx >= 0 ? idx : 0), 200);
});
