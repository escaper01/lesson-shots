/* Shared IndexedDB layer (used by background + side panel). Classic script, global `DB`. */
const DB = (() => {
  const NAME = 'lesson-shots';
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('series', { keyPath: 'id' });
        const shots = db.createObjectStore('shots', { keyPath: 'id' });
        shots.createIndex('seriesId', 'seriesId');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }

  async function run(stores, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let result;
      Promise.resolve(fn(tx)).then((r) => { result = r; }, reject);
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const uid = () => crypto.randomUUID();

  return {
    async listSeries() {
      const all = await run(['series'], 'readonly', (tx) => req(tx.objectStore('series').getAll()));
      return all.sort((a, b) => a.order - b.order);
    },
    async addSeries(name) {
      const rec = { id: uid(), name, order: Date.now(), created: Date.now() };
      await run(['series'], 'readwrite', (tx) => req(tx.objectStore('series').put(rec)));
      return rec;
    },
    async renameSeries(id, name) {
      await run(['series'], 'readwrite', async (tx) => {
        const s = tx.objectStore('series');
        const rec = await req(s.get(id));
        if (rec) { rec.name = name; s.put(rec); }
      });
    },
    async deleteSeries(id) {
      await run(['series', 'shots'], 'readwrite', async (tx) => {
        tx.objectStore('series').delete(id);
        const shots = tx.objectStore('shots');
        const keys = await req(shots.index('seriesId').getAllKeys(id));
        keys.forEach((k) => shots.delete(k));
      });
    },
    async listShots(seriesId) {
      const all = await run(['shots'], 'readonly', (tx) => req(tx.objectStore('shots').index('seriesId').getAll(seriesId)));
      return all.sort((a, b) => a.order - b.order);
    },
    async getShot(id) {
      return run(['shots'], 'readonly', (tx) => req(tx.objectStore('shots').get(id)));
    },
    async addShot(data) {
      const rec = { id: uid(), order: Date.now(), created: Date.now(), note: '', ...data };
      await run(['shots'], 'readwrite', (tx) => req(tx.objectStore('shots').put(rec)));
      return rec;
    },
    async updateShot(id, patch) {
      await run(['shots'], 'readwrite', async (tx) => {
        const s = tx.objectStore('shots');
        const rec = await req(s.get(id));
        if (rec) s.put({ ...rec, ...patch });
      });
    },
    async deleteShots(ids) {
      await run(['shots'], 'readwrite', (tx) => { const s = tx.objectStore('shots'); ids.forEach((i) => s.delete(i)); });
    },
    async reorder(ids) {
      await run(['shots'], 'readwrite', async (tx) => {
        const s = tx.objectStore('shots');
        for (let i = 0; i < ids.length; i++) {
          const rec = await req(s.get(ids[i]));
          if (rec) { rec.order = i; s.put(rec); }
        }
      });
    },
    async moveShots(ids, seriesId) {
      await run(['shots'], 'readwrite', async (tx) => {
        const s = tx.objectStore('shots');
        let o = Date.now();
        for (const id of ids) {
          const rec = await req(s.get(id));
          if (rec) { rec.seriesId = seriesId; rec.order = o++; s.put(rec); }
        }
      });
    },
  };
})();
