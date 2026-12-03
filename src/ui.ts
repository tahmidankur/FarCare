/* =========================================================
   Shared UI: icons, toasts, sheets, pickers, the send flow.
   No inline event handlers anywhere: elements carry
   data-action / data-change / data-blur, and one listener per
   event type calls the handler registered under that name.
   ========================================================= */
import * as FarCore from './core';
import type { HistoryEntry, Method, Contact } from './core';
import { store } from './app';

/* ---------------- Delegated events ---------------- */

type Handler = (el: HTMLElement, e: Event) => void;
const handlers: Record<'click' | 'change' | 'blur', Map<string, Handler>> = {
  click: new Map(), change: new Map(), blur: new Map(),
};

/** Register what happens when an element with data-action="name" is clicked */
export function onAction(name: string, fn: Handler): void { handlers.click.set(name, fn); }
/** data-change="name" on inputs and selects */
export function onChange(name: string, fn: Handler): void { handlers.change.set(name, fn); }
/** data-blur="name": runs when the element loses focus */
export function onBlur(name: string, fn: Handler): void { handlers.blur.set(name, fn); }

export function installEventDelegation(): void {
  document.addEventListener('click', e => {
    const target = e.target as HTMLElement;
    const el = target.closest<HTMLElement>('[data-action]');
    if (el && !(el as HTMLButtonElement).disabled) {
      const fn = handlers.click.get(el.dataset.action!);
      if (fn) { fn(el, e); return; }
    }
    // Tapping the dimmed backdrop closes a sheet (except onboarding)
    if (target.classList.contains('sheet-overlay') && target.id !== 'onboarding-overlay') {
      closeSheet(target.id);
    }
  });
  document.addEventListener('change', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-change]');
    if (el) handlers.change.get(el.dataset.change!)?.(el, e);
  });
  document.addEventListener('focusout', e => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-blur]');
    if (el) handlers.blur.get(el.dataset.blur!)?.(el, e);
  });
  document.addEventListener('input', filterTimezones);
  document.addEventListener('keydown', onKeydown);
}

/* ---------------- DOM helpers ---------------- */

export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error('Missing #' + id);
  return el as T;
}

export const val = (id: string): string => $<HTMLInputElement>(id).value;

/* ---------------- Icons ---------------- */

const ICONS: Record<string, string> = {
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  message: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,6 12,13 2,6"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  home: '<path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z"/><polyline points="9 21 9 12 15 12 15 21"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  chevron: '<path d="M9 18l6-6-6-6"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
};

export function icon(name: string, size: number | string = 18): string {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/** Fill every <span data-icon="..."> inside root */
export function hydrateIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach(el => {
    if (!el.firstElementChild) el.innerHTML = icon(el.dataset.icon!, el.dataset.size || 18);
  });
}

export function methodLabel(method: Method | string): string {
  if (method === 'email') return icon('mail', 13) + ' Email';
  if (method === 'share') return icon('share', 13) + ' Shared';
  return icon('message', 13) + ' WhatsApp';
}

/* ---------------- Text helpers ---------------- */

/** Make text safe to put inside innerHTML */
export function escapeHtml(text: unknown = ''): string {
  return String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Shorten long text and add "…" only when something was cut */
export function shortText(text = '', max = 28): string {
  return text.length > max ? text.slice(0, max).trim() + '…' : text;
}

export function initials(name = ''): string {
  return (name.trim().split(/\s+/).map(w => w[0] || '').join('').toUpperCase() || '?').slice(0, 2);
}

/** Deterministic avatar colour class */
export function avatarColor(name = ''): string {
  const colours = ['av-blue', 'av-green', 'av-warm', 'av-purple', 'av-rose'];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return colours[h % colours.length];
}

/** "2h ago" relative time */
export function timeAgo(ts: number): string {
  const d = Date.now() - ts;
  if (d < 60000) return 'Just now';
  if (d < 3600000) return Math.floor(d / 60000) + 'm ago';
  if (d < 86400000) return Math.floor(d / 3600000) + 'h ago';
  if (d < 172800000) return 'Yesterday';
  return Math.floor(d / 86400000) + ' days ago';
}

/* ---------------- Toast ---------------- */

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(msg: string, type: 'default' | 'success' | 'error' = 'default'): void {
  let el = document.getElementById('fc-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fc-toast';
    el.className = 'fc-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = 'fc-toast fc-toast--' + type + ' show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el!.classList.remove('show'), 2800);
}

/* ---------------- Sheets ---------------- */

let lastFocused: Element | null = null;

function focusableIn(el: HTMLElement): HTMLElement[] {
  return [...el.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex="0"]')]
    .filter(f => f.offsetParent !== null);
}

/** Hide the page behind an open sheet from screen readers and the keyboard */
function setBackgroundInert(on: boolean): void {
  const app = document.querySelector('.app');
  if (!app) return;
  if (on) app.setAttribute('inert', ''); else app.removeAttribute('inert');
}

/** Open a bottom sheet and move keyboard focus into it */
export function openSheet(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  lastFocused = document.activeElement;
  el.style.display = 'flex';
  setBackgroundInert(true);
  requestAnimationFrame(() => {
    el.classList.add('open');
    focusableIn(el)[0]?.focus();
  });
}

/** Close a bottom sheet and put focus back where it was */
export function closeSheet(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('open');
  if (!document.querySelector('.sheet-overlay.open')) setBackgroundInert(false);
  setTimeout(() => { if (!el.classList.contains('open')) el.style.display = 'none'; }, 300);
  if (lastFocused instanceof HTMLElement && document.contains(lastFocused)) lastFocused.focus();
}

export function anySheetOpen(): boolean {
  return !!document.querySelector('.sheet-overlay.open');
}

// Any element with data-close="sheet-id" closes that sheet
onAction('close-sheet', el => closeSheet(el.dataset.sheet!));

function onKeydown(e: KeyboardEvent): void {
  const open = [...document.querySelectorAll<HTMLElement>('.sheet-overlay.open')]
    .filter(el => el.style.display !== 'none');
  const sheet = open[open.length - 1];

  // Escape closes the open sheet (onboarding has to be finished, so it stays)
  if (e.key === 'Escape' && sheet && sheet.id !== 'onboarding-overlay') closeSheet(sheet.id);

  // Keep Tab inside the open sheet
  if (e.key === 'Tab' && sheet) {
    const items = focusableIn(sheet);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  // Let Enter and Space press things marked role="button"
  const t = e.target as HTMLElement;
  if ((e.key === 'Enter' || e.key === ' ') && t.matches?.('[role="button"]')) {
    e.preventDefault();
    t.click();
  }
}

/* ---------------- Timezone picker ----------------
   Every zone the browser knows, grouped by region, with a search box. */
export function tzSelect(id: string, selectedValue: string): string {
  const selected = FarCore.isValidTimezone(selectedValue) ? selectedValue : FarCore.detectTimezone();
  const now = Date.now();
  const groups: Record<string, string[]> = {};
  for (const tz of FarCore.allTimezones()) (groups[FarCore.tzRegion(tz)] ||= []).push(tz);
  const opts = Object.keys(groups).sort().map(region => {
    const items = groups[region]
      .map(tz => ({ tz, label: FarCore.tzLabel(tz, now) }))
      .sort((a, b) => a.label.localeCompare(b.label))
      .map(({ tz, label }) =>
        `<option value="${escapeHtml(tz)}" ${tz === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`)
      .join('');
    return `<optgroup label="${escapeHtml(region.replace(/_/g, ' '))}">${items}</optgroup>`;
  }).join('');
  return `<input type="search" class="form-input tz-search" placeholder="Search a city, e.g. Lagos"
            aria-label="Search timezones" data-tz-filter="${escapeHtml(id)}" autocomplete="off">
          <select id="${escapeHtml(id)}" class="form-input form-select">${opts}</select>`;
}

function filterTimezones(e: Event): void {
  const box = (e.target as HTMLElement).closest?.<HTMLInputElement>('[data-tz-filter]');
  if (!box) return;
  const select = document.getElementById(box.dataset.tzFilter!) as HTMLSelectElement | null;
  if (!select) return;
  const q = box.value.trim().toLowerCase();
  let first: HTMLOptionElement | null = null;
  select.querySelectorAll('option').forEach(o => {
    const hay = (o.value.replace(/_/g, ' ') + ' ' + o.textContent).toLowerCase();
    const hit = !q || hay.includes(q);
    o.hidden = !hit;
    if (hit && !first) first = o;
  });
  select.querySelectorAll('optgroup').forEach(g => {
    g.hidden = ![...g.children].some(o => !(o as HTMLOptionElement).hidden);
  });
  const cur = select.selectedOptions[0];
  if (first && (!cur || cur.hidden)) select.value = (first as HTMLOptionElement).value;
}

/* ---------------- Wall calendar pieces ---------------- */

/** The hand-drawn ring that circles today's date once a check-in is sent */
export function markerRing(draw = false): string {
  return `<svg class="marker-ring${draw ? ' draw' : ''}" viewBox="0 0 120 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M62 8 C 96 6, 116 26, 112 52 C 108 80, 78 94, 52 92 C 24 90, 6 72, 8 48 C 10 24, 32 9, 66 11"/>
  </svg>`;
}

/** One month as a calendar grid. Sent days get a ring; a check-in still
    waiting on "Did it send?" gets a dashed ring. Weeks start on Sunday;
    Friday is printed in the accent, as on a Bangladeshi wall calendar. */
export function monthGridHtml(history: HistoryEntry[], tz: string, opts: { year?: number; month?: number; now?: number } = {}): string {
  const now = opts.now ?? Date.now();
  const todayKey = FarCore.dateKey(now, tz);
  const [ty, tm] = todayKey.split('-').map(Number);
  const y = opts.year || ty;
  const m = opts.month || tm;
  const sent = new Set<string>(), pending = new Set<string>();
  for (const h of history) (h.status === 'pending' ? pending : sent).add(FarCore.dateKey(h.timestamp, tz));
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const title = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const pad = (n: number) => String(n).padStart(2, '0');

  let sentCount = 0;
  const cells: string[] = [];
  for (let i = 0; i < lead; i++) cells.push('<div class="mday" aria-hidden="true"></div>');
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${pad(m)}-${pad(d)}`;
    const cls = ['mday'];
    if ((lead + d - 1) % 7 === 5) cls.push('fri');
    if (key > todayKey) cls.push('future');
    if (key === todayKey) cls.push('today');
    let label = '';
    if (sent.has(key)) { cls.push('sent'); label = ', checked in'; sentCount++; }
    else if (pending.has(key)) { cls.push('pending'); label = ', waiting to confirm'; }
    if (key === todayKey) label += ', today';
    cells.push(`<div class="${cls.join(' ')}" role="gridcell" aria-label="${d}${label}">${d}</div>`);
  }
  const wd = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
    .map((l, i) => `<div class="wd${i === 5 ? ' fri' : ''}" aria-hidden="true">${l}</div>`).join('');
  return `
    <div class="month-head"><span>${escapeHtml(title)}</span>
      <span class="count">${sentCount} day${sentCount === 1 ? '' : 's'} checked in</span></div>
    <div class="month-grid" role="grid" aria-label="${escapeHtml(title)}">${wd}${cells.join('')}</div>
    <div class="month-key"><span><i class="k-sent"></i>Sent</span><span><i class="k-pending"></i>Waiting</span><span><i class="k-today"></i>Today</span></div>`;
}

/* ---------------- Sending a check-in ----------------
   1. Open WhatsApp, email or the share sheet with the message
   2. Save the check-in as "pending"
   3. Ask "Did it send?" so history only counts real sends */

export const canShare = (): boolean => typeof navigator !== 'undefined' && typeof navigator.share === 'function';

export function sendCheckin(contact: Contact, message: string, method: Method, onDone?: () => void): boolean {
  if (method === 'share') {
    if (!canShare()) { showToast("This device can't share to other apps", 'error'); return false; }
    const entry = store.addHistory({ contactId: contact.id, contactName: contact.name, message, method, status: 'pending' });
    // Must be called straight from the tap, so no awaits before this
    navigator.share({ text: message }).then(
      () => askDidItSend(entry, onDone),
      (err: unknown) => {
        store.deleteHistory(entry.id);
        if ((err as Error)?.name !== 'AbortError') showToast("Couldn't open the share sheet", 'error');
        onDone?.();
      },
    );
    return true;
  }

  const link = FarCore.buildSendUrl(method, contact, message);
  if (!link.ok) { showToast(link.error, 'error'); return false; }
  const entry = store.addHistory({ contactId: contact.id, contactName: contact.name, message, method, status: 'pending' });
  if (method === 'email') window.location.href = link.value;
  else window.open(link.value, '_blank', 'noopener');
  askDidItSend(entry, onDone);
  return true;
}

let sentCheckDone: (() => void) | undefined;
let sentCheckEntry: HistoryEntry | null = null;

onAction('sent-yes', () => answerSent(true));
onAction('sent-no', () => answerSent(false));

function answerSent(yes: boolean): void {
  if (!sentCheckEntry) return;
  if (yes) {
    store.updateHistory(sentCheckEntry.id, { status: 'sent' });
    showToast('Check-in saved', 'success');
  } else {
    store.deleteHistory(sentCheckEntry.id);
    showToast('Not counted. Try again when you are ready.', 'default');
  }
  sentCheckEntry = null;
  closeSheet('sent-check-overlay');
  sentCheckDone?.();
}

export function askDidItSend(entry: HistoryEntry, onDone?: () => void): void {
  let el = document.getElementById('sent-check-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sent-check-overlay';
    el.className = 'sheet-overlay';
    el.style.display = 'none';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'sent-check-title');
    el.innerHTML = `
      <div class="sheet">
        <div class="sheet-handle"></div>
        <h2 id="sent-check-title">Did your message send?</h2>
        <p class="sheet-sub" id="sent-check-sub"></p>
        <button class="btn btn-safe btn-full" data-action="sent-yes">Yes, it sent</button>
        <button class="btn btn-soft btn-full mt-8" data-action="sent-no">Not yet</button>
      </div>`;
    document.body.appendChild(el);
  }
  const app = entry.method === 'email' ? 'your email app' : entry.method === 'share' ? 'the app you picked' : 'WhatsApp';
  $('sent-check-sub').textContent =
    `We opened ${app} with your message to ${entry.contactName}. It only counts once you've tapped Send there.`;
  sentCheckEntry = entry;
  sentCheckDone = onDone;
  openSheet('sent-check-overlay');
}

/** If the app was closed before answering, ask on the next visit */
export function resumePendingCheckin(onDone?: () => void): void {
  const pending = store.getPendingCheckin();
  if (pending && !sentCheckEntry) askDidItSend(pending, onDone);
}

/* ---------------- Daily reminder ----------------
   Browsers can only run this timer while FarCare is open. */
let reminderTimer: ReturnType<typeof setTimeout> | undefined;

export function scheduleReminder(): void {
  clearTimeout(reminderTimer);
  const settings = store.getSettings();
  if (!settings.notificationsEnabled || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const [h, m] = (settings.reminderTime || '09:00').split(':').map(Number);
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
  if (next <= now) next.setDate(next.getDate() + 1);

  reminderTimer = setTimeout(() => {
    // No reminder needed if you already checked in today
    if (store.getDaysSinceLast() !== 0) showReminder();
    scheduleReminder();
  }, next.getTime() - now.getTime());
}

function showReminder(): void {
  const user = store.getUser();
  const title = 'FarCare';
  const options: NotificationOptions = {
    body: `Hey ${user.name || 'there'}! Time to check in with your family.`,
    icon: '/icons/icon-192-v2.png',
    tag: 'farcare-reminder',
  };
  // Android only shows notifications through the service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(reg => reg.showNotification(title, options));
  } else {
    new Notification(title, options);
  }
}
