// 日記の保存。Claudeのページでは本人だけが読める場所に置き、まだ送れていない日は端末に残しておく。
// 1日分は { id: 日付, good, noticed, next, done, at: 書いた時刻 }。
import { isKey } from './days.js';

const KEY = 'three-lines.unsent';
export const LINES = ['good', 'noticed', 'next'];
export const valid = (d) => !!d && isKey(d.id) && Number.isFinite(d.at) && LINES.every((k) => typeof d[k] === 'string');
export const isEmpty = (d) => !d || LINES.every((k) => !d[k].trim());

export function createDiary({ storage, onChange = () => {} }) {
  let sent = {}, unsent = {}, db = null, line = Promise.resolve();
  try { for (const d of Object.values(JSON.parse(storage.getItem(KEY)) ?? {})) if (valid(d)) unsent[d.id] = d; } catch { /* 保存がない、または使えない */ }
  const keep = () => { try { storage.setItem(KEY, JSON.stringify(unsent)); return true; } catch { return false; } };
  const drop = (d) => { if (unsent[d.id] === d) { delete unsent[d.id]; keep(); } };

  // 1日ずつ順に送る。ほかの端末であとから書いた分があれば、そちらを残す
  const flush = () => (line = line.then(async () => {
    for (const d of Object.values(unsent)) {
      if (!db) return false;
      try {
        const ref = db.doc(`days/${d.id}`), snap = await ref.get();
        const theirs = snap.exists ? snap.data() : null;
        if (valid(theirs) && theirs.at > d.at) { sent = { ...sent, [d.id]: theirs }; drop(d); onChange(); continue; }
        if (snap.metadata?.fromCache) return false; // 古い控えかもしれないので、上書きしない
        await ref.set(d);
        sent = { ...sent, [d.id]: d }; drop(d);
      } catch (e) { console.warn('日記を送れませんでした', e?.code ?? e); return false; }
    }
    return !!db;
  }));

  return {
    get(id) { const a = sent[id], b = unsent[id]; return a && b ? (a.at > b.at ? a : b) : a ?? b; },
    get days() { return [...new Set([...Object.keys(sent), ...Object.keys(unsent)])].map((id) => this.get(id)).filter((d) => !isEmpty(d)).sort((a, b) => (a.id < b.id ? 1 : -1)); },
    /** 'sent' 送れた / 'local' 端末に残した / 'none' どちらもできない */
    async put(d) { unsent[d.id] = d; const kept = keep(); return (await flush()) ? 'sent' : kept ? 'local' : 'none'; },
    connect(d) {
      db = d;
      db.collection('days').onSnapshot((snap) => {
        sent = Object.fromEntries(snap.docs.map((s) => s.data()).filter(valid).map((x) => [x.id, x]));
        onChange();
        if (!snap.metadata?.fromCache && Object.keys(unsent).length) flush();
      }, (e) => { db = null; console.warn('日記を読めませんでした', e?.code ?? e); });
      return flush();
    },
  };
}

/** 書き出し用の文章 */
export const toText = (days) => days.map((d) => [d.id, d.good && `よかったこと: ${d.good}`, d.noticed && `気づいたこと: ${d.noticed}`, d.next && `明日やること: ${d.next}${d.done ? '(できた)' : ''}`].filter(Boolean).join('\n')).join('\n\n');
