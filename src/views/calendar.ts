/* Calendar: stats, the month grid, and every sent check-in by day */
import * as FarCore from '../core';
import type { HistoryEntry } from '../core';
import { store } from '../app';
import type { View } from '../router';
import {
  $, avatarColor, closeSheet, escapeHtml, icon, initials, methodLabel, monthGridHtml,
  onAction, openSheet, resumePendingCheckin, showToast, timeAgo,
} from '../ui';

let monthOffset = 0;

export function calendarView(): View {
  monthOffset = 0;
  return {
    title: 'Calendar',
    html: () => `
  <header class="page-header page">
    <div class="title-block">
      <h1>Calendar</h1>
      <div class="subtitle" id="hist-count">—</div>
    </div>
    <div class="header-action" id="clear-btn-wrap" style="display:none">
      <button class="btn btn-danger btn-sm" data-action="cal-clear-open">Clear All</button>
    </div>
  </header>

  <div id="stats-row" class="stats-row" style="display:none">
    <div class="stat"><b id="stat-total">0</b><span>Check-ins</span></div>
    <div class="stat hot"><b id="stat-streak">0</b><span>Day streak</span></div>
    <div class="stat"><b id="stat-contacts">0</b><span>People</span></div>
  </div>

  <section class="month" id="hist-month" style="display:none" aria-label="Calendar">
    <div id="hist-month-grid"></div>
    <div class="month-nav">
      <button class="btn btn-soft btn-sm" type="button" id="m-prev" data-action="cal-prev">&larr; Earlier</button>
      <button class="btn btn-soft btn-sm" type="button" id="m-next" data-action="cal-next">Later &rarr;</button>
    </div>
  </section>

  <div id="history-list"></div>`,

    sheets: () => `
<div id="clear-sheet-overlay" class="sheet-overlay" style="display:none" role="dialog" aria-modal="true" aria-labelledby="clear-title">
  <div class="sheet">
    <div class="sheet-handle"></div>
    <div style="text-align:center; padding:8px 0 22px">
      <div class="big-icon big-icon--danger" data-icon="trash" data-size="28"></div>
      <h2 id="clear-title">Clear all history?</h2>
      <p class="sheet-sub" style="margin-top:6px">This removes all check-in records permanently.<br>Your contacts and templates are kept.</p>
    </div>
    <button class="btn btn-danger btn-full" data-action="cal-clear">Yes, Clear History</button>
    <button class="btn btn-soft btn-full mt-8" data-action="close-sheet" data-sheet="clear-sheet-overlay">Cancel</button>
  </div>
</div>`,

    mount() {
      renderHistory();
      resumePendingCheckin(renderHistory);
    },
    refresh: renderHistory,
  };
}

/** The header names the span the record covers, like guide words in a diary */
function spanLabel(history: HistoryEntry[], tz: string): string {
  if (!history.length) return 'No check-ins yet';
  const ts = history.map(h => h.timestamp);
  const fmt = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: tz, month: 'short', day: 'numeric' });
  const first = fmt(Math.min(...ts)), last = fmt(Math.max(...ts));
  const n = history.length + ' check-in' + (history.length !== 1 ? 's' : '');
  return first === last ? `${n} · ${first}` : `${n} · ${first} – ${last}`;
}

function renderMonth(tz: string) {
  $('hist-month').style.display = '';
  const [ty, tm] = FarCore.dateKey(Date.now(), tz).split('-').map(Number);
  const d = new Date(Date.UTC(ty, tm - 1 + monthOffset, 1));
  $('hist-month-grid').innerHTML =
    monthGridHtml(store.getHistory(), tz, { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 });
  $<HTMLButtonElement>('m-next').disabled = monthOffset >= 0;
}

onAction('cal-prev', () => { monthOffset--; renderHistory(); });
onAction('cal-next', () => { if (monthOffset < 0) { monthOffset++; renderHistory(); } });

function renderHistory() {
  const listEl = document.getElementById('history-list');
  if (!listEl) return;
  // Only check-ins the user confirmed were sent
  const history = store.getSentHistory();
  const tz = store.tz();
  $('hist-count').textContent = spanLabel(history, tz);

  if (!history.length) {
    $('stats-row').style.display = 'none';
    $('hist-month').style.display = 'none';
    $('clear-btn-wrap').style.display = 'none';
    listEl.innerHTML = `
      <div class="empty-state">
        <div class="es-icon">${icon('list', 48)}</div>
        <h3>No history yet</h3>
        <p>Every check-in you send will appear here. Tap the “I’m okay” button on the Today screen.</p>
        <a href="/" data-link class="btn btn-primary">Go to Today</a>
      </div>`;
    return;
  }

  $('stats-row').style.display = '';
  $('clear-btn-wrap').style.display = '';
  $('stat-total').textContent = String(history.length);
  $('stat-streak').textContent = String(store.getStreak());
  $('stat-contacts').textContent = String(new Set(history.map(h => h.contactId || h.contactName)).size);
  renderMonth(tz);

  // Group by calendar day in the profile timezone (not the device clock),
  // so a trip or a daylight-saving change doesn't move entries between days
  const groups: Record<string, HistoryEntry[]> = {};
  [...history].sort((a, b) => b.timestamp - a.timestamp).forEach(h => {
    (groups[FarCore.dateKey(h.timestamp, tz)] ||= []).push(h);
  });

  listEl.innerHTML = Object.values(groups).map(items => {
    const label = FarCore.relativeDayLabel(items[0].timestamp, tz) ||
      new Date(items[0].timestamp).toLocaleDateString('en-CA', { timeZone: tz, weekday: 'long', month: 'long', day: 'numeric' });
    const rows = items.map(h => `
      <div class="history-item">
        <div class="avatar avatar-md ${avatarColor(h.contactName)}">${escapeHtml(initials(h.contactName))}</div>
        <div class="hi-body">
          <div class="hi-meta">
            <span class="hi-name">${escapeHtml(h.contactName)}</span>
            <span class="hi-method">${methodLabel(h.method)}</span>
            <span class="hi-time">${timeAgo(h.timestamp)}</span>
          </div>
          <div class="hi-msg">${escapeHtml(h.message)}</div>
        </div>
      </div>`).join('');
    return `<div class="history-date-group"><div class="history-date-label">${escapeHtml(label)}</div>${rows}</div>`;
  }).join('');
}

onAction('cal-clear-open', () => openSheet('clear-sheet-overlay'));
onAction('cal-clear', () => {
  store.clearHistory();
  closeSheet('clear-sheet-overlay');
  showToast('History cleared', 'default');
  renderHistory();
});
