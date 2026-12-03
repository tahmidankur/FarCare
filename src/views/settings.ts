/* Settings: profile, reminders, messages, backup */
import * as FarCore from '../core';
import type { Backup } from '../core';
import { store } from '../app';
import { navigate, type View } from '../router';
import {
  $, val, closeSheet, escapeHtml, icon, onAction, onBlur, onChange, openSheet,
  scheduleReminder, showToast, tzSelect,
} from '../ui';


let pendingImport: Backup | null = null;

const row = (action: string, iconName: string, label: string, subId: string, sub = '—', extraClass = '') => `
    <div class="setting-row ${extraClass}" role="button" tabindex="0" data-action="${action}" style="cursor:pointer">
      <div class="setting-icon si-blue" data-icon="${iconName}"></div>
      <div class="setting-info">
        <div class="s-label">${label}</div>
        <div class="s-sub" ${subId ? `id="${subId}"` : ''}>${sub}</div>
      </div>
    </div>`;

export function settingsView(): View {
  return {
    title: 'Settings',
    html: () => `
  <header class="page-header page">
    <div class="title-block"><h1>Settings</h1></div>
  </header>

  <div class="card settings-card">
    <div class="card-section-header">Profile</div>
    ${row('set-profile', 'user', 'Your Name', 's-name-val')}
    ${row('set-tz', 'globe', 'Your Timezone', 's-mytz-val')}
    ${row('set-tz', 'home', 'Default Family Timezone', 's-famtz-val')}
  </div>

  <div class="card settings-card">
    <div class="card-section-header">Reminders</div>
    <div class="setting-row">
      <div class="setting-icon si-warm" data-icon="bell"></div>
      <div class="setting-info">
        <div class="s-label">Daily Reminder</div>
        <div class="s-sub" id="s-notif-val">—</div>
      </div>
      <label class="toggle">
        <input type="checkbox" id="notif-toggle" aria-label="Daily reminder" data-change="set-notif">
        <div class="toggle-track"></div>
        <div class="toggle-thumb"></div>
      </label>
    </div>
    <div class="setting-row" id="reminder-time-row">
      <div class="setting-icon si-warm" data-icon="clock"></div>
      <div class="setting-info">
        <div class="s-label">Reminder Time</div>
        <div class="s-sub">When should we remind you?</div>
      </div>
      <input type="time" id="reminder-time-input" class="time-input" aria-label="Reminder time" data-change="set-time">
    </div>
    <div class="setting-row">
      <div class="settings-note">
        <span data-icon="info" data-size="14"></span> For now, reminders only fire while FarCare is open. Reminders that arrive when the app is closed need a push server, which is planned.
      </div>
    </div>
  </div>

  <div class="card settings-card">
    <div class="card-section-header">Message Templates</div>
    <p class="settings-note" style="padding:10px 0 2px">Write <b>{name}</b> for their name, <b>{me}</b> for yours, and <b>{myTime}</b> for your time now.</p>
    <div id="templates-card"></div>
    <div style="padding:10px 0 4px">
      <button class="btn btn-ghost btn-full btn-sm" data-action="tpl-add">+ Add Template</button>
    </div>
  </div>

  <div class="card settings-card">
    <div class="card-section-header">Data &amp; Backup</div>
    ${row('set-export', 'download', 'Export Data', '', 'Download a JSON backup of all your data')}
    ${row('set-import-pick', 'upload', 'Import Data', '', 'Restore from a FarCare backup file')}
    <input type="file" id="import-file" accept=".json,application/json" style="display:none" data-change="set-import">
    ${row('set-reset-open', 'trash', 'Reset All Data', '', 'Remove all contacts, history and settings', 'danger-row')}
  </div>

  <div class="card settings-card" style="margin-bottom:20px">
    <div class="card-section-header">About</div>
    <div class="about-row"><span class="about-label">Version</span><span class="about-value">${escapeHtml(__APP_VERSION__)}</span></div>
    <div class="about-row"><span class="about-label">Data stored</span><span class="about-value" id="about-store">On this device only</span></div>
    <div class="about-row"><span class="about-label">Contacts</span><span class="about-value" id="about-contacts">0</span></div>
    <div class="about-row"><span class="about-label">Check-ins logged</span><span class="about-value" id="about-history">0</span></div>
  </div>`,

    sheets: () => `
<div id="profile-sheet-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="p-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <h2 id="p-title">Your Profile</h2>
    <p class="sheet-sub">Update your name.</p>
    <div class="form-group">
      <label class="form-label" for="p-name">Your name</label>
      <input class="form-input" id="p-name" type="text" placeholder="Your first name">
    </div>
    <div style="display:flex;gap:10px;margin-top:4px">
      <button class="btn btn-soft" data-action="close-sheet" data-sheet="profile-sheet-overlay">Cancel</button>
      <button class="btn btn-primary" style="flex:1" data-action="set-profile-save">Save</button>
    </div>
  </div>
</div>

<div id="tz-sheet-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="tz-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <h2 id="tz-title">Timezones</h2>
    <p class="sheet-sub">Set where you are and where your family is.</p>
    <div class="form-group">
      <label class="form-label" for="tz-my">Your timezone</label>
      <div id="tz-my-wrap"></div>
    </div>
    <div class="form-group">
      <label class="form-label" for="tz-fam">Family timezone (used when a contact has none)</label>
      <div id="tz-fam-wrap"></div>
    </div>
    <div style="display:flex;gap:10px;margin-top:4px">
      <button class="btn btn-soft" data-action="close-sheet" data-sheet="tz-sheet-overlay">Cancel</button>
      <button class="btn btn-primary" style="flex:1" data-action="set-tz-save">Save</button>
    </div>
  </div>
</div>

<div id="reset-sheet-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="reset-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <div style="text-align:center;padding:8px 0 22px">
      <div class="big-icon big-icon--danger" data-icon="alert" data-size="28"></div>
      <h2 id="reset-title">Reset all data?</h2>
      <p class="sheet-sub" style="margin-top:6px">This will permanently delete your contacts, history, and settings. This cannot be undone.</p>
    </div>
    <button class="btn btn-danger btn-full" data-action="set-reset">Yes, Reset Everything</button>
    <button class="btn btn-soft btn-full mt-8" data-action="close-sheet" data-sheet="reset-sheet-overlay">Cancel</button>
  </div>
</div>

<div id="import-sheet-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="import-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <div style="text-align:center;padding:8px 0 22px">
      <div class="big-icon big-icon--warn" data-icon="upload" data-size="28"></div>
      <h2 id="import-title">Restore this backup?</h2>
      <p id="import-summary" class="sheet-sub" style="margin-top:6px"></p>
    </div>
    <button class="btn btn-primary btn-full" data-action="set-import-confirm">Replace and restore</button>
    <button class="btn btn-soft btn-full mt-8" data-action="close-sheet" data-sheet="import-sheet-overlay">Cancel</button>
  </div>
</div>`,

    mount: renderSettings,
    refresh: renderSettings,
  };
}

function renderSettings() {
  if (!document.getElementById('s-name-val')) return;
  const user = store.getUser();
  const settings = store.getSettings();
  $('s-name-val').textContent = user.name || 'Not set';
  $('s-mytz-val').textContent = FarCore.tzLabel(store.tz());
  $('s-famtz-val').textContent = FarCore.tzLabel(user.familyTimezone || 'Asia/Dhaka');
  $('s-notif-val').textContent = settings.notificationsEnabled ? 'On' : 'Off';
  $<HTMLInputElement>('notif-toggle').checked = settings.notificationsEnabled;
  $<HTMLInputElement>('reminder-time-input').value = settings.reminderTime || '09:00';
  $('about-contacts').textContent = String(store.getContacts().length);
  $('about-history').textContent = String(store.getHistory().length);
  $('about-store').textContent = store.backendKind === 'indexeddb'
    ? 'On this device only' : 'On this device only (basic storage)';
  renderTemplates();
}

/* ---- Templates ---- */
function renderTemplates() {
  $('templates-card').innerHTML = store.getTemplates().map((t, i) => `
    <div class="tpl-item">
      <textarea class="tpl-edit-input" rows="2" aria-label="Message ${i + 1}" data-index="${i}" data-blur="tpl-save">${escapeHtml(t.text)}</textarea>
      <button class="btn-icon danger" data-index="${i}" data-action="tpl-delete" title="Delete" aria-label="Delete message ${i + 1}">${icon('trash', 14)}</button>
    </div>`).join('');
}

onBlur('tpl-save', el => {
  const i = Number(el.dataset.index);
  const templates = store.getTemplates();
  if (!templates[i]) return;
  const next = (el as HTMLTextAreaElement).value.trim() || templates[i].text;
  if (next === templates[i].text) return;
  templates[i].text = next;
  store.setTemplates(templates);
  showToast('Message saved', 'success');
});

onAction('tpl-add', () => {
  store.setTemplates([...store.getTemplates(), { id: 't_' + Date.now(), text: 'New message — tap to edit', category: 'general' }]);
  renderTemplates();
  showToast('Template added', 'success');
});

onAction('tpl-delete', el => {
  const templates = store.getTemplates();
  if (templates.length <= 1) { showToast('Keep at least one template', 'error'); return; }
  const [removed] = templates.splice(Number(el.dataset.index), 1);
  store.setTemplates(templates);
  // Contacts that used it go back to the first message
  const contacts = store.getContacts();
  if (contacts.some(c => c.defaultTemplateId === removed.id)) {
    store.setContacts(contacts.map(c => (c.defaultTemplateId === removed.id ? { ...c, defaultTemplateId: undefined } : c)));
  }
  renderTemplates();
  showToast('Template removed', 'default');
});

/* ---- Profile and timezones ---- */
onAction('set-profile', () => {
  $<HTMLInputElement>('p-name').value = store.getUser().name || '';
  openSheet('profile-sheet-overlay');
});
onAction('set-profile-save', () => {
  const name = val('p-name').trim();
  if (!name) { showToast('Name cannot be empty', 'error'); return; }
  store.setUser({ name });
  closeSheet('profile-sheet-overlay');
  renderSettings();
  showToast('Name updated', 'success');
});

onAction('set-tz', () => {
  $('tz-my-wrap').innerHTML = tzSelect('tz-my', store.tz());
  $('tz-fam-wrap').innerHTML = tzSelect('tz-fam', store.getUser().familyTimezone || 'Asia/Dhaka');
  openSheet('tz-sheet-overlay');
});
onAction('set-tz-save', () => {
  store.setUser({ myTimezone: val('tz-my'), familyTimezone: val('tz-fam') });
  closeSheet('tz-sheet-overlay');
  renderSettings();
  showToast('Timezones saved', 'success');
});

/* ---- Reminders ---- */
onChange('set-notif', el => {
  const cb = el as HTMLInputElement;
  if (!cb.checked) {
    store.setSettings({ notificationsEnabled: false });
    scheduleReminder();
    $('s-notif-val').textContent = 'Off';
    showToast('Reminders off', 'default');
    return;
  }
  if (!('Notification' in window)) {
    cb.checked = false;
    showToast('This browser does not support reminders', 'error');
    return;
  }
  Notification.requestPermission().then(perm => {
    if (perm === 'granted') {
      store.setSettings({ notificationsEnabled: true });
      $('s-notif-val').textContent = 'On';
      scheduleReminder();
      showToast('Reminders on', 'success');
    } else {
      cb.checked = false;
      showToast('Permission denied by browser', 'error');
    }
  });
});

onChange('set-time', el => {
  store.setSettings({ reminderTime: (el as HTMLInputElement).value });
  if (store.getSettings().notificationsEnabled) scheduleReminder();
  showToast('Reminder time saved', 'success');
});

/* ---- Export / import ---- */
onAction('set-export', () => {
  const blob = new Blob([store.exportData()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'farcare-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup downloaded', 'success');
});

onAction('set-import-pick', () => $('import-file').click());

// Step 1: read and check the file, then ask before replacing anything
onChange('set-import', el => {
  const input = el as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  file.text().then(text => {
    input.value = '';
    try {
      pendingImport = store.parseBackup(text);
    } catch (err) {
      pendingImport = null;
      const msg = err instanceof SyntaxError || !(err as Error)?.message ? 'That file is not a FarCare backup' : (err as Error).message;
      showToast(msg === 'Not a FarCare backup' ? 'That file is not a FarCare backup' : msg, 'error');
      return;
    }
    const d = pendingImport;
    const n = (arr: unknown[] | undefined, word: string) => (arr ? `${arr.length} ${word}${arr.length === 1 ? '' : 's'}` : null);
    const parts = [n(d.contacts, 'contact'), n(d.history, 'check-in'), n(d.templates, 'message')].filter(Boolean);
    $('import-summary').textContent =
      `This backup has ${parts.join(', ') || 'your profile and settings'}. ` +
      'It will replace what is on this device now.' +
      (d.skipped ? ` ${d.skipped} damaged item${d.skipped === 1 ? '' : 's'} will be skipped.` : '');
    openSheet('import-sheet-overlay');
  });
});

// Step 2: the user confirmed
onAction('set-import-confirm', () => {
  if (!pendingImport) return;
  store.applyBackup(pendingImport);
  pendingImport = null;
  closeSheet('import-sheet-overlay');
  renderSettings();
  showToast('Backup restored', 'success');
});

/* ---- Reset ---- */
onAction('set-reset-open', () => openSheet('reset-sheet-overlay'));
onAction('set-reset', () => {
  closeSheet('reset-sheet-overlay');
  store.resetAll().then(() => {
    showToast('All data cleared', 'default');
    navigate('/');
  });
});
