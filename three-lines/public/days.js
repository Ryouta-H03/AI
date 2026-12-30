// 日付の計算。日付は「2026-12-30」の形の文字で持ち、端末の暦で考える。
const two = (n) => String(n).padStart(2, '0');
export const keyOf = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dateOf = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const isKey = (key) => typeof key === 'string' && /^\d{4}-\d\d-\d\d$/.test(key) && keyOf(dateOf(key)) === key;
export const addDays = (key, n) => { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); };

/** 何か月か前の同じ日。その月にない日(2月30日など)は、月の最後の日にする */
export function addMonths(key, n) {
  const d = dateOf(key), day = d.getDate();
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0);
  return keyOf(new Date(last.getFullYear(), last.getMonth(), Math.min(day, last.getDate())));
}

/** ふり返る日。書いた日があるものだけ使う */
export const lookBack = (key) => [
  ['1週間前', addDays(key, -7)], ['1か月前', addMonths(key, -1)], ['半年前', addMonths(key, -6)],
  ...[1, 2, 3, 4, 5].map((n) => [`${n}年前の今日`, addMonths(key, -12 * n)]),
];

/** 月の表。日曜はじまりで、前後の空きは null */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1), days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => keyOf(new Date(year, month, i + 1)))];
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** 窓の外の景色 */
export function skyOf(hour) {
  if (hour < 5 || hour >= 19) return 'night';
  if (hour < 9) return 'morning';
  return hour < 16 ? 'noon' : 'evening';
}
