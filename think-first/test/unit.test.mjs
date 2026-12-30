import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS, questionOf } from '../public/questions.js';
import { answerPrompt, comparePrompt, messageOf, readCompare } from '../public/ai.js';
import { createNotes } from '../public/notes.js';

test('問いは重複がなく、日ごとに変わり、一周する', () => {
  assert.equal(new Set(QUESTIONS).size, QUESTIONS.length);
  const a = questionOf(new Date(2026, 11, 31, 23)), b = questionOf(new Date(2027, 0, 1, 1));
  assert.notEqual(a, b);
  assert.equal(questionOf(new Date(2026, 11, 31), 1), b);
  assert.equal(questionOf(new Date(2026, 11, 31), QUESTIONS.length), a);
});

test('AIに答えを頼むとき、本人の答えは渡さない', () => {
  assert.equal(answerPrompt.length, 1);
  const p = comparePrompt('問いA', '本人B', 'AIのC');
  for (const s of ['問いA', '本人B', 'AIのC']) assert.ok(p.includes(s));
});

test('くらべた結果: 形をそろえ、使えないものは捨てる', () => {
  assert.deepEqual(readCompare({ both: ['a', 1, ' '], mine: 'x', ai: ['1', '2', '3', '4'], next: ' 次 ' }), { both: ['a'], mine: [], ai: ['1', '2', '3'], next: '次' });
  for (const bad of [null, 'x', [], {}, { both: [] }]) assert.equal(readCompare(bad), null);
});

test('失敗の理由ごとに、案内が出る', () => {
  assert.notEqual(messageOf('rate_limited'), messageOf('zzz'));
  assert.ok(messageOf(undefined));
});

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const valid = (n) => !!n?.id;
function fakeDb() {
  const data = new Map(), subs = [];
  const tell = () => subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })) }));
  return { data, fail: false,
    doc(path) { const db = this; return { async set(v) { if (db.fail) throw { code: 'permission_denied' }; data.set(path, v); tell(); }, async delete() { if (db.fail) throw { code: 'x' }; data.delete(path); tell(); } }; },
    collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
}

test('きろく: つながる前に書いた分も、つながったら送られる', async () => {
  const storage = memory(), db = fakeDb();
  await createNotes({ storage, name: 't', valid }).put({ id: 'a', at: 1 });
  const n = createNotes({ storage, name: 't', valid });
  assert.equal(n.list.length, 1);
  await n.connect(db);
  assert.ok(db.data.has('notes/a'));
  assert.equal(createNotes({ storage, name: 't', valid }).list.length, 0, '送れた分は端末に残さない');
  await n.put({ id: 'b', at: 2 });
  assert.deepEqual(n.list.map((x) => x.id), ['b', 'a']);
  await n.remove('a');
  assert.deepEqual([...db.data.keys()], ['notes/b']);
});

test('きろく: 送れなくても消えず、消せなければ元に戻る', async () => {
  const storage = memory(), db = fakeDb();
  const n = createNotes({ storage, name: 't', valid });
  await n.connect(db);
  await n.put({ id: 'a', at: 1 });
  db.fail = true;
  await n.put({ id: 'b', at: 2 });
  assert.equal(createNotes({ storage, name: 't', valid }).list[0].id, 'b');
  assert.equal(await n.remove('a'), false);
  assert.equal(n.list.length, 2);
});
