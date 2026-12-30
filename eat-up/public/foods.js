// よく買うものと、期限の計算。
// days は「袋や箱に日付がないとき」の仮の日数。画面でも、表示の日付を優先するように案内している。
// type: use = 消費期限(すぎたら食べない)、best = 賞味期限(おいしく食べられる目安)
export const FOODS = [
  { id: 'milk', name: '牛乳', days: 5, type: 'best' },
  { id: 'egg', name: '卵', days: 10, type: 'best' },
  { id: 'tofu', name: '豆腐', days: 3, type: 'use' },
  { id: 'natto', name: '納豆', days: 6, type: 'best' },
  { id: 'yogurt', name: 'ヨーグルト', days: 7, type: 'best' },
  { id: 'meat', name: '肉', days: 1, type: 'use' },
  { id: 'mince', name: 'ひき肉', days: 1, type: 'use', icon: 'meat' },
  { id: 'fish', name: '魚', days: 1, type: 'use' },
  { id: 'greens', name: '葉もの野菜', days: 3, type: 'best' },
  { id: 'root', name: '根菜', days: 10, type: 'best' },
  { id: 'bread', name: 'パン', days: 3, type: 'best' },
  { id: 'box', name: '作りおき', days: 2, type: 'use' },
];

const S = (body) => `<svg viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
const ICONS = {
  milk: S('<path fill="#fffdf6" d="M14 18 19 8h12l4 10v25H14z"/><path fill="#7f9ab3" d="M14 27h21v16H14zM19 5h12v5H19z"/><path fill="#d9d2c2" d="m14 18 5-8h12l4 8z"/>'),
  egg: S('<g fill="#e8c6a0"><path d="M8 34c0-7 3-12 7-12s7 5 7 12zM19 34c0-7 3-12 7-12s7 5 7 12zM30 34c0-7 2-12 6-12s6 5 6 12z"/></g><path fill="#b7ab97" d="M5 32h39l-3 11H8z"/>'),
  tofu: S('<path fill="#c9dbe0" d="M6 22h36l-4 21H10z"/><path fill="#fffdf4" d="M9 16h30v15H9z"/><path fill="#ece4d2" d="M9 27h30v4H9z"/>'),
  natto: S('<path fill="#f5efe2" d="M6 25h36l-4 18H10z"/><path fill="#a8763f" d="M8 25c3-7 29-7 32 0z"/><g fill="#7d5226"><circle cx="16" cy="23" r="2.4"/><circle cx="24" cy="21.5" r="2.4"/><circle cx="32" cy="23" r="2.4"/></g>'),
  yogurt: S('<path fill="#fffdf6" d="M11 18h26l-4 25H15z"/><path fill="#c7808b" d="M12.5 27h23l-1.5 9H14z"/><path fill="#cfd8d6" d="M9 13h30v5H9z"/>'),
  meat: S('<path fill="#e6e0d2" d="M4 28h40l-3 15H7z"/><path fill="#c4604f" d="M8 29c-1-9 8-14 17-13 10 0 17 5 15 13z"/><path fill="none" stroke="#f3d3c4" stroke-width="2.5" stroke-linecap="round" d="M14 25c5-5 9-1 13-3s6-1 8 1"/>'),
  fish: S('<path fill="#e6e0d2" d="M4 33h40l-3 10H7z"/><path fill="#7390a3" d="M6 25c7-10 20-11 28-2l8-7v18l-8-6c-8 8-21 7-28-3z"/><path fill="#d8e2e4" d="M8 27c7 6 18 6 25 0-8 2-17 2-25 0z"/><circle cx="13" cy="23" r="1.7" fill="#2f2620"/>'),
  greens: S('<path fill="#5f8544" d="M24 30C15 27 13 11 24 4c11 7 9 23 0 26z"/><path fill="#7ea35c" d="M21 32C9 32 3 21 7 11c10 1 16 10 14 21zM27 32c12 0 18-11 14-21-10 1-16 10-14 21z"/><path fill="#f3f3df" d="M18 28c3 2 9 2 12 0 5 6 4 15-6 15s-11-9-6-15z"/><path fill="none" stroke="#e3ebcd" stroke-width="1.8" stroke-linecap="round" d="M24 29V13m-4 16c-2-5-5-9-9-13m17 13c2-5 5-9 9-13"/>'),
  root: S('<path fill="#d9853f" d="M17 17h14c3 0 4 3 3 6-2 8-6 16-10 21-4-5-8-13-10-21-1-3 0-6 3-6z"/><path fill="#6f9450" d="M22 17c-5-3-7-8-6-12 4 1 6 4 8 8 1-4 3-7 7-8 1 5-1 9-5 12z"/><path stroke="#b46627" stroke-width="2" stroke-linecap="round" d="M18 25h6m1 6h4"/>'),
  bread: S('<path fill="#b9793f" d="M9 43V24c-6-4-3-13 5-13h20c8 0 11 9 5 13v19z"/><path fill="#f3dcb0" d="M13 40V22c-5-3-3-8 2-8h18c5 0 7 5 2 8v18z"/>'),
  box: S('<path fill="#d3dfdc" d="M7 22h34l-3 21H10z"/><path fill="#c98a4b" d="M10 28h28l-2 12H12z"/><path fill="#6f8a5b" d="M5 16h38v6H5z"/>'),
};
export const iconOf = (id) => ICONS[FOODS.find((f) => f.id === id)?.icon ?? id] ?? ICONS.box;

/* ---- 日付。すべて端末の時刻での「日」で数える ---- */
const two = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return keyOf(new Date(y, m - 1, d + n)); };
export const isKey = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && addDays(k, 0) === k;
const serial = (key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
export const daysLeft = (item, today) => serial(item.until) - serial(today);

export const shelfOf = (item, today) => { const n = daysLeft(item, today); return n < 0 ? 'past' : n === 0 ? 'today' : n <= 3 ? 'soon' : 'later'; };
export const leftText = (item, today) => { const n = daysLeft(item, today); return n < 0 ? `${-n}日すぎた` : n === 0 ? '今日まで' : n === 1 ? '明日まで' : `あと${n}日`; };

export const valid = (i) => !!i && typeof i.id === 'string' && Number.isFinite(i.at) && typeof i.name === 'string' && !!i.name && isKey(i.until)
  && ['use', 'best'].includes(i.type) && ['have', 'eaten', 'binned'].includes(i.state) && (i.state === 'have' || isKey(i.done));

/** 冷蔵庫にあるもの。期限の近い順 */
export const inFridge = (items) => items.filter((i) => i.state === 'have').sort((a, b) => (a.until < b.until ? -1 : a.until > b.until ? 1 : a.at - b.at));
/** その月に食べたもの、捨てたものの数 */
export const tally = (items, today) => {
  const month = items.filter((i) => i.state !== 'have' && i.done.slice(0, 7) === today.slice(0, 7));
  return { eaten: month.filter((i) => i.state === 'eaten').length, binned: month.filter((i) => i.state === 'binned').length };
};
