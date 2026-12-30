// 覚えた記録の保存。端末の中に置き、Claudeのページとして開いたときは本人の他の端末とも合わせる。
import { mergeRecords } from './quiz.js';

const KEY = 'cloud-shelf.records';
const PATH = 'progress/main';

export function createStore({ storage, onChange = () => {} }) {
  let records = {};
  try { records = mergeRecords({}, JSON.parse(storage.getItem(KEY))); } catch { /* 保存がない、または使えない */ }
  let doc = null, sending = false, again = false;

  const keep = () => { try { storage.setItem(KEY, JSON.stringify(records)); } catch { /* 使えない端末では、開いている間だけ覚える */ } };
  const newer = (mine, theirs) => Object.keys(mine).some((id) => !(theirs[id]?.at >= mine[id].at));

  async function send() {
    if (!doc) return;
    if (sending) { again = true; return; }
    sending = true;
    try {
      do {
        again = false;
        const snap = await doc.get();
        if (snap.metadata?.fromCache) break; // 古い控えかもしれないので上書きしない。次に届いたときに送る
        const theirs = mergeRecords({}, snap.exists ? snap.data().records : {});
        records = mergeRecords(records, theirs);
        keep();
        if (newer(records, theirs)) await doc.set({ records });
      } while (again);
    } catch (e) { console.warn('記録を送れませんでした', e?.code ?? e); }
    sending = false;
  }

  return {
    get records() { return records; },
    save(id, record) { records = { ...records, [id]: record }; keep(); return send(); },
    connect(db) {
      doc = db.doc(PATH);
      return doc.onSnapshot((snap) => {
        const theirs = mergeRecords({}, snap.exists ? snap.data().records : {});
        const changed = newer(theirs, records);
        records = mergeRecords(records, theirs);
        if (changed) { keep(); onChange(); }
        if (!snap.metadata?.fromCache && newer(records, theirs)) send();
      }, (e) => { doc = null; console.warn('記録を合わせられません', e?.code ?? e); });
    },
  };
}
