// きろくの保存。Claudeのページでは本人だけが読める場所に置き、まだ送れていない分は端末に残しておく。
export function createNotes({ storage, name, valid, onChange = () => {} }) {
  const KEY = `${name}.unsent`;
  let sent = {}, unsent = {}, db = null, line = Promise.resolve();
  try {
    for (const n of Object.values(JSON.parse(storage.getItem(KEY)) ?? {})) if (valid(n)) unsent[n.id] = n;
  } catch { /* 保存がない、または使えない */ }
  const keep = () => { try { storage.setItem(KEY, JSON.stringify(unsent)); } catch { /* 使えない端末では、開いている間だけ残る */ } };

  // 書き込みは1つずつ。失敗した分は端末に残り、次の機会に送る
  const flush = () => (line = line.then(async () => {
    for (const n of Object.values(unsent)) {
      if (!db) return;
      try { await db.doc(`trips/${n.id}`).set(n); } catch (e) { console.warn('きろくを送れませんでした', e?.code ?? e); return; }
      sent = { ...sent, [n.id]: n };
      if (unsent[n.id] === n) { delete unsent[n.id]; keep(); }
    }
  }));

  return {
    get list() { return Object.values({ ...sent, ...unsent }).sort((a, b) => b.at - a.at); },
    get(id) { return unsent[id] ?? sent[id]; },
    put(note) { unsent[note.id] = note; keep(); return flush(); },
    remove(id) {
      const before = sent;
      delete unsent[id]; keep();
      const { [id]: gone, ...rest } = sent;
      sent = rest;
      return (line = line.then(async () => {
        if (!db) return true;
        try { await db.doc(`trips/${id}`).delete(); return true; } catch (e) { console.warn('消せませんでした', e?.code ?? e); if (gone) sent = { ...sent, [id]: before[id] }; onChange(); return false; }
      }));
    },
    connect(d) {
      db = d;
      db.collection('trips').onSnapshot((snap) => {
        sent = Object.fromEntries(snap.docs.map((s) => s.data()).filter(valid).map((n) => [n.id, n]));
        onChange();
      }, (e) => { db = null; console.warn('きろくを読めませんでした', e?.code ?? e); });
      return flush();
    },
  };
}
export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
