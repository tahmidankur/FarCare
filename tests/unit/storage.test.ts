import 'fake-indexeddb/auto';
import { describe, it, expect, vi } from 'vitest';
import { createStore, IdbBackend, JOURNAL_KEY, LEGACY_KEYS, LocalStorageBackend, type Backend } from '../../src/storage';

/** A plain in-memory stand-in for window.localStorage */
function fakeLocalStorage(seed: Record<string, unknown> = {}) {
  const m = new Map<string, string>(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    map: m,
    ls: {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => { m.set(k, String(v)); },
      removeItem: (k: string) => { m.delete(k); },
    } as unknown as Storage,
  };
}

const mom = { name: 'Mom', relationship: 'Mother', timezone: 'Asia/Dhaka', preferredMethod: 'whatsapp' as const, phone: '+8801712345678', email: '' };

let n = 0;
const dbName = () => 'farcare-test-' + (++n) + '-' + Math.random().toString(36).slice(2);

async function idbStore(seed: Record<string, unknown> = {}, name = dbName()) {
  const { ls, map } = fakeLocalStorage(seed);
  const onError = vi.fn();
  const store = createStore(new IdbBackend(ls, name), onError);
  await store.init();
  return { store, map, ls, name, onError };
}

describe('moving from localStorage to IndexedDB', () => {
  const seed = {
    [LEGACY_KEYS.USER]: { name: 'Ankur', myTimezone: 'America/Toronto', familyTimezone: 'Asia/Dhaka' },
    [LEGACY_KEYS.CONTACTS]: [{ id: 'c1', name: 'Mom', method: 'whatsapp', phone: '+8801712345678' }],
    [LEGACY_KEYS.HISTORY]: [
      { id: 'h1', contactId: 'c1', contactName: 'Mom', message: 'hi', method: 'whatsapp', timestamp: 1767225600000 },
      { contactName: 'Dad', message: 'old entry with no id', timestamp: 1767139200000 },
    ],
    [LEGACY_KEYS.TEMPLATES]: [{ id: 't1', text: 'Hi {name}' }],
    [LEGACY_KEYS.ONBOARDED]: true,
  };

  it('copies every saved thing across', async () => {
    const { store } = await idbStore(seed);
    expect(store.getUser().name).toBe('Ankur');
    expect(store.getContacts()).toHaveLength(1);
    expect(store.getHistory()).toHaveLength(2);
    expect(store.getHistory().every(h => typeof h.id === 'string')).toBe(true);
    expect(store.getTemplates()).toEqual([{ id: 't1', text: 'Hi {name}' }]);
    expect(store.isOnboarded()).toBe(true);
  });

  it('leaves the localStorage copy untouched', async () => {
    const { map } = await idbStore(seed);
    for (const [k, v] of Object.entries(seed)) expect(map.get(k)).toBe(JSON.stringify(v));
  });

  it('only moves the data once', async () => {
    const name = dbName();
    const first = await idbStore(seed, name);
    first.store.deleteContact('c1');
    await first.store.flush();
    // A second start must not bring the deleted contact back from localStorage
    const again = createStore(new IdbBackend(first.ls, name));
    await again.init();
    expect(again.getContacts()).toHaveLength(0);
  });

  it('keeps changes after a restart', async () => {
    const name = dbName();
    const { store, ls } = await idbStore({}, name);
    store.setUser({ name: 'Rina' });
    const c = store.addContact(mom);
    store.addHistory({ contactId: c.id, contactName: 'Mom', message: 'hi', method: 'whatsapp', status: 'sent' });
    await store.flush();
    const again = createStore(new IdbBackend(ls, name));
    await again.init();
    expect(again.getUser().name).toBe('Rina');
    expect(again.getContacts()[0].name).toBe('Mom');
    expect(again.getSentHistory()).toHaveLength(1);
  });

  it('reset clears both stores so old data does not come back', async () => {
    const name = dbName();
    const { store, map, ls } = await idbStore(seed, name);
    await store.resetAll();
    for (const k of Object.values(LEGACY_KEYS)) expect(map.has(k)).toBe(false);
    const again = createStore(new IdbBackend(ls, name));
    await again.init();
    expect(again.getContacts()).toHaveLength(0);
    expect(again.isOnboarded()).toBe(false);
  });
});

describe('bug 1: templates can never be empty', () => {
  it('falls back to defaults when stored templates are an empty list', async () => {
    const { store } = await idbStore({ [LEGACY_KEYS.TEMPLATES]: [] });
    expect(store.getTemplates().length).toBeGreaterThan(0);
    expect(store.getTemplates()[0].text).toBeTruthy();
  });
  it('refuses to import a backup with no templates and leaves data alone', async () => {
    const { store } = await idbStore({ [LEGACY_KEYS.CONTACTS]: [{ id: 'c1', name: 'Mom' }] });
    expect(() => store.importData(JSON.stringify({ farcare_version: 1, contacts: [], templates: [] }))).toThrow();
    expect(store.getContacts()).toHaveLength(1);
  });
  it('drops stored templates with no text', async () => {
    const { store } = await idbStore({ [LEGACY_KEYS.TEMPLATES]: [{ id: 'a' }, { id: 'b', text: 'Hi' }] });
    expect(store.getTemplates()).toEqual([{ id: 'b', text: 'Hi' }]);
  });
});

describe('bug 8: failed writes are caught', () => {
  it('does not throw, and tells the user once the save fails', async () => {
    const failing: Backend = {
      kind: 'localstorage',
      load: async () => ({ user: null, contacts: [], history: [], settings: null, templates: null, onboarded: false }),
      putKv: async () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); },
      putContacts: async () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); },
      putHistory: async () => {}, deleteHistory: async () => {}, replaceHistory: async () => {}, clearAll: async () => {},
    };
    const onError = vi.fn();
    const store = createStore(failing, onError);
    await store.init();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => store.setUser({ name: 'A' })).not.toThrow();
    store.addContact(mom);
    await store.flush();
    expect(onError).toHaveBeenCalledTimes(2);
    // A later save still runs after a failed one
    store.setSettings({ ...store.getSettings() });
    await store.flush();
    expect(onError).toHaveBeenCalledTimes(3);
  });
});

describe('bug 5: pending check-ins', () => {
  it('only counts a check-in after it is confirmed', async () => {
    const { store } = await idbStore();
    const e = store.addHistory({ contactId: 'c1', contactName: 'Mom', message: 'hi', method: 'whatsapp', status: 'pending' });
    expect(store.getStreak()).toBe(0);
    expect(store.getPendingCheckin()?.id).toBe(e.id);
    store.updateHistory(e.id, { status: 'sent' });
    expect(store.getStreak()).toBe(1);
    expect(store.getPendingCheckin()).toBe(null);
  });
  it('removes a check-in the user says did not send', async () => {
    const { store } = await idbStore();
    const e = store.addHistory({ contactId: 'c1', contactName: 'Mom', message: 'hi', method: 'share', status: 'pending' });
    store.deleteHistory(e.id);
    expect(store.getHistory()).toHaveLength(0);
  });
});

describe('bug 6: import', () => {
  it('parses without saving, then saves only on apply', async () => {
    const { store } = await idbStore();
    const parsed = store.parseBackup(JSON.stringify({
      farcare_version: 1,
      history: [{ timestamp: 'bad' }, { timestamp: 1767225600000, contactName: 'Mom' }],
    }));
    expect(store.getHistory()).toHaveLength(0);
    expect(parsed.skipped).toBe(1);
    expect(store.applyBackup(parsed)).toBe(true);
    expect(store.getHistory()).toHaveLength(1);
    expect(store.isOnboarded()).toBe(true);
  });
});

describe('default message per person', () => {
  it('keeps the chosen template through save and backup', async () => {
    const { store } = await idbStore();
    const c = store.addContact({ ...mom, defaultTemplateId: 't3' });
    expect(store.getContacts()[0].defaultTemplateId).toBe('t3');
    const parsed = store.parseBackup(store.exportData());
    expect(parsed.contacts?.find(x => x.id === c.id)?.defaultTemplateId).toBe('t3');
  });
});

describe('localStorage fallback', () => {
  it('reads and writes the old keys directly', async () => {
    const { ls, map } = fakeLocalStorage({ [LEGACY_KEYS.USER]: { name: 'Old' } });
    const store = createStore(new LocalStorageBackend(ls));
    await store.init();
    expect(store.getUser().name).toBe('Old');
    store.setUser({ name: 'New' });
    await store.flush();
    expect(JSON.parse(map.get(LEGACY_KEYS.USER)!).name).toBe('New');
  });
});

describe('profile defaults', () => {
  it('defaults your timezone to the device, not Toronto', async () => {
    const { store } = await idbStore();
    expect(store.getUser().myTimezone).toBe('America/Vancouver');
  });
});

describe('changes made just before the app closes', () => {
  it('are kept in the journal until the database has them, then the journal is cleared', async () => {
    const { ls, map } = fakeLocalStorage();
    const store = createStore(new IdbBackend(ls, dbName()), undefined, ls);
    await store.init();
    store.addContact(mom);
    expect(JSON.parse(map.get(JOURNAL_KEY)!).contacts).toHaveLength(1);
    await store.flush();
    expect(map.has(JOURNAL_KEY)).toBe(false);
  });

  it('are replayed on the next start if the database save never finished', async () => {
    const name = dbName();
    const { ls, map } = fakeLocalStorage();
    // First visit: onboarding has run, then the page closes before IndexedDB saves
    const first = createStore(new IdbBackend(ls, name), undefined, ls);
    await first.init();
    const never = new Promise<void>(() => {});
    const closing: Backend = {
      kind: 'indexeddb', load: async () => ({ user: null, contacts: [], history: [], settings: null, templates: null, onboarded: false }),
      putKv: () => never, putContacts: () => never, putHistory: () => never,
      deleteHistory: () => never, replaceHistory: () => never, clearAll: () => never,
    };
    const lost = createStore(closing, undefined, ls);
    await lost.init();
    lost.setUser({ name: 'Rina' });
    lost.addContact(mom);
    lost.setOnboarded();

    const next = createStore(new IdbBackend(ls, name), undefined, ls);
    await next.init();
    expect(next.getUser().name).toBe('Rina');
    expect(next.getContacts()).toHaveLength(1);
    expect(next.isOnboarded()).toBe(true);
    expect(map.has(JOURNAL_KEY)).toBe(false);

    // ...and it is now in the database itself
    const later = createStore(new IdbBackend(null, name));
    await later.init();
    expect(later.getContacts()).toHaveLength(1);
  });
});
