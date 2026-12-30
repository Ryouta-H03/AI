// 「毎週月曜の8時」のような予定から、cronの式を作る。時刻は日本時間で入れる。日本時間は、UTCより9時間進んでいる。
// 書き方の決まりは、公式の説明で確かめたもの(2026年12月)。
//   EventBridge:     https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-scheduled-rule-pattern.html
//   Scheduler:       https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html
//   Azure Functions: https://learn.microsoft.com/azure/azure-functions/functions-bindings-timer
export const DOW = ['日', '月', '火', '水', '木', '金', '土'];
export const LAST = 0; // 毎月の「月末」
export const MINUTES = [5, 10, 15, 20, 30], HOURS = [1, 2, 3, 4, 6, 8, 12];

/** 続いた数を「1-5」にまとめる。2つまでは並べて書く */
export function pack(list, name = String) {
  const out = [];
  for (let i = 0; i < list.length;) {
    let j = i;
    while (list[j + 1] === list[j] + 1) j++;
    if (j - i >= 2) out.push(`${name(list[i])}-${name(list[j])}`); else for (let k = i; k <= j; k++) out.push(name(list[k]));
    i = j + 1;
  }
  return out.join(',');
}
const step = (n, aws) => (n === 1 ? '*' : `${aws ? '0' : '*'}/${n}`);
const EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** 式を作る。kind: cron | aws | azure、utc: 動かす所の時計がUTCか。書けないときは { why } */
export function expression(plan, kind, utc) {
  const aws = kind === 'aws', shift = utc ? 9 : 0;
  const put = (m, h, dom, dow) => ({ text: aws ? `cron(${m} ${h} ${dow === '*' ? dom : '?'} * ${dow === '*' ? '?' : dow} *)` : `${kind === 'azure' ? '0 ' : ''}${m} ${h} ${dom} * ${dow}` });
  if (plan.type === 'minutes') return put(step(plan.every, aws), '*', '*', '*');
  if (plan.type === 'hours') {
    const hours = Array.from({ length: 24 / plan.every }, (_, i) => (i * plan.every - shift + 24) % 24).sort((a, b) => a - b);
    return put(plan.m, hours[0] === 0 ? step(plan.every, aws) : hours.join(','), '*', '*');
  }
  const h = (plan.h - shift + 24) % 24, before = plan.h < shift; // before: UTCでは前の日になる
  if (plan.type === 'daily') return put(plan.m, h, '*', '*');
  if (plan.type === 'weekly') return put(plan.m, h, '*', pack(plan.dows.map((d) => (d - (before ? 1 : 0) + 7) % 7).sort((a, b) => a - b), aws ? (d) => EN[d] : String));
  // 毎月
  if (plan.dom === LAST) {
    if (!aws) return { why: 'この形には「月末」の書き方がありません。28日から31日に毎日動かし、プログラムの中で「明日が1日か」を確かめます。' };
    return before ? { why: '日本の月末のこの時刻は、UTCでは月末の前の日です。それを表す書き方が確かめられないため、EventBridge Schedulerで日本時間を選んでください。' } : put(plan.m, h, 'L', '*');
  }
  if (!before) return put(plan.m, h, plan.dom, '*');
  if (plan.dom > 1) return put(plan.m, h, plan.dom - 1, '*');
  return aws ? put(plan.m, h, 'L', '*') : { why: '日本の1日のこの時刻は、UTCでは前の月の末日です。この形には「月末」の書き方がないので、9時以降にするか、時計を日本時間にしてください。' };
}

const JST = 9 * 36e5;
/** 次に動く時刻(ミリ秒)を、n回分。sinceよりあとのもの */
export function nextRuns(plan, since, n = 5) {
  const out = [], unit = plan.type === 'minutes' ? plan.every * 6e4 : 0;
  if (unit) { for (let t = (Math.floor(since / unit) + 1) * unit; out.length < n; t += unit) out.push(t); return out; }
  const d0 = Math.floor((since + JST) / 864e5);
  for (let i = 0; out.length < n && i < 800; i++) {
    const at = (d0 + i) * 864e5, d = new Date(at), last = new Date(at + 864e5).getUTCDate() === 1;
    if (plan.type === 'weekly' && !plan.dows.includes(d.getUTCDay())) continue;
    if (plan.type === 'monthly' && !(plan.dom === LAST ? last : d.getUTCDate() === plan.dom)) continue;
    const hours = plan.type === 'hours' ? Array.from({ length: 24 / plan.every }, (_, k) => k * plan.every) : [plan.h];
    for (const h of hours) { const t = at + (h * 60 + plan.m) * 6e4 - JST; if (t > since && out.length < n) out.push(t); }
  }
  return out;
}
const two = (x) => String(x).padStart(2, '0');
/** 予定を言葉にする */
export function words(plan) {
  if (plan.type === 'minutes') return `${plan.every}分ごと`;
  if (plan.type === 'hours') return `${plan.every === 1 ? '毎時' : `0時から${plan.every}時間ごと、`}${plan.m}分`;
  const time = `${plan.h}時${plan.m ? `${two(plan.m)}分` : ''}`;
  if (plan.type === 'daily') return `毎日 ${time}`;
  if (plan.type === 'weekly') return `毎週 ${pack([...plan.dows].sort((a, b) => a - b), (d) => DOW[d]).replaceAll(',', '・').replaceAll('-', 'から')}曜 ${time}`;
  return `毎月 ${plan.dom === LAST ? '月末' : `${plan.dom}日`} ${time}`;
}
/** その時刻の、日本かUTCでの見え方 */
export function seen(t, utc) {
  const d = new Date(t + (utc ? 0 : JST));
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: DOW[d.getUTCDay()], h: d.getUTCHours(), m: d.getUTCMinutes(), time: `${d.getUTCHours()}:${two(d.getUTCMinutes())}` };
}
