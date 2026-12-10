/* 保存：この端末のブラウザ（IndexedDB）。使えない環境ではメモリだけで動く */
window.Store = (() => {
  let dbp = null; const mem = { p: new Map(), b: new Map() }; let persistent = true, onFail = null;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise(res => {
      try {
        const r = indexedDB.open('amizu-navi', 1);
        r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('projects', { keyPath: 'id' }); d.createObjectStore('blobs'); };
        r.onsuccess = () => res(r.result);
        r.onerror = r.onblocked = () => { persistent = false; res(null); };
      } catch (e) { persistent = false; res(null); }
    });
    return dbp;
  }
  async function run(store, mode, fn) {
    const d = await open();
    if (!d) return null;
    return new Promise((res, rej) => {
      try {
        const t = d.transaction(store, mode), req = fn(t.objectStore(store));
        t.oncomplete = () => res(req ? req.result : null);
        t.onerror = t.onabort = () => rej(t.error);
      } catch (e) { rej(e); }
    });
  }
  // 書き込みに失敗したとき（空き容量不足など）は、メモリに残して知らせる
  const safe = async (p, fb, write) => { try { const d = await open(); if (!d) return fb(); return await p(); } catch (e) { persistent = false; if (write) try { onFail && onFail(e); } catch (x) {} return fb(); } };
  return {
    get persistent() { return persistent; },
    set onFail(f) { onFail = f; },
    ready: () => open(),
    list: () => safe(() => run('projects', 'readonly', s => s.getAll()), () => [...mem.p.values()]),
    get: id => safe(() => run('projects', 'readonly', s => s.get(id)), () => mem.p.get(id)),
    put: p => { mem.p.set(p.id, p); return safe(() => run('projects', 'readwrite', s => s.put(JSON.parse(JSON.stringify(p)))), () => null, true); },
    del: async id => { mem.p.delete(id); mem.b.delete(id + ':orig'); mem.b.delete(id + ':base');
      await safe(() => run('projects', 'readwrite', s => s.delete(id)), () => null);
      await safe(() => run('blobs', 'readwrite', s => { s.delete(id + ':orig'); return s.delete(id + ':base'); }), () => null); },
    putBlob: async (key, blob) => {
      const v = { type: blob.type, buf: await blob.arrayBuffer() }; mem.b.set(key, v);
      return safe(() => run('blobs', 'readwrite', s => s.put(v, key)), () => null, true);
    },
    getBlob: async key => {
      const v = mem.b.get(key) || await safe(() => run('blobs', 'readonly', s => s.get(key)), () => null);
      return v ? new Blob([v.buf], { type: v.type }) : null;
    }
  };
})();
