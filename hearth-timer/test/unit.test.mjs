import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN, begin, clock, isOver, leftOf, pause, record, resume, span, valid, validRun, week } from '../public/timer.js';

const T = new Date(2026, 11, 30, 10, 0).getTime();

test('残り時間は、終わりの時刻から数える', () => {
  const r = begin('a', '勉強', 25, T);
  assert.equal(leftOf(r, T + 10 * MIN), 15 * MIN);
  assert.equal(leftOf(r, T - MIN), 25 * MIN); // 端末の時計が戻っても、増えない
  assert.equal(isOver(r, T + 25 * MIN), true);
  assert.deepEqual([25 * MIN, 61_000, 500, 0].map(clock), ['25:00', '1:01', '0:01', '0:00']);
});

test('ひと休みの間は減らず、続けると残りから始まる', () => {
  const p = pause(begin('a', '', 25, T), T + 5 * MIN);
  assert.equal(leftOf(p, T + 99 * MIN), 20 * MIN);
  const r = resume(p, T + 99 * MIN);
  assert.equal(r.end, T + 119 * MIN);
  assert.ok(validRun(p) && validRun(r));
});

test('記録: 終わったら全部、途中なら燃えた分だけ。閉じている間に終わっても、終わった時刻で残る', () => {
  const r = begin('a', 'x', 25, T);
  assert.deepEqual(record(r, T + 500 * MIN), { id: 'a', at: T + 25 * MIN, min: 25, what: 'x' });
  assert.deepEqual(record(r, T + 7.5 * MIN), { id: 'a', at: T + 7.5 * MIN, min: 7, what: 'x' });
  assert.equal(record(r, T + 0.5 * MIN), null);
});

test('7日分を、日ごとに分ける', () => {
  const at = (d, h) => new Date(2026, 11, d, h).getTime(), b = (t, min) => ({ id: String(t), at: t, min, what: '' });
  const w = week([b(at(30, 0), 25), b(at(30, 9), 15), b(at(29, 23), 50), b(at(24, 0), 15), b(at(23, 23), 50)], T);
  assert.deepEqual(w.map((d) => d.min), [15, 0, 0, 0, 0, 50, 40]);
  assert.deepEqual([45, 60, 125].map(span), ['45分', '1時間', '2時間5分']);
});

test('こわれた記録は読まない', () => {
  assert.ok(valid({ id: 'a', at: 1, min: 25, what: '' }));
  for (const bad of [null, { id: 'a', at: 1, min: 0, what: '' }, { id: 'a', at: 1, min: 25 }, { id: '', at: 1, min: 25, what: '' }]) assert.equal(valid(bad), false);
  for (const bad of [null, { id: 'a', what: '', min: 25 }, { id: 'a', what: '', min: 999, end: 1 }, { id: 'a', what: '', min: 25, end: 1, left: 1 }]) assert.equal(validRun(bad), false);
});
