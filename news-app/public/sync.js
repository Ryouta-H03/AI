// Macのアプリが集めたニュースを、本人のほかの端末(iPhoneなど)へ届ける。
// 1件の保存には大きさの上限があるため、分けて置き、最後に目次(meta)を書く。
const PART_BYTES = 200 * 1024;

export async function sendNews(db, data) {
  const id = data.updated;
  const encoder = new TextEncoder();
  const parts = [[]];
  let size = 0;
  for (const a of data.articles.slice(0, 1500)) {
    const n = encoder.encode(JSON.stringify(a)).length + 1;
    if (size + n > PART_BYTES) { parts.push([]); size = 0; }
    parts.at(-1).push(a);
    size += n;
  }
  for (const [i, articles] of parts.entries()) await db.doc(`news/p${i}`).set({ id, articles });
  await db.doc('news/meta').set({ id, updated: data.updated, failed: data.failed, parts: parts.length });
}

/** 新しいニュースが届くたびに onNews を呼ぶ。書き込み途中のものは渡さない。 */
export function receiveNews(db, onNews) {
  let latest = '';
  return db.doc('news/meta').onSnapshot(async (snap) => {
    const meta = snap.exists ? snap.data() : null;
    if (!meta || meta.id === latest || !Number.isInteger(meta.parts) || meta.parts < 1 || meta.parts > 50) return;
    try {
      const docs = await Promise.all(Array.from({ length: meta.parts }, (_, i) => db.doc(`news/p${i}`).get()));
      const bodies = docs.map((d) => d.data());
      if (!bodies.every((b) => b?.id === meta.id && Array.isArray(b.articles))) return; // 次の目次を待つ
      latest = meta.id;
      onNews({ updated: meta.updated, failed: meta.failed, articles: bodies.flatMap((b) => b.articles) });
    } catch (e) { console.warn(e.message); }
  }, (e) => console.warn(e.code));
}
