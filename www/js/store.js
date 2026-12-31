/* Keeps every record on the phone itself (IndexedDB).
   All records are also held in memory, because one farm's records are small.
   A change reaches the screen only after the phone has really stored it. */
(function (F) {
  'use strict';
  const DB = 'farm-manager', STORE = 'records';
  const uid = () => (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12);

  function openDb() {
    return new Promise((ok, no) => {
      const q = indexedDB.open(DB, 1);
      q.onupgradeneeded = () => q.result.createObjectStore(STORE, { keyPath: 'id' });
      q.onsuccess = () => ok(q.result);
      q.onerror = () => no(q.error);
      q.onblocked = () => no(new Error('The app is open in another tab.'));
    });
  }
  const diskDriver = async () => {
    let db = await openDb();
    const run = (mode, work) => new Promise((ok, no) => {
      const tx = db.transaction(STORE, mode, mode === 'readwrite' ? { durability: 'strict' } : undefined);
      const r = work(tx.objectStore(STORE));
      tx.oncomplete = () => ok(r && r.result);
      tx.onerror = tx.onabort = () => no(tx.error || new Error('The phone did not store the change.'));
    });
    /* iPhone can close the database while the app sleeps: open it again once */
    const safe = async (mode, work) => {
      try { return await run(mode, work); }
      catch (e) { if (e && e.name === 'InvalidStateError') { db = await openDb(); return run(mode, work); } throw e; }
    };
    return {
      all: () => safe('readonly', s => s.getAll()),
      put: list => safe('readwrite', s => { for (const r of list) s.put(r); }),
      replace: list => safe('readwrite', s => { s.clear(); for (const r of list) s.put(r); })
    };
  };
  const memoryDriver = (start) => ({ all: async () => start || [], put: async () => {}, replace: async () => {} });

  F.createStore = async function ({ memory, records } = {}) {
    const driver = memory ? memoryDriver(records) : await diskDriver();
    let map = new Map((await driver.all()).map(r => [r.id, r]));
    let clock = 0;
    const stamp = () => (clock = Math.max(clock + 1, Date.now()));
    for (const r of map.values()) clock = Math.max(clock, r.updatedAt || 0);

    const s = {
      memory: !!memory,
      list: type => [...map.values()].filter(r => r.type === type && !r.deleted),
      get: id => { const r = map.get(id); return r && !r.deleted ? r : null; },
      everything: () => [...map.values()],
      isEmpty: () => ![...map.values()].some(r => !r.deleted && r.type !== 'setting'),
      setting: key => (map.get('setting-' + key) || {}).value,
      /* save one or many records together: all are stored, or none */
      async save(...items) {
        const out = items.flat().map(r => ({ ...r, id: r.id || uid(), updatedAt: stamp(), createdAt: r.createdAt || Date.now() }));
        await driver.put(out);
        for (const r of out) map.set(r.id, r);
        return out;
      },
      setSetting: (key, value) => s.save({ id: 'setting-' + key, type: 'setting', value }),
      /* a deleted record stays behind as an empty marker, so joining two phones does not bring it back */
      remove: (...ids) => s.save(ids.flat().map(id => ({ id, type: map.get(id).type, deleted: true }))),
      async merge(theirs) {
        const ch = F.mergeChanges(s.everything(), theirs.filter(r => r.type !== 'setting'));
        await driver.put(ch);
        for (const r of ch) { map.set(r.id, r); clock = Math.max(clock, r.updatedAt); }
        return ch.length;
      },
      async replaceAll(records) {
        await driver.replace(records);
        map = new Map(records.map(r => [r.id, r]));
        for (const r of records) clock = Math.max(clock, r.updatedAt);
      },
      /* changes since the last backup, settings left out */
      unsaved: () => { const t = s.setting('backup') || 0; return [...map.values()].filter(r => r.type !== 'setting' && r.updatedAt > t).length; }
    };
    return s;
  };
})(globalThis.Farm = globalThis.Farm || {});
