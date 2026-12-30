import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, isKey, keyOf, lookBack, monthGrid, skyOf } from '../public/days.js';
import { createDiary, isEmpty, toText, valid } from '../public/diary.js';

test('日付: 月またぎ、年またぎ、うるう年', () => {
  assert.equal(addDays('2027-01-01', -1), '2026-12-31');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addMonths('2026-03-31', -1), '2026-02-28');
  assert.equal(addMonths('2028-02-29', -12), '2027-02-28');
  assert.equal(addMonths('2026-01-15', -1), '2025-12-15');
  assert.equal(keyOf(new Date(2026, 11, 30, 23, 59)), '2026-12-30');
  assert.deepEqual(['2026-02-30', '2026-2-3', 'x', null].map(isKey), [false, false, false, false]);
});

test('ふり返る日と、月の表と、空の色', () => {
  const back = Object.fromEntries(lookBack('2026-12-30'));
  assert.equal(back['1週間前'], '2026-12-23');
  assert.equal(back['1年前の今日'], '2025-12-30');
  const g = monthGrid(2026, 11);
  assert.equal(g.length % 7, 0);
  assert.equal(g.indexOf('2026-12-01'), new Date(2026, 11, 1).getDay());
  assert.equal(g.filter(Boolean).length, 31);
  assert.deepEqual([4, 7, 12, 17, 22].map(skyOf), ['night', 'morning', 'noon', 'evening', 'night']);
});

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const entry = (id, good, at) => ({ id, good, noticed: '', next: '', done: false, at });
function fakeDb() {
  const data = new Map(), subs = [];
  const tell = () => subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })), metadata: { fromCache: false } }));
  const db = { data, fail: false, cache: false,
    doc: (p) => ({
      get: async () => ({ exists: data.has(p), data: () => data.get(p), metadata: { fromCache: db.cache } }),
      set: async (v) => { if (db.fail) throw { code: 'x' }; data.set(p, v); tell(); },
    }),
    collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
  return db;
}

test('保存: 端末に残し、つながったら送る', async () => {
  const storage = memory(), db = fakeDb();
  assert.equal(await createDiary({ storage }).put(entry('2026-12-29', 'a', 1)), 'local');
  const d = createDiary({ storage });
  await d.connect(db);
  assert.ok(db.data.has('days/2026-12-29'));
  assert.equal(createDiary({ storage }).get('2026-12-29'), undefined);
  assert.equal(await d.put(entry('2026-12-30', 'b', 2)), 'sent');
  assert.deepEqual(d.days.map((x) => x.id), ['2026-12-30', '2026-12-29']);
  assert.equal(await createDiary({ storage: null }).put(entry('2026-12-30', 'b', 2)), 'none');
});

test('保存: ほかの端末であとから書いた日記を、古い内容で上書きしない', async () => {
  const storage = memory(), db = fakeDb();
  db.data.set('days/2026-12-30', entry('2026-12-30', '新しい', 100));
  const d = createDiary({ storage });
  await d.put(entry('2026-12-30', '古い', 50));
  await d.connect(db);
  assert.equal(db.data.get('days/2026-12-30').good, '新しい');
  assert.equal(d.get('2026-12-30').good, '新しい');
});

test('保存: 送れないとき、控えしか読めないときは、端末に残す', async () => {
  const storage = memory(), db = fakeDb();
  const d = createDiary({ storage });
  await d.connect(db);
  db.fail = true;
  assert.equal(await d.put(entry('2026-12-30', 'a', 1)), 'local');
  db.fail = false; db.cache = true;
  assert.equal(await d.put(entry('2026-12-29', 'b', 2)), 'local');
  assert.equal(createDiary({ storage }).days.length, 2);
  assert.equal(db.data.size, 0);
});

test('壊れた日記は読まない。空の日記は数えない。書き出せる', () => {
  assert.equal(valid({ id: '2026-13-01', good: '', noticed: '', next: '', at: 1 }), false);
  assert.equal(isEmpty(entry('2026-12-30', ' ', 1)), true);
  assert.equal(toText([{ ...entry('2026-12-30', '晴れた', 1), next: '掃除', done: true }]), '2026-12-30\nよかったこと: 晴れた\n明日やること: 掃除(できた)');
});
