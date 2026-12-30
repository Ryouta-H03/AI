import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, KINDS, PLACES, listOf, newTrip, valid } from '../public/items.js';

const has = (t, id) => listOf(t).find((i) => i.id === id);

test('一覧に、もれや重なりがない', () => {
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  for (const i of ITEMS) { assert.ok(PLACES.some((p) => p[0] === i.place), i.id); assert.ok(!i.when || KINDS.some((k) => k[0] === i.when), i.id); }
  for (const [k] of KINDS) assert.ok(ITEMS.some((i) => i.when === k), k);
});
test('服の数は泊数で決まり、洗濯を考えて6つまで', () => {
  assert.deepEqual([1, 2, 5, 30].map((nights) => has({ ...newTrip(), nights }, 'under').count), [2, 3, 6, 6]);
  assert.deepEqual([1, 3, 30].map((nights) => has({ ...newTrip(), nights }, 'pants').count), [1, 2, 3]);
});
test('旅の種類で増え、外したものは出ない', () => {
  assert.equal(has(newTrip(), 'pass'), undefined);
  assert.ok(has({ ...newTrip(), kinds: ['abroad'] }, 'pass'));
  assert.equal(has({ ...newTrip(), skip: ['rain'] }, 'rain'), undefined);
});
test('次の旅には、自分で足したものと外したものが引きつがれ、印と種類は消える', () => {
  const old = { ...newTrip(), at: 5, nights: 4, kinds: ['work'], skip: ['rain'], own: [{ id: 'o', name: 'カメラ' }], packed: ['o'], back: true };
  assert.deepEqual(newTrip(old), { id: 'trip', at: 0, nights: 4, kinds: [], skip: ['rain'], own: [{ id: 'o', name: 'カメラ' }], packed: [], back: false });
  assert.ok(valid(old));
});
test('こわれた記録は読まない', () => {
  for (const bad of [{ nights: 0 }, { kinds: 'work' }, { packed: [1] }, { own: [{ id: 'a', name: '' }] }, { back: 1 }, { id: 'x' }]) assert.equal(valid({ ...newTrip(), ...bad }), false, JSON.stringify(bad));
});
