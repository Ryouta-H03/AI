import test from 'node:test';
import assert from 'node:assert/strict';
import { HOURS, LAST, MINUTES, expression, nextRuns, pack, seen, words } from '../public/cron.js';

/* 作った式を、別に書いた読み取り機で読み、本当にその日時に動くかを確かめる */
const NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const hit = (field, v, min, max) => field === '*' || field === '?' || field.split(',').some((part) => {
  const [range, every] = part.split('/'), num = (s) => (NAMES.includes(s) ? NAMES.indexOf(s) : Number(s));
  const [a, b] = range === '*' ? [min, max] : range.includes('-') ? range.split('-').map(num) : [num(range), every ? max : num(range)];
  return v >= a && v <= b && (v - a) % Number(every ?? 1) === 0;
});
function runs(text, utc, since, n) {
  const f = text.replace(/^cron\((.*)\)$/, '$1').split(' '), azure = f.length === 6 && !text.startsWith('cron(');
  if (azure) assert.equal(f.shift(), '0');
  if (text.startsWith('cron(')) { assert.equal(f.length, 6); assert.equal([f[2], f[4]].filter((x) => x === '?').length, 1, text); assert.equal(f.pop(), '*'); }
  assert.equal(f.length, 5);
  const out = [];
  for (let t = (Math.floor(since / 6e4) + 1) * 6e4, i = 0; out.length < n && i < 6e5; i++, t += 6e4) {
    const d = new Date(t + (utc ? 0 : 9 * 36e5)), last = new Date(+d + 864e5).getUTCDate() === 1;
    if (hit(f[0], d.getUTCMinutes(), 0, 59) && hit(f[1], d.getUTCHours(), 0, 23) && (f[2] === 'L' ? last : hit(f[2], d.getUTCDate(), 1, 31)) && hit(f[4], d.getUTCDay(), 0, 6)) out.push(t);
  }
  return out;
}
const PLACES = [['aws', false], ['aws', true], ['azure', true], ['cron', true], ['cron', false]];
const SINCE = Date.parse('2027-12-30T10:07:00+09:00'); // 年末から、うるう年の2月をまたぐ
const base = { h: 8, m: 5, dows: [1], dom: 1, every: 15 };

test('どの予定でも、作った式は「次に動く日時」と同じ時に動く', () => {
  const plans = [];
  for (const h of [0, 8, 9, 23]) {
    plans.push({ ...base, type: 'daily', h });
    for (const dows of [[0], [1], [1, 2, 3, 4, 5], [6, 0], [0, 3, 6]]) plans.push({ ...base, type: 'weekly', h, dows });
    for (const dom of [1, 2, 15, 28, LAST]) plans.push({ ...base, type: 'monthly', h, dom });
  }
  for (const every of HOURS) plans.push({ ...base, type: 'hours', every });
  for (const every of MINUTES) plans.push({ ...base, type: 'minutes', every });
  let checked = 0;
  for (const p of plans) for (const [kind, utc] of PLACES) {
    const x = expression(p, kind, utc);
    if (!x.text) { assert.ok(p.type === 'monthly' && x.why, words(p)); continue; }
    assert.deepEqual(runs(x.text, utc, SINCE, 4), nextRuns(p, SINCE, 4), `${words(p)} ${kind} ${utc} ${x.text}`);
    checked++;
  }
  assert.ok(checked > 200, String(checked));
});

test('よくある予定の式', () => {
  const weekday = { ...base, type: 'weekly', h: 8, m: 0, dows: [1, 2, 3, 4, 5] };
  assert.equal(expression(weekday, 'aws', false).text, 'cron(0 8 ? * MON-FRI *)');
  assert.equal(expression(weekday, 'aws', true).text, 'cron(0 23 ? * SUN-THU *)');
  assert.equal(expression(weekday, 'azure', true).text, '0 0 23 * * 0-4');
  assert.equal(expression(weekday, 'cron', false).text, '0 8 * * 1-5');
  assert.equal(expression({ ...base, type: 'minutes' }, 'cron', true).text, '*/15 * * * *');
  assert.equal(expression({ ...base, type: 'monthly' }, 'aws', true).text, 'cron(5 23 L * ? *)');
});

test('書けない予定は、式を出さずに理由を返す', () => {
  const p = { ...base, type: 'monthly' };
  for (const kind of ['cron', 'azure']) { assert.match(expression(p, kind, true).why, /前の月の末日/); assert.match(expression({ ...p, dom: LAST }, kind, false).why, /月末/); }
  assert.match(expression({ ...p, dom: LAST }, 'aws', true).why, /Scheduler/);
  assert.equal(expression({ ...p, dom: LAST }, 'aws', false).text, 'cron(5 8 L * ? *)');
});

test('言葉と、時計の見え方', () => {
  assert.equal(words({ ...base, type: 'weekly', dows: [5, 1, 2, 3, 4] }), '毎週 月から金曜 8時05分');
  assert.equal(words({ ...base, type: 'monthly', dom: LAST, m: 0 }), '毎月 月末 8時');
  assert.equal(pack([0, 1, 3, 4, 5]), '0,1,3-5');
  const t = Date.parse('2027-01-04T08:00:00+09:00');
  assert.deepEqual([seen(t, false).dow, seen(t, false).time, seen(t, true).dow, seen(t, true).time], ['月', '8:00', '日', '23:00']);
});
