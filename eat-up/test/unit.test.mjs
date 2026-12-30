import test from 'node:test';
import assert from 'node:assert/strict';
import { FOODS, addDays, daysLeft, iconOf, inFridge, isKey, leftText, shelfOf, tally, valid } from '../public/foods.js';
import { dishPrompt, readDish, usable } from '../public/ai.js';
import { createNotes } from '../public/notes.js';

const T = '2026-12-30';
let n = 0;
const item = (name, left, more = {}) => ({ id: `i${++n}`, at: n, name, kind: 'milk', until: addDays(T, left), type: 'best', state: 'have', ...more });
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('期限までの日数は、月と年をまたいでも正しい', () => {
  assert.equal(addDays(T, 3), '2027-01-02');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(daysLeft({ until: '2027-01-02' }, T), 3);
  assert.equal(isKey('2026-02-30'), false);
});

test('棚の分け方と言葉', () => {
  assert.deepEqual([-1, 0, 1, 3, 4].map((d) => shelfOf(item('x', d), T)), ['past', 'today', 'soon', 'soon', 'later']);
  assert.deepEqual([-2, 0, 1, 5].map((d) => leftText(item('x', d), T)), ['2日すぎた', '今日まで', '明日まで', 'あと5日']);
});

test('期限の近い順に並び、食べたものは入らない。今月の数を数える', () => {
  const list = [item('c', 5), item('a', 0), item('b', 2), item('d', 0, { state: 'eaten', done: T }), item('e', 0, { state: 'binned', done: '2026-11-30' })];
  assert.deepEqual(inFridge(list).map((i) => i.name), ['a', 'b', 'c']);
  assert.deepEqual(tally(list, T), { eaten: 1, binned: 0 });
});

test('食べ物の一覧に、もれや重なりがない', () => {
  assert.equal(new Set(FOODS.map((f) => f.id)).size, FOODS.length);
  for (const f of FOODS) { assert.ok(f.days > 0 && ['use', 'best'].includes(f.type)); if (f.id !== 'box') assert.notEqual(iconOf(f.id), iconOf('?'), f.id); }
});

test('AIには、期限がすぎたものを渡さない', () => {
  const list = usable([item('古い肉', -1), item('卵', 2), item('豆腐', 0)], T);
  assert.deepEqual(list.map((i) => i.name), ['豆腐', '卵']);
  assert.ok(!dishPrompt(list, T).includes('古い肉'));
});

test('AIの返事は、冷蔵庫にあるものだけを「使うもの」にする', () => {
  const list = [item('卵', 2)];
  assert.deepEqual(readDish({ dish: '卵焼き', uses: ['卵', 'ない物'], extra: 'だめ', steps: ['焼く', 3] }, list), { dish: '卵焼き', uses: ['卵'], extra: [], steps: ['焼く'] });
  for (const bad of [null, 'x', {}, { dish: '卵焼き', uses: ['ない物'], steps: ['焼く'] }, { dish: '卵焼き', uses: ['卵'], steps: [] }]) assert.equal(readDish(bad, list), null);
});

test('送れなかった分は端末に残り、つながったら送る。こわれた記録は読まない', async () => {
  const storage = memory(), a = item('牛乳', 3), sent = new Map();
  await createNotes({ storage, name: 'eat-up', valid }).put(a);
  storage.setItem('eat-up.unsent', JSON.stringify({ ...JSON.parse(storage.getItem('eat-up.unsent')), z: { id: 'z', name: 'こわれた' } }));
  const again = createNotes({ storage, name: 'eat-up', valid });
  assert.deepEqual(again.list, [a]);
  await again.connect({ doc: (p) => ({ set: async (v) => { sent.set(p, v); } }), collection: () => ({ onSnapshot() {} }) });
  assert.deepEqual([...sent], [[`items/${a.id}`, a]]);
  assert.equal(storage.getItem('eat-up.unsent'), '{}');
});
