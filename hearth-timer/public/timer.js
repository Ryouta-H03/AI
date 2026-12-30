// タイマーの計算。終わりの時刻で数えるので、画面を閉じている間も正しく進む。
// 動いている間は { id, what, min, end }、止めている間は end の代わりに left(残りのミリ秒)を持つ。
export const MIN = 6e4, LENGTHS = [15, 25, 50];
export const begin = (id, what, min, now) => ({ id, what, min, end: now + min * MIN });
export const leftOf = (run, now) => Math.min(run.min * MIN, Math.max(0, run.end === undefined ? run.left : run.end - now));
export const pause = ({ end, ...run }, now) => ({ ...run, left: leftOf({ ...run, end }, now) });
export const resume = ({ left, ...run }, now) => ({ ...run, end: now + left });
export const isOver = (run, now) => leftOf(run, now) === 0;
/** 記録にする。途中で終えたら、燃えた分だけ。1分に満たなければnull */
export function record(run, now) {
  const left = leftOf(run, now), min = Math.floor((run.min * MIN - left) / MIN);
  return min < 1 ? null : { id: run.id, at: left ? now : run.end ?? now, min, what: run.what };
}
export const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const text = (r) => typeof r.id === 'string' && !!r.id && typeof r.what === 'string' && r.what.length <= 40;
export const validRun = (r) => !!r && text(r) && LENGTHS.includes(r.min) && (Number.isFinite(r.end) !== Number.isFinite(r.left));
export const valid = (r) => !!r && text(r) && Number.isFinite(r.at) && Number.isInteger(r.min) && r.min >= 1 && r.min <= 50;

/** 今日までの7日。古い順 */
export function week(list, now) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - 6 + i);
    const next = new Date(d); next.setDate(next.getDate() + 1);
    const burns = list.filter((r) => r.at >= +d && r.at < +next).sort((a, b) => a.at - b.at);
    return { day: d, burns, min: burns.reduce((s, r) => s + r.min, 0) };
  });
}
export const span = (min) => (min < 60 ? `${min}分` : `${Math.floor(min / 60)}時間${min % 60 ? `${min % 60}分` : ''}`);
