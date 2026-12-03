/* =========================================================
   Storage: the app's data, kept in memory and saved to
   IndexedDB (Dexie) in the background.

   Every read is synchronous (from memory), so screens stay
   simple. Every write updates memory at once and is queued to
   the database in order. If a save fails the user is told.

   IndexedDB saves finish after the page may already be gone
   (closing the app right after a change). So every change is
   also written at once to a small journal in localStorage, and
   the next start replays it if the database save never landed.

   On first start after the update, data saved by older
   versions in localStorage is copied in once. The old copy is
   left where it is, untouched.
   ========================================================= */
import Dexie, { type Table } from 'dexie';
import * as FarCore from './core';
import type { Backup, Contact, HistoryEntry, Settings, Template, User } from './core';

/** The localStorage keys used before IndexedDB */
export const LEGACY_KEYS = {
  USER: 'farcare_user',
  CONTACTS: 'farcare_contacts',
  HISTORY: 'farcare_history',
  SETTINGS: 'farcare_settings',
  TEMPLATES: 'farcare_templates',
  ONBOARDED: 'farcare_onboarded',
} as const;

/** Latest state, kept until IndexedDB has saved it */
export const JOURNAL_KEY = 'farcare_unsaved';

interface Snapshot {
  user: Partial<User> | null;
  contacts: Contact[];
  history: HistoryEntry[];
  settings: Settings | null;
  templates: Template[] | null;
  onboarded: boolean;
}

type KvKey = 'user' | 'settings' | 'templates' | 'onboarded' | 'migratedFromLocalStorage';

/** Where the data is actually kept */
export interface Backend {
  readonly kind: 'indexeddb' | 'localstorage';
  load(): Promise<Snapshot>;
  putKv(key: KvKey, value: unknown): Promise<void>;
  putContacts(all: Contact[]): Promise<void>;
  putHistory(entry: HistoryEntry): Promise<void>;
  deleteHistory(id: string): Promise<void>;
  replaceHistory(all: HistoryEntry[]): Promise<void>;
  clearAll(): Promise<void>;
}

/* ---------------- IndexedDB ---------------- */

class FarCareDB extends Dexie {
  kv!: Table<{ key: KvKey; value: unknown }, KvKey>;
  contacts!: Table<Contact, string>;
  history!: Table<HistoryEntry, string>;
  constructor(name = 'farcare') {
    super(name);
    this.version(1).stores({
      kv: 'key',
      contacts: 'id',
      history: 'id, timestamp, contactId',
    });
  }
}

function readLegacy(ls: Storage): Snapshot | null {
  const get = (k: string): unknown => {
    try { return JSON.parse(ls.getItem(k) as string); } catch { return null; }
  };
  const any = Object.values(LEGACY_KEYS).some(k => ls.getItem(k) !== null);
  if (!any) return null;
  const contacts = get(LEGACY_KEYS.CONTACTS);
  const history = get(LEGACY_KEYS.HISTORY);
  const templates = get(LEGACY_KEYS.TEMPLATES);
  return {
    user: (get(LEGACY_KEYS.USER) as Partial<User>) || null,
    contacts: Array.isArray(contacts) ? contacts : [],
    history: Array.isArray(history) ? history : [],
    settings: (get(LEGACY_KEYS.SETTINGS) as Settings) || null,
    templates: Array.isArray(templates) ? templates : null,
    onboarded: !!get(LEGACY_KEYS.ONBOARDED),
  };
}

export class IdbBackend implements Backend {
  readonly kind = 'indexeddb' as const;
  private db: FarCareDB;
  constructor(private legacy: Storage | null, name?: string) {
    this.db = new FarCareDB(name);
  }

  async load(): Promise<Snapshot> {
    await this.db.open();
    await this.migrate();
    const kv = new Map((await this.db.kv.toArray()).map(r => [r.key, r.value]));
    const history = await this.db.history.orderBy('timestamp').reverse().toArray();
    return {
      user: (kv.get('user') as Partial<User>) ?? null,
      contacts: await this.db.contacts.toArray(),
      history,
      settings: (kv.get('settings') as Settings) ?? null,
      templates: (kv.get('templates') as Template[]) ?? null,
      onboarded: kv.get('onboarded') === true,
    };
  }

  /** Copy data from localStorage once. Leaves localStorage as it was. */
  private async migrate(): Promise<void> {
    if (await this.db.kv.get('migratedFromLocalStorage')) return;
    const old = this.legacy ? readLegacy(this.legacy) : null;
    await this.db.transaction('rw', this.db.kv, this.db.contacts, this.db.history, async () => {
      if (old) {
        // Keep ids unique; old data never had duplicates, but be safe
        const contacts = old.contacts.filter(c => c && typeof c.id === 'string');
        const history = old.history.filter(h => h && typeof h.timestamp === 'number')
          .map((h, i) => (h.id ? h : { ...h, id: 'h_' + h.timestamp + '_' + i }));
        await this.db.contacts.bulkPut(contacts);
        await this.db.history.bulkPut(history);
        if (old.user) await this.db.kv.put({ key: 'user', value: old.user });
        if (old.settings) await this.db.kv.put({ key: 'settings', value: old.settings });
        if (old.templates) await this.db.kv.put({ key: 'templates', value: old.templates });
        if (old.onboarded) await this.db.kv.put({ key: 'onboarded', value: true });
      }
      await this.db.kv.put({ key: 'migratedFromLocalStorage', value: Date.now() });
    });
  }

  async putKv(key: KvKey, value: unknown) { await this.db.kv.put({ key, value }); }
  async putContacts(all: Contact[]) {
    await this.db.transaction('rw', this.db.contacts, async () => {
      await this.db.contacts.clear();
      await this.db.contacts.bulkPut(all);
    });
  }
  async putHistory(entry: HistoryEntry) { await this.db.history.put(entry); }
  async deleteHistory(id: string) { await this.db.history.delete(id); }
  async replaceHistory(all: HistoryEntry[]) {
    await this.db.transaction('rw', this.db.history, async () => {
      await this.db.history.clear();
      await this.db.history.bulkPut(all);
    });
  }
  async clearAll() {
    await this.db.transaction('rw', this.db.kv, this.db.contacts, this.db.history, async () => {
      await Promise.all([this.db.kv.clear(), this.db.contacts.clear(), this.db.history.clear()]);
      // Don't copy the old localStorage data back in after a reset
      await this.db.kv.put({ key: 'migratedFromLocalStorage', value: Date.now() });
    });
    if (this.legacy) Object.values(LEGACY_KEYS).forEach(k => this.legacy!.removeItem(k));
  }
}

/* ---------------- localStorage (fallback) ----------------
   Used where IndexedDB is unavailable, such as some private
   browsing modes. Same keys and format as older versions. */
export class LocalStorageBackend implements Backend {
  readonly kind = 'localstorage' as const;
  private history: HistoryEntry[] = [];
  constructor(private ls: Storage) {}

  private set(key: string, value: unknown) {
    this.ls.setItem(key, JSON.stringify(value));
  }
  async load(): Promise<Snapshot> {
    const s = readLegacy(this.ls);
    this.history = s ? [...s.history] : [];
    return s || { user: null, contacts: [], history: [], settings: null, templates: null, onboarded: false };
  }
  async putKv(key: KvKey, value: unknown) {
    const map: Partial<Record<KvKey, string>> = {
      user: LEGACY_KEYS.USER, settings: LEGACY_KEYS.SETTINGS,
      templates: LEGACY_KEYS.TEMPLATES, onboarded: LEGACY_KEYS.ONBOARDED,
    };
    const k = map[key];
    if (k) this.set(k, value);
  }
  async putContacts(all: Contact[]) { this.set(LEGACY_KEYS.CONTACTS, all); }
  async putHistory(entry: HistoryEntry) {
    const i = this.history.findIndex(h => h.id === entry.id);
    if (i >= 0) this.history[i] = entry; else this.history.unshift(entry);
    this.set(LEGACY_KEYS.HISTORY, this.history);
  }
  async deleteHistory(id: string) {
    this.history = this.history.filter(h => h.id !== id);
    this.set(LEGACY_KEYS.HISTORY, this.history);
  }
  async replaceHistory(all: HistoryEntry[]) {
    this.history = [...all];
    this.set(LEGACY_KEYS.HISTORY, this.history);
  }
  async clearAll() { Object.values(LEGACY_KEYS).forEach(k => this.ls.removeItem(k)); }
}

/* ---------------- The store the app uses ---------------- */

const uid = (prefix: string) => prefix + Date.now() + '_' + Math.random().toString(36).slice(2, 6);

export function createStore(
  backend: Backend,
  onSaveError: (err: unknown) => void = () => {},
  journal: Storage | null = null,
) {
  let state: Snapshot = { user: null, contacts: [], history: [], settings: null, templates: null, onboarded: false };
  let queue: Promise<void> = Promise.resolve();
  let pending = 0;
  let failed = false;
  const listeners = new Set<() => void>();

  function writeJournal() {
    if (!journal) return;
    try { journal.setItem(JOURNAL_KEY, JSON.stringify(state)); } catch { /* full or blocked: the database save still runs */ }
  }

  // Saves run one after another, in the order they were made
  function save(task: () => Promise<void>): true {
    writeJournal();
    pending++;
    queue = queue.then(task).catch(err => {
      failed = true;
      console.error('FarCare could not save', err);
      onSaveError(err);
    }).finally(() => {
      // Everything is in the database now, so the journal can go.
      // After a failure it stays, and the next start tries again.
      if (--pending === 0 && !failed && journal) {
        try { journal.removeItem(JOURNAL_KEY); } catch { /* ignore */ }
      }
    });
    listeners.forEach(fn => fn());
    return true;
  }

  /** Changes made just before the page closed, not yet in the database */
  function readJournal(): Snapshot | null {
    if (!journal) return null;
    try {
      const raw = journal.getItem(JOURNAL_KEY);
      if (!raw) return null;
      const j = JSON.parse(raw);
      if (!j || typeof j !== 'object' || !Array.isArray(j.contacts) || !Array.isArray(j.history)) return null;
      return {
        user: j.user ?? null, contacts: j.contacts, history: j.history,
        settings: j.settings ?? null, templates: j.templates ?? null, onboarded: j.onboarded === true,
      };
    } catch { return null; }
  }

  const store = {
    get backendKind() { return backend.kind; },

    /** Load everything into memory. Call once before using the store. */
    async init() {
      state = await backend.load();
      const unsaved = readJournal();
      if (unsaved) {
        state = unsaved;
        const all = state;
        save(async () => {
          await backend.putKv('user', all.user);
          await backend.putKv('settings', all.settings);
          await backend.putKv('templates', all.templates);
          await backend.putKv('onboarded', all.onboarded);
          await backend.putContacts(all.contacts);
          await backend.replaceHistory(all.history);
        });
        await queue;
      }
    },

    /** Resolves when every queued save has finished */
    flush(): Promise<void> { return queue; },

    /** Called after every change (used to tell other open tabs) */
    onChange(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); },

    /* ---- User ---- */
    getUser(): User {
      return {
        name: '',
        myTimezone: FarCore.detectTimezone(),
        familyTimezone: 'Asia/Dhaka',
        ...(state.user && typeof state.user === 'object' ? state.user : {}),
      };
    },
    setUser(data: Partial<User>) {
      state.user = { ...store.getUser(), ...data };
      const value = state.user;
      return save(() => backend.putKv('user', value));
    },
    /** The timezone every "today" is worked out in */
    tz(): string { return store.getUser().myTimezone || FarCore.detectTimezone(); },

    /* ---- Contacts ---- */
    getContacts(): Contact[] { return state.contacts.map(c => ({ ...c })); },
    setContacts(all: Contact[]) {
      state.contacts = all.map(c => ({ ...c }));
      const value = state.contacts;
      return save(() => backend.putContacts(value));
    },
    addContact(c: Omit<Contact, 'id'>): Contact {
      const contact = { ...c, id: uid('c_') } as Contact;
      store.setContacts([...state.contacts, contact]);
      return contact;
    },
    updateContact(id: string, data: Partial<Contact>) {
      return store.setContacts(state.contacts.map(c => (c.id === id ? { ...c, ...data, id } : c)));
    },
    deleteContact(id: string) {
      return store.setContacts(state.contacts.filter(c => c.id !== id));
    },
    getContact(id: string | null): Contact | null {
      const c = state.contacts.find(x => x.id === id);
      return c ? { ...c } : null;
    },

    /* ---- History ----
       A check-in starts as "pending" when WhatsApp or email opens, and only
       counts once the user says it was sent. Older entries have no status. */
    getHistory(): HistoryEntry[] { return state.history.map(h => ({ ...h })); },
    getSentHistory(): HistoryEntry[] { return store.getHistory().filter(FarCore.counts); },
    addHistory(entry: Omit<HistoryEntry, 'id' | 'timestamp'>): HistoryEntry {
      const full: HistoryEntry = { ...entry, id: uid('h_'), timestamp: Date.now() };
      state.history = [full, ...state.history];
      save(() => backend.putHistory(full));
      return { ...full };
    },
    updateHistory(id: string, data: Partial<HistoryEntry>) {
      let updated: HistoryEntry | null = null;
      state.history = state.history.map(h => (h.id === id ? (updated = { ...h, ...data, id }) : h));
      const value = updated;
      return value ? save(() => backend.putHistory(value)) : false;
    },
    deleteHistory(id: string) {
      state.history = state.history.filter(h => h.id !== id);
      return save(() => backend.deleteHistory(id));
    },
    getPendingCheckin(): HistoryEntry | null {
      const p = state.history.find(h => h.status === 'pending');
      return p ? { ...p } : null;
    },
    clearHistory() {
      state.history = [];
      return save(() => backend.replaceHistory([]));
    },

    /* ---- Settings ---- */
    getSettings(): Settings {
      return { reminderTime: '09:00', notificationsEnabled: false, theme: 'light', ...(state.settings || {}) };
    },
    setSettings(data: Partial<Settings>) {
      state.settings = { ...store.getSettings(), ...data };
      const value = state.settings;
      return save(() => backend.putKv('settings', value));
    },

    /* ---- Templates ---- */
    /** Always returns at least one usable template, so the check-in sheet can't break */
    getTemplates(): Template[] {
      const usable = Array.isArray(state.templates)
        ? state.templates.filter(t => t && typeof t.text === 'string' && t.text.trim())
        : [];
      return (usable.length ? usable : store.defaultTemplates()).map(t => ({ ...t }));
    },
    setTemplates(all: Template[]) {
      state.templates = all.map(t => ({ ...t }));
      const value = state.templates;
      return save(() => backend.putKv('templates', value));
    },
    defaultTemplates(): Template[] { return FarCore.DEFAULT_TEMPLATES.map(t => ({ ...t })); },

    /* ---- Onboarding ---- */
    isOnboarded(): boolean { return state.onboarded; },
    setOnboarded() {
      state.onboarded = true;
      return save(() => backend.putKv('onboarded', true));
    },

    /* ---- Stats ---- */
    getStreak(): number { return FarCore.streak(state.history, store.tz()); },
    /** Counts calendar days, so 1 means the last check-in was yesterday */
    getDaysSinceLast(): number | null { return FarCore.daysSinceLast(state.history, store.tz()); },

    /* ---- Backup ---- */
    exportData(): string {
      return JSON.stringify({
        farcare_version: 1,
        exportedAt: new Date().toISOString(),
        user: store.getUser(),
        contacts: store.getContacts(),
        history: store.getHistory(),
        settings: store.getSettings(),
        templates: store.getTemplates(),
      }, null, 2);
    },
    /** Parse and check a backup without saving anything. Throws if it can't be used. */
    parseBackup(json: string): Backup { return FarCore.sanitizeBackup(JSON.parse(json)); },
    /** Save a backup that parseBackup() already cleaned */
    applyBackup(d: Backup) {
      if (d.user) store.setUser(d.user);
      if (d.contacts) store.setContacts(d.contacts);
      if (d.history) {
        state.history = d.history.map(h => ({ ...h }));
        const value = state.history;
        save(() => backend.replaceHistory(value));
      }
      if (d.settings) store.setSettings(d.settings);
      if (d.templates) store.setTemplates(d.templates);
      store.setOnboarded();
      return true;
    },
    importData(json: string) { return store.applyBackup(store.parseBackup(json)); },

    /** Remove everything, including the old localStorage copy */
    async resetAll() {
      state = { user: null, contacts: [], history: [], settings: null, templates: null, onboarded: false };
      save(() => backend.clearAll());
      await queue;
    },
  };
  return store;
}

export type Store = ReturnType<typeof createStore>;

/** Pick IndexedDB, or localStorage where IndexedDB can't open */
export async function openStore(onSaveError?: (err: unknown) => void): Promise<Store> {
  const ls = (() => { try { return window.localStorage; } catch { return null; } })();
  if (typeof indexedDB !== 'undefined') {
    try {
      const s = createStore(new IdbBackend(ls), onSaveError, ls);
      await s.init();
      return s;
    } catch (err) {
      console.warn('IndexedDB unavailable, using localStorage', err);
    }
  }
  const memory = new Map<string, string>();
  const fallbackLs = ls || ({
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => { memory.set(k, v); },
    removeItem: (k: string) => { memory.delete(k); },
  } as unknown as Storage);
  const s = createStore(new LocalStorageBackend(fallbackLs), onSaveError);
  await s.init();
  return s;
}
