// 支払いの日と合計の計算。月は1から12で数える。日付はすべて、端末の時刻での「日」。
const two = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const lastDay = (y, m) => new Date(y, m, 0).getDate();
export const isKey = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k);
export const between = (a, b) => { const n = (k) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; }; return n(b) - n(a); };

export const valid = (b) => !!b && typeof b.id === 'string' && Number.isFinite(b.at) && typeof b.name === 'string' && !!b.name
  && Number.isInteger(b.yen) && b.yen > 0 && b.yen <= 99_999_999 && ['month', 'year'].includes(b.cycle)
  && Number.isInteger(b.day) && b.day >= 1 && b.day <= 31 && Number.isInteger(b.month) && b.month >= 1 && b.month <= 12
  && ['keep', 'doubt', 'ended'].includes(b.state) && (b.state !== 'ended' || isKey(b.ended));

/** その月に払う日。払わない月はnull。31日払いは、短い月では月末になる */
export const dayIn = (b, y, m) => (b.cycle === 'year' && b.month !== m ? null : Math.min(b.day, lastDay(y, m)));
/** 今日か、今日よりあとで、いちばん近い支払いの日 */
export function nextOf(b, today) {
  let [y, m] = today.split('-').map(Number);
  for (let i = 0; i < 13; i++) {
    const d = dayIn(b, y, m), key = d && `${y}-${two(m)}-${two(d)}`;
    if (key && key >= today) return key;
    if (++m > 12) { m = 1; y++; }
  }
  return null;
}
export const active = (list) => list.filter((b) => b.state !== 'ended');
export const yearly = (b) => (b.cycle === 'year' ? b.yen : b.yen * 12);
const sum = (list, f) => list.reduce((s, b) => s + f(b), 0);
/** 1年の合計と、1か月あたり、考え中のもの、やめたもの */
export const totals = (list) => {
  const on = active(list), year = sum(on, yearly);
  return { year, month: Math.round(year / 12), doubt: sum(on.filter((b) => b.state === 'doubt'), yearly), ended: sum(list.filter((b) => b.state === 'ended'), yearly) };
};
/** その月の支払い。日の順 */
export const inMonth = (list, y, m) => active(list).map((b) => ({ bill: b, day: dayIn(b, y, m) })).filter((x) => x.day).sort((a, b) => a.day - b.day || a.bill.at - b.bill.at);

/** 金額の入力を読む。「1,490円」や全角の数字も受けつける */
export function readYen(text) {
  const n = Number(text.normalize('NFKC').replace(/[,\s円¥\\]/g, ''));
  return Number.isInteger(n) && n > 0 && n <= 99_999_999 ? n : null;
}
