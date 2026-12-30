import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../public/store.js';

const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const tick = () => new Promise((r) => setTimeout(r, 5));

// 2台の端末がつながる、にせのデータベース
function fakeDb(data) {
  const subs = [];
  const snap = (fromCache = false) => ({ exists: !!data, data: () => data, metadata: { fromCache } });
  const db = {
    sets: 0, cache: false,
    doc: () => ({
      get: async () => snap(db.cache),
      set: async (v) => { data = structuredClone(v); db.sets++; subs.forEach((f) => f(snap())); },
      onSnapshot: (f) => { subs.push(f); f(snap(db.cache)); return () => {}; },
    }),
    get value() { return data; },
  };
  return db;
}
const rec = (level, at) => ({ level, due: 1, at });

test('端末に保存し、開き直しても残る', () => {
  const storage = memory();
  createStore({ storage }).save('vm', rec(1, 1));
  assert.deepEqual(createStore({ storage }).records, { vm: rec(1, 1) });
});

test('保存できない端末や、壊れた保存でも動く', () => {
  const s = createStore({ storage: null });
  s.save('vm', rec(1, 1));
  assert.equal(s.records.vm.level, 1);
  assert.deepEqual(createStore({ storage: memory({ 'cloud-shelf.records': '{こわれた' }) }).records, {});
});

test('MacとiPhoneの記録が、両方向に合わさる', async () => {
  const db = fakeDb(null);
  let drawn = 0;
  const mac = createStore({ storage: memory() });
  const phone = createStore({ storage: memory(), onChange: () => drawn++ });
  mac.save('vm', rec(1, 1));
  mac.connect(db); phone.connect(db);
  await tick();
  assert.deepEqual(phone.records, { vm: rec(1, 1) });
  assert.ok(drawn >= 1);
  await Promise.all([phone.save('cdn', rec(2, 5)), mac.save('dns', rec(3, 6))]);
  await tick();
  assert.deepEqual(mac.records, phone.records);
  assert.deepEqual(Object.keys(db.value.records).sort(), ['cdn', 'dns', 'vm']);
  const sets = db.sets;
  await tick();
  assert.equal(db.sets, sets, '書き込みを繰り返さない');
});

test('古い控えしか読めないときは、上書きしない', async () => {
  const db = fakeDb({ records: { vm: rec(4, 100) } });
  db.cache = true;
  const s = createStore({ storage: memory() });
  s.connect(db);
  await s.save('cdn', rec(1, 5));
  assert.equal(db.sets, 0);
  db.cache = false;
  await s.save('dns', rec(1, 6));
  assert.deepEqual(Object.keys(db.value.records).sort(), ['cdn', 'dns', 'vm']);
});
