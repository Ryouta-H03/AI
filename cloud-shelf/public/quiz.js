// 出題と「覚え具合」の計算。画面には触らない。
// 記録は { 本のid: { level, due, at } }。level 0は未習得、due は次に出す日(通し番号)、at は記録した時刻。
export const WAIT = [0, 1, 3, 7, 14, 30]; // 正解を重ねるほど、次に出すまでの日数をのばす
export const LEARNED = 3; // ここまで来たら「覚えた」
export const ROUND = 10;

/** その端末の暦での日付を、日数の通し番号にする */
export const dayOf = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;

export function shuffle(list, random = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 復習する日が来た本を古い順に、足りなければ新しい本を各棚から順に選ぶ。どちらもなければ先の復習を前倒しする。 */
export function pickRound(books, records, today, size = ROUND) {
  const rank = new Map();
  const seen = {};
  for (const b of books) { seen[b.shelf] = (seen[b.shelf] ?? 0) + 1; rank.set(b.id, seen[b.shelf]); }
  const known = books.filter((b) => records[b.id]).sort((a, b) => records[a.id].due - records[b.id].due);
  const due = known.filter((b) => records[b.id].due <= today);
  const fresh = books.filter((b) => !records[b.id]).sort((a, b) => rank.get(a.id) - rank.get(b.id));
  const main = [...due, ...fresh];
  return (main.length ? main : known).slice(0, size);
}

/** 答えたあとの記録。予定より早い復習で正解しても、覚え具合は上げない。 */
export function grade(record, correct, today, at = Date.now()) {
  if (!correct) return { level: 0, due: today, at };
  if (record && record.due > today) return record;
  const level = Math.min((record?.level ?? 0) + 1, WAIT.length - 1);
  return { level, due: today + WAIT[level], at };
}

const KINDS = ['toAzure', 'toAws', 'whichAws', 'whichAzure'];

/** 4択の問題を作る。紛らわしい本(near)は選択肢に入れず、同じ棚の本を優先する。 */
export function makeQuestion(book, books, random = Math.random) {
  const kind = KINDS[Math.floor(random() * KINDS.length)];
  const cloud = kind === 'toAzure' || kind === 'whichAzure' ? 'azure' : 'aws';
  const others = shuffle(books.filter((b) => b.id !== book.id && !book.near.includes(b.id) && !b.near.includes(book.id)), random);
  const same = others.filter((b) => b.shelf === book.shelf);
  const wrong = [...same, ...others.filter((b) => b.shelf !== book.shelf)].slice(0, 3);
  return { book, kind, cloud, answer: book[cloud], choices: shuffle([book, ...wrong].map((b) => b[cloud]), random) };
}

/** 2つの端末の記録を合わせる。同じ本は、あとから答えた方を残す。 */
export function mergeRecords(a, b) {
  const out = { ...a };
  for (const [id, r] of Object.entries(b ?? {})) {
    const ok = r && Number.isInteger(r.level) && r.level >= 0 && r.level < WAIT.length && Number.isInteger(r.due) && Number.isFinite(r.at);
    if (ok && !(out[id]?.at >= r.at)) out[id] = { level: r.level, due: r.due, at: r.at };
  }
  return out;
}
