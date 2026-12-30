import test from 'node:test';
import assert from 'node:assert/strict';
import { between, dayIn, inMonth, nextOf, readYen, totals, valid } from '../public/bills.js';

let n = 0;
const bill = (name, yen, day, more = {}) => ({ id: `b${++n}`, at: n, name, yen, cycle: 'month', day, month: 1, state: 'keep', ...more });

test('31日払いは、短い月では月末になる。うるう年も正しい', () => {
  const b = bill('家賃', 80000, 31);
  assert.deepEqual([dayIn(b, 2027, 1), dayIn(b, 2027, 2), dayIn(b, 2028, 2), dayIn(b, 2027, 4)], [31, 28, 29, 30]);
  const y = bill('会費', 5000, 29, { cycle: 'year', month: 2 });
  assert.deepEqual([dayIn(y, 2027, 2), dayIn(y, 2028, 2), dayIn(y, 2027, 3)], [28, 29, null]);
});

test('次に払う日は、今日を含み、年をまたぐ', () => {
  assert.equal(nextOf(bill('a', 1, 30), '2026-12-30'), '2026-12-30');
  assert.equal(nextOf(bill('a', 1, 29), '2026-12-30'), '2027-01-29');
  assert.equal(nextOf(bill('a', 1, 1, { cycle: 'year', month: 12 }), '2026-12-30'), '2027-12-01');
  assert.equal(nextOf(bill('a', 1, 31), '2027-02-10'), '2027-02-28');
  assert.equal(between('2026-12-30', '2027-01-29'), 30);
});

test('合計。やめたものは入れず、別に数える', () => {
  const list = [bill('a', 1000, 1), bill('b', 500, 2, { state: 'doubt' }), bill('c', 6000, 3, { cycle: 'year' }), bill('d', 700, 4, { state: 'ended', ended: '2026-11-01' })];
  assert.deepEqual(totals(list), { year: 24000, month: 2000, doubt: 6000, ended: 8400 });
  assert.deepEqual(totals([]), { year: 0, month: 0, doubt: 0, ended: 0 });
});

test('その月の支払いは日の順で、毎年のものは、その月だけ', () => {
  const list = [bill('おそい', 1, 31), bill('はやい', 1, 2), bill('毎年', 1, 5, { cycle: 'year', month: 2 })];
  assert.deepEqual(inMonth(list, 2027, 2).map((p) => [p.bill.name, p.day]), [['はやい', 2], ['毎年', 5], ['おそい', 28]]);
  assert.equal(inMonth(list, 2027, 1).length, 2);
});

test('金額の読み取り', () => {
  assert.deepEqual(['1490', '1,490円', '¥1 490', '１，４９０'].map(readYen), [1490, 1490, 1490, 1490]);
  for (const bad of ['', '0', '-5', '1.5', 'abc', '100000000']) assert.equal(readYen(bad), null, bad);
});

test('こわれた記録は読まない', () => {
  assert.ok(valid(bill('a', 1, 1)));
  for (const bad of [{ yen: 0 }, { yen: '100' }, { day: 32 }, { month: 0 }, { cycle: 'week' }, { state: 'ended' }, { name: '' }]) assert.equal(valid(bill('a', 1, 1, bad)), false, JSON.stringify(bad));
});
