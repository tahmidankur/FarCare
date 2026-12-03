/* =========================================================
   FarCore: pure logic with no DOM or storage access.
   ========================================================= */

export type Method = 'whatsapp' | 'email' | 'share';

export interface User {
  name: string;
  myTimezone: string;
  familyTimezone: string;
}

export interface Contact {
  id: string;
  name: string;
  relationship: string;
  timezone: string;
  preferredMethod: 'whatsapp' | 'email';
  phone: string;
  email: string;
  /** Template used first when checking in with this person */
  defaultTemplateId?: string;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  contactId: string;
  contactName: string;
  message: string;
  method: Method;
  /** "pending" until the user says it was sent. Older entries have none. */
  status?: 'pending' | 'sent';
}

export interface Template {
  id: string;
  text: string;
  category: string;
}

export interface Settings {
  reminderTime: string;
  notificationsEnabled: boolean;
  theme: 'light';
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export const DEFAULT_TZ = 'America/Toronto';

/* ---------------- Timezones ---------------- */

export function isValidTimezone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; }
  catch { return false; }
}

/** The device's own timezone, e.g. "America/Vancouver" */
export function detectTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidTimezone(tz) ? tz : DEFAULT_TZ;
  } catch { return DEFAULT_TZ; }
}

const RENAMED: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv', 'America/Godthab': 'America/Nuuk',
  'Atlantic/Faeroe': 'Atlantic/Faroe', 'Pacific/Truk': 'Pacific/Chuuk',
  'Pacific/Ponape': 'Pacific/Pohnpei', 'Pacific/Enderbury': 'Pacific/Kanton',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
};

/** Every IANA zone the browser knows (418 or so), with a short fallback list */
export function allTimezones(): string[] {
  let list: string[] = [];
  try {
    const intl = Intl as typeof Intl & { supportedValuesOf?: (k: string) => string[] };
    if (intl.supportedValuesOf) list = intl.supportedValuesOf('timeZone');
  } catch { /* old browser */ }
  if (!list.length) {
    list = ['America/Vancouver', 'America/Edmonton', 'America/Toronto', 'America/Halifax',
      'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London',
      'Europe/Paris', 'Asia/Dhaka', 'Asia/Kolkata', 'Asia/Karachi', 'Asia/Dubai',
      'Asia/Singapore', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland'];
  }
  // Browsers list some zones under old names (Asia/Calcutta). Show the
  // current name where the browser understands it.
  list = list.map(tz => (RENAMED[tz] && isValidTimezone(RENAMED[tz]) ? RENAMED[tz] : tz));
  // Some browsers leave UTC out of the list
  if (!list.includes('UTC')) list = [...list, 'UTC'];
  return [...new Set(list)];
}

/** "UTC+5:30" for a zone right now */
export function utcOffsetLabel(tz: string, now: number = Date.now()): string {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
      .formatToParts(now).find(p => p.type === 'timeZoneName');
    const v = part ? part.value.replace('GMT', 'UTC') : 'UTC';
    // "UTC+05:45" -> "UTC+5:45", "UTC-03:00" -> "UTC-3"
    return v === 'UTC' ? 'UTC+0' : v.replace(/:00$/, '').replace(/([+-])0(\d)/, '$1$2');
  } catch { return ''; }
}

/** "Asia/Ho_Chi_Minh" -> "Ho Chi Minh" */
export function tzCity(tz: string): string {
  const last = String(tz).split('/').pop() || '';
  return last.replace(/_/g, ' ');
}

/** Friendly label: "Dhaka (UTC+6)" */
export function tzLabel(tz: string, now?: number): string {
  if (!tz) return '';
  const off = utcOffsetLabel(tz, now);
  return off ? `${tzCity(tz)} (${off})` : tzCity(tz);
}

/** "Asia/Dhaka" -> "Asia" */
export function tzRegion(tz: string): string {
  const i = String(tz).indexOf('/');
  return i > 0 ? tz.slice(0, i) : 'Other';
}

/* ---------------- Calendar days ---------------- */

/** The calendar date ("2026-03-09") of a moment, in a given timezone */
export function dateKey(ts: number, tz: string): string {
  const zone = isValidTimezone(tz) ? tz : undefined;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(ts));
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const keyToUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

/** Step a "YYYY-MM-DD" key by whole calendar days. Works in UTC, so a
    daylight-saving change can never skip or repeat a day. */
export function addDays(key: string, n: number): string {
  return new Date(keyToUtc(key) + n * 86400000).toISOString().slice(0, 10);
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((keyToUtc(toKey) - keyToUtc(fromKey)) / 86400000);
}

/** Hour of the day (0–23) in a timezone */
export function hourIn(tz: string, now: number = Date.now()): number {
  const h = new Intl.DateTimeFormat('en-US', {
    timeZone: isValidTimezone(tz) ? tz : undefined, hour: 'numeric', hourCycle: 'h23',
  }).format(now);
  return Number(h);
}

/* ---------------- History ---------------- */

/** An entry counts once it has been sent. Older entries have no status. */
export function counts(entry: Pick<HistoryEntry, 'status'> | null | undefined): boolean {
  return !!entry && entry.status !== 'pending';
}

type Stamped = Pick<HistoryEntry, 'timestamp'> & Partial<Pick<HistoryEntry, 'status'>>;

/** Consecutive days with a check-in, counting back from today
    (or from yesterday, if there is none yet today) */
export function streak(history: Stamped[], tz: string, now: number = Date.now()): number {
  const days = new Set((history || []).filter(counts).map(h => dateKey(h.timestamp, tz)));
  if (!days.size) return 0;
  let cur = dateKey(now, tz);
  if (!days.has(cur)) cur = addDays(cur, -1);
  let n = 0;
  while (days.has(cur)) { n++; cur = addDays(cur, -1); }
  return n;
}

/** Calendar days since the latest check-in (0 = today, 1 = yesterday) */
export function daysSinceLast(history: Stamped[], tz: string, now: number = Date.now()): number | null {
  const sent = (history || []).filter(counts);
  if (!sent.length) return null;
  const latest = Math.max(...sent.map(h => h.timestamp));
  return daysBetween(dateKey(latest, tz), dateKey(now, tz));
}

/** "Today", "Yesterday" or null for a history entry's day */
export function relativeDayLabel(ts: number, tz: string, now: number = Date.now()): string | null {
  const k = dateKey(ts, tz);
  const today = dateKey(now, tz);
  if (k === today) return 'Today';
  if (k === addDays(today, -1)) return 'Yesterday';
  return null;
}

/** Should the dashboard nag? Not straight after midnight: if the last
    check-in was yesterday, wait until the reminder time has passed today. */
export function shouldShowMissedBanner(days: number | null, tz: string, reminderTime = '09:00', now: number = Date.now()): boolean {
  if (days === null || days < 1) return false;
  if (days >= 2) return true;
  const remindHour = Number(String(reminderTime).split(':')[0]) || 9;
  return hourIn(tz, now) >= remindHour;
}

/* ---------------- Contacts ---------------- */

/** Normalise a WhatsApp number to E.164 ("+8801712345678"). */
export function normalizePhone(input: unknown): Result<string> {
  let s = String(input || '').trim();
  if (!s) return { ok: false, error: 'Please enter their WhatsApp number' };
  if (/[^\d\s()+.-]/.test(s)) {
    return { ok: false, error: 'Use digits only, like +880 1712 345678' };
  }
  s = s.replace(/[\s().-]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (!s.startsWith('+')) {
    return { ok: false, error: 'Start with + and the country code, like +880 1712 345678' };
  }
  if (s.indexOf('+', 1) !== -1) return { ok: false, error: 'That number has a stray +' };
  const digits = s.slice(1);
  if (digits.startsWith('0')) {
    return { ok: false, error: 'Country codes never start with 0. Drop the 0 after the +' };
  }
  if (digits.length < 7 || digits.length > 15) {
    return { ok: false, error: 'That number looks too ' + (digits.length < 7 ? 'short' : 'long') };
  }
  return { ok: true, value: '+' + digits };
}

/** "+8801712345678" -> "+880 1712 345 678" (display only) */
export function formatPhone(e164: unknown): string {
  const d = String(e164 || '').replace(/\D/g, '');
  if (!d) return '';
  return '+' + d.replace(/^(\d{1,3})(\d{3,4})(\d{3})(\d+)$/, '$1 $2 $3 $4');
}

export function validateEmail(input: unknown): Result<string> {
  const s = String(input || '').trim();
  if (!s) return { ok: false, error: 'Please enter their email address' };
  if (!/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(s)) {
    return { ok: false, error: "That email address doesn't look right" };
  }
  return { ok: true, value: s };
}

export type ContactInput = Omit<Contact, 'id' | 'preferredMethod'> & { preferredMethod: string };

/** Everything a contact needs before it can be saved */
export function validateContact(c: ContactInput): Result<Omit<Contact, 'id'>> {
  if (!String(c.name || '').trim()) return { ok: false, error: 'Please enter a name' };
  if (!isValidTimezone(c.timezone)) return { ok: false, error: 'Please pick their timezone' };
  const base = {
    name: c.name.trim(),
    relationship: String(c.relationship || '').trim(),
    timezone: c.timezone,
    ...(c.defaultTemplateId ? { defaultTemplateId: c.defaultTemplateId } : {}),
  };
  if (c.preferredMethod === 'email') {
    const e = validateEmail(c.email);
    if (!e.ok) return e;
    const p = c.phone ? normalizePhone(c.phone) : null;
    return { ok: true, value: { ...base, preferredMethod: 'email', email: e.value, phone: p && p.ok ? p.value : '' } };
  }
  const p = normalizePhone(c.phone);
  if (!p.ok) return p;
  const e = c.email ? validateEmail(c.email) : null;
  return { ok: true, value: { ...base, preferredMethod: 'whatsapp', phone: p.value, email: e && e.ok ? e.value : '' } };
}

/* ---------------- Messages ---------------- */

/** Fill {name}, {me} and {myTime} in a template. Unknown words stay as they are. */
export function fillTemplate(text: string, vars: { name?: string; me?: string; myTime?: string }): string {
  return String(text).replace(/\{(name|me|myTime)\}/g, (whole, key: 'name' | 'me' | 'myTime') =>
    vars[key] ? vars[key] as string : whole);
}

/** The template to start a check-in with: the contact's own, else the first */
export function defaultTemplateFor(contact: Pick<Contact, 'defaultTemplateId'> | null, templates: Template[]): number {
  const i = contact?.defaultTemplateId ? templates.findIndex(t => t.id === contact.defaultTemplateId) : -1;
  return i >= 0 ? i : 0;
}

/* ---------------- Sending ---------------- */

/** The link that opens WhatsApp or the mail app */
export function buildSendUrl(method: Method, contact: Pick<Contact, 'phone' | 'email'> | null, message: string): Result<string> & { url?: string } {
  const body = encodeURIComponent(message || '');
  if (method === 'email') {
    const e = validateEmail(contact && contact.email);
    if (!e.ok) return { ok: false, error: 'No valid email address saved' };
    // Encode the address itself so ? or & can't break the link
    const to = e.value.split('@').map(encodeURIComponent).join('@');
    const url = `mailto:${to}?subject=${encodeURIComponent('FarCare Check-In')}&body=${body}`;
    return { ok: true, value: url, url };
  }
  const p = normalizePhone(contact && contact.phone);
  if (!p.ok) return { ok: false, error: 'No valid WhatsApp number saved' };
  const url = `https://wa.me/${p.value.slice(1)}?text=${body}`;
  return { ok: true, value: url, url };
}

/** A soft note about the other person's local time */
export function familyTimeHint(tz: string, now: number = Date.now()): string {
  const h = hourIn(tz, now);
  if (h >= 23 || h < 6) return "Probably asleep. They'll see it in the morning.";
  if (h < 8) return 'Early morning for them.';
  if (h >= 21) return 'Getting late for them.';
  return '';
}

/* ---------------- Backup ---------------- */

export const DEFAULT_TEMPLATES: readonly Template[] = Object.freeze([
  { id: 't1', text: "I'm okay! Everything is fine. Don't worry about me", category: 'general' },
  { id: 't2', text: "Busy with class/work but safe. I'll call you later!", category: 'general' },
  { id: 't3', text: 'I reached home safely', category: 'arrival' },
  { id: 't4', text: 'Good morning! Doing well today', category: 'morning' },
  { id: 't5', text: 'Goodnight! Love you lots', category: 'night' },
  { id: 't6', text: "Everything is fine. I'll call when I'm free", category: 'general' },
]);

export interface Backup {
  user?: User;
  contacts?: Contact[];
  history?: HistoryEntry[];
  templates?: Template[];
  settings?: Settings;
  skipped: number;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Check a parsed backup and return a cleaned copy, dropping any item with
    the wrong shape. Throws when the file can't be used at all. */
export function sanitizeBackup(d: unknown): Backup {
  if (!isObj(d) || !d.farcare_version) throw new Error('Not a FarCare backup');
  for (const key of ['contacts', 'history', 'templates']) {
    if (d[key] !== undefined && !Array.isArray(d[key])) throw new Error('Bad ' + key);
  }
  const out: Backup = { skipped: 0 };

  if (isObj(d.user)) {
    out.user = {
      name: str(d.user.name, 80),
      myTimezone: isValidTimezone(d.user.myTimezone) ? d.user.myTimezone : detectTimezone(),
      familyTimezone: isValidTimezone(d.user.familyTimezone) ? d.user.familyTimezone : 'Asia/Dhaka',
    };
  }

  if (Array.isArray(d.contacts)) {
    out.contacts = [];
    for (const c of d.contacts as unknown[]) {
      if (!isObj(c) || !str(c.name) || !str(c.id)) { out.skipped++; continue; }
      out.contacts.push({
        id: str(c.id, 64), name: str(c.name, 80), relationship: str(c.relationship, 80),
        timezone: isValidTimezone(c.timezone) ? c.timezone : 'Asia/Dhaka',
        preferredMethod: c.preferredMethod === 'email' ? 'email' : 'whatsapp',
        phone: str(c.phone, 32), email: str(c.email, 254),
        ...(str(c.defaultTemplateId, 64) ? { defaultTemplateId: str(c.defaultTemplateId, 64) } : {}),
      });
    }
  }

  if (Array.isArray(d.history)) {
    out.history = [];
    for (const h of d.history as unknown[]) {
      if (!isObj(h) || typeof h.timestamp !== 'number' || !Number.isFinite(h.timestamp) || h.timestamp <= 0) {
        out.skipped++; continue;
      }
      const method: Method = h.method === 'email' ? 'email' : h.method === 'share' ? 'share' : 'whatsapp';
      out.history.push({
        id: str(h.id, 64) || 'h_' + h.timestamp, timestamp: h.timestamp,
        contactId: str(h.contactId, 64), contactName: str(h.contactName, 80) || 'Contact',
        message: str(h.message, 1000), method,
        ...(h.status === 'pending' ? { status: 'pending' as const } : {}),
      });
    }
    out.history.sort((a, b) => b.timestamp - a.timestamp);
  }

  if (Array.isArray(d.templates)) {
    const templates: Template[] = [];
    for (const t of d.templates as unknown[]) {
      if (!isObj(t) || !str(t.text).trim()) { out.skipped++; continue; }
      templates.push({ id: str(t.id, 64) || 't_' + templates.length, text: str(t.text, 1000), category: str(t.category, 32) || 'general' });
    }
    // The check-in sheet needs at least one message
    if (!templates.length) throw new Error('A backup needs at least one message template');
    out.templates = templates;
  }

  if (isObj(d.settings)) {
    const rt = d.settings.reminderTime;
    out.settings = {
      reminderTime: typeof rt === 'string' && /^\d{2}:\d{2}$/.test(rt) ? rt : '09:00',
      notificationsEnabled: d.settings.notificationsEnabled === true,
      theme: 'light',
    };
  }
  return out;
}
