/* People: contacts, each with a default message */
import * as FarCore from '../core';
import { store } from '../app';
import type { View } from '../router';
import {
  $, val, avatarColor, closeSheet, escapeHtml, icon, initials, methodLabel, onAction,
  openSheet, resumePendingCheckin, sendCheckin, showToast, tzSelect,
} from '../ui';

let csMethod: 'whatsapp' | 'email' = 'whatsapp';
let quickContactId: string | null = null;

export function peopleView(): View {
  return {
    title: 'People',
    html: () => `
  <header class="page-header page">
    <div class="title-block">
      <h1>People</h1>
      <div class="subtitle" id="contact-count">—</div>
    </div>
    <div class="header-action">
      <button class="btn btn-primary btn-sm" data-action="people-add">+ Add</button>
    </div>
  </header>
  <div id="contact-list"></div>`,

    sheets: () => `
<div id="contact-sheet-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="cs-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <h2 id="cs-title">Add Contact</h2>
    <p class="sheet-sub" id="cs-sub">Save someone you'd like to check in with.</p>
    <input type="hidden" id="cs-id">
    <div class="form-group">
      <label class="form-label" for="cs-name">Their name</label>
      <input class="form-input" id="cs-name" type="text" placeholder="e.g. Ammu">
    </div>
    <div class="form-group">
      <label class="form-label" for="cs-rel">Relationship</label>
      <input class="form-input" id="cs-rel" type="text" placeholder="Mom, Dad, Sister, Friend…">
    </div>
    <div class="form-group">
      <label class="form-label" for="cs-tz">Their timezone</label>
      <div id="cs-tz-wrap"></div>
    </div>
    <div class="form-group">
      <div class="form-label" id="cs-method-label">Preferred messaging method</div>
      <div class="method-selector" id="cs-method" role="group" aria-labelledby="cs-method-label">
        <button class="method-btn active" data-method="whatsapp" aria-pressed="true" data-action="cs-method">
          <span class="mb-ico" data-icon="message" data-size="20"></span>WhatsApp
        </button>
        <button class="method-btn" data-method="email" aria-pressed="false" data-action="cs-method">
          <span class="mb-ico" data-icon="mail" data-size="20"></span>Email
        </button>
      </div>
    </div>
    <div class="form-group" id="cs-phone-group">
      <label class="form-label" for="cs-phone">WhatsApp number (with country code)</label>
      <input class="form-input" id="cs-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+880 1712 345678" aria-describedby="cs-phone-help">
      <div class="form-help" id="cs-phone-help">Include the + and country code. <button type="button" class="link-btn" data-action="cs-test-phone">Test this number</button></div>
    </div>
    <div class="form-group" id="cs-email-group" style="display:none">
      <label class="form-label" for="cs-email">Email address</label>
      <input class="form-input" id="cs-email" type="email" placeholder="parent@email.com">
    </div>
    <div class="form-group">
      <label class="form-label" for="cs-tpl">Default message</label>
      <select class="form-input form-select" id="cs-tpl" aria-describedby="cs-tpl-help"></select>
      <div class="form-help" id="cs-tpl-help">The check-in starts with this one. You can still change it each time.</div>
    </div>
    <div style="display:flex; gap:10px; margin-top:8px">
      <button class="btn btn-soft" data-action="close-sheet" data-sheet="contact-sheet-overlay">Cancel</button>
      <button class="btn btn-primary" style="flex:1" data-action="cs-save">Save Contact</button>
    </div>
  </div>
</div>

<div id="delete-sheet-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="del-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <div style="text-align:center; padding:8px 0 20px">
      <div class="big-icon big-icon--danger" data-icon="trash" data-size="28"></div>
      <h2 id="del-title">Delete Contact?</h2>
      <p class="sheet-sub" style="margin-top:6px">This will remove them from your contacts.<br>Your check-in history will be kept.</p>
    </div>
    <input type="hidden" id="del-id">
    <button class="btn btn-danger btn-full" data-action="del-confirm">Yes, Delete</button>
    <button class="btn btn-soft btn-full mt-8" data-action="close-sheet" data-sheet="delete-sheet-overlay">Cancel</button>
  </div>
</div>

<div id="quick-ci-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="qci-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <h2 id="qci-title">Quick Check-In</h2>
    <p class="sheet-sub" id="qci-sub">Send a message to this contact.</p>
    <div id="qci-contact-row" style="margin-bottom:16px"></div>
    <div class="msg-preview-label">Message</div>
    <div id="qci-tpl-list"></div>
    <button class="btn btn-soft btn-full mt-12" data-action="close-sheet" data-sheet="quick-ci-overlay">Cancel</button>
  </div>
</div>`,

    mount() {
      renderContacts();
      resumePendingCheckin();
    },
    refresh: renderContacts,
  };
}

function renderContacts() {
  const list = document.getElementById('contact-list');
  if (!list) return;
  const contacts = store.getContacts();
  $('contact-count').textContent = contacts.length === 0 ? 'No one yet'
    : contacts.length + (contacts.length !== 1 ? ' people' : ' person');

  if (!contacts.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="es-icon">${icon('users', 48)}</div>
        <h3>No one here yet</h3>
        <p>Add the people you want to check in with: your parents, partner, or close friends.</p>
        <button class="btn btn-primary" data-action="people-add">Add your first person</button>
      </div>`;
    return;
  }

  const templates = store.getTemplates();
  list.innerHTML = contacts.map(c => {
    const detail = c.preferredMethod === 'email' ? (c.email || 'No email') : (FarCore.formatPhone(c.phone) || 'No number');
    const own = c.defaultTemplateId && templates.find(t => t.id === c.defaultTemplateId);
    return `
    <div class="contact-card" data-id="${escapeHtml(c.id)}">
      <div class="contact-main">
        <div class="avatar avatar-lg ${avatarColor(c.name)}">${escapeHtml(initials(c.name))}</div>
        <div class="contact-info">
          <div class="cn">${escapeHtml(c.name)}</div>
          <div class="cr">${escapeHtml(c.relationship || 'Contact')}</div>
          <div class="cc">${methodLabel(c.preferredMethod)} · ${escapeHtml(detail)}</div>
          <div class="cc">${escapeHtml(FarCore.tzLabel(c.timezone))}</div>
          ${own ? `<div class="cc">${icon('message', 13)} “${escapeHtml(own.text)}”</div>` : ''}
        </div>
      </div>
      <div class="contact-actions">
        <div class="contact-actions-row">
          <button class="btn btn-safe btn-sm" style="flex:1" data-action="people-quick">${icon('heart', 15)} Check In</button>
          <button class="btn btn-ghost btn-sm" data-action="people-edit">${icon('edit', 15)} Edit</button>
          <button class="btn btn-soft btn-sm btn-icon" aria-label="Delete ${escapeHtml(c.name)}" data-action="people-delete">${icon('trash', 16)}</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

const cardId = (el: HTMLElement) => el.closest<HTMLElement>('.contact-card')?.dataset.id || '';

/* ---- Add / edit ---- */
function fillTemplateSelect(selectedId?: string) {
  const templates = store.getTemplates();
  $('cs-tpl').innerHTML = `<option value="">First message in your list</option>` + templates.map(t =>
    `<option value="${escapeHtml(t.id)}" ${t.id === selectedId ? 'selected' : ''}>${escapeHtml(t.text.length > 60 ? t.text.slice(0, 60) + '…' : t.text)}</option>`,
  ).join('');
}

function setMethodButtons() {
  document.querySelectorAll<HTMLElement>('#cs-method .method-btn').forEach(b => {
    const on = b.dataset.method === csMethod;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  $('cs-phone-group').style.display = csMethod === 'whatsapp' ? '' : 'none';
  $('cs-email-group').style.display = csMethod === 'email' ? '' : 'none';
}

onAction('people-add', () => {
  $('cs-title').textContent = 'Add Contact';
  $('cs-sub').textContent = "Save someone you'd like to check in with.";
  for (const id of ['cs-id', 'cs-name', 'cs-rel', 'cs-phone', 'cs-email']) $<HTMLInputElement>(id).value = '';
  $('cs-tz-wrap').innerHTML = tzSelect('cs-tz', store.getUser().familyTimezone || 'Asia/Dhaka');
  fillTemplateSelect();
  csMethod = 'whatsapp';
  setMethodButtons();
  openSheet('contact-sheet-overlay');
});

onAction('people-edit', el => {
  const c = store.getContact(cardId(el));
  if (!c) return;
  $('cs-title').textContent = 'Edit Contact';
  $('cs-sub').textContent = 'Update details for ' + c.name;
  $<HTMLInputElement>('cs-id').value = c.id;
  $<HTMLInputElement>('cs-name').value = c.name || '';
  $<HTMLInputElement>('cs-rel').value = c.relationship || '';
  $<HTMLInputElement>('cs-phone').value = FarCore.formatPhone(c.phone) || c.phone || '';
  $<HTMLInputElement>('cs-email').value = c.email || '';
  $('cs-tz-wrap').innerHTML = tzSelect('cs-tz', c.timezone || 'Asia/Dhaka');
  fillTemplateSelect(c.defaultTemplateId);
  csMethod = c.preferredMethod === 'email' ? 'email' : 'whatsapp';
  setMethodButtons();
  openSheet('contact-sheet-overlay');
});

onAction('cs-method', el => {
  csMethod = el.dataset.method === 'email' ? 'email' : 'whatsapp';
  setMethodButtons();
});

// Opens a WhatsApp chat with the typed number (no message) to check it's right
onAction('cs-test-phone', () => {
  const p = FarCore.normalizePhone(val('cs-phone'));
  if (!p.ok) { showToast(p.error, 'error'); return; }
  $<HTMLInputElement>('cs-phone').value = FarCore.formatPhone(p.value);
  window.open('https://wa.me/' + p.value.slice(1), '_blank', 'noopener');
});

onAction('cs-save', () => {
  const id = val('cs-id');
  const check = FarCore.validateContact({
    name: val('cs-name').trim(), relationship: val('cs-rel').trim(), timezone: val('cs-tz'),
    preferredMethod: csMethod, phone: val('cs-phone').trim(), email: val('cs-email').trim(),
    defaultTemplateId: val('cs-tpl') || undefined,
  });
  if (!check.ok) { showToast(check.error, 'error'); return; }
  const data = check.value;
  if (id) {
    // An empty choice clears a previous default
    store.updateContact(id, { ...data, defaultTemplateId: data.defaultTemplateId });
    showToast(data.name + ' updated', 'success');
  } else {
    store.addContact(data);
    showToast(data.name + ' added', 'success');
  }
  closeSheet('contact-sheet-overlay');
  renderContacts();
});

/* ---- Delete ---- */
onAction('people-delete', el => {
  const c = store.getContact(cardId(el));
  if (!c) return;
  $<HTMLInputElement>('del-id').value = c.id;
  $('del-title').textContent = 'Delete ' + c.name + '?';
  openSheet('delete-sheet-overlay');
});

onAction('del-confirm', () => {
  store.deleteContact(val('del-id'));
  closeSheet('delete-sheet-overlay');
  showToast('Contact removed', 'default');
  renderContacts();
});

/* ---- Quick check-in ---- */
onAction('people-quick', el => {
  const contact = store.getContact(cardId(el));
  if (!contact) return;
  quickContactId = contact.id;
  const templates = store.getTemplates();
  const first = FarCore.defaultTemplateFor(contact, templates);
  // The contact's default message goes first
  const ordered = [templates[first], ...templates.filter((_, i) => i !== first)];
  const fill = (text: string) => FarCore.fillTemplate(text, { name: contact.name, me: store.getUser().name });

  $('qci-sub').textContent = 'Checking in with ' + contact.name;
  $('qci-contact-row').innerHTML = `
    <div class="confirm-contact">
      <div class="avatar avatar-md ${avatarColor(contact.name)}">${escapeHtml(initials(contact.name))}</div>
      <div class="cc-info">
        <h3>${escapeHtml(contact.name)}</h3>
        <p>${methodLabel(contact.preferredMethod)}</p>
      </div>
    </div>`;
  $('qci-tpl-list').innerHTML = ordered.map(t => `
    <div class="list-item" style="cursor:pointer" role="button" tabindex="0"
         data-id="${escapeHtml(t.id)}" data-action="qci-send">
      <div style="flex:1;font-size:15px;font-weight:600;color:var(--text-2);line-height:1.45">${escapeHtml(fill(t.text))}</div>
      <span style="color:var(--text-3)">${icon('arrow', 14)}</span>
    </div>`).join('');
  openSheet('quick-ci-overlay');
});

onAction('qci-send', el => {
  const contact = store.getContact(quickContactId);
  const template = store.getTemplates().find(t => t.id === el.dataset.id);
  if (!contact || !template) return;
  const method = contact.preferredMethod === 'email' ? 'email' : 'whatsapp';
  const text = FarCore.fillTemplate(template.text, {
    name: contact.name, me: store.getUser().name,
    myTime: new Date().toLocaleTimeString('en-US', { timeZone: store.tz(), hour: 'numeric', minute: '2-digit' }),
  });
  const link = FarCore.buildSendUrl(method, contact, text);
  if (!link.ok) { showToast(link.error + '. Edit the contact to fix it.', 'error'); return; }
  closeSheet('quick-ci-overlay');
  sendCheckin(contact, text, method);
});
