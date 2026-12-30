import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOKS, SHELVES } from '../public/services.js';
import { dayOf, grade, makeQuestion, mergeRecords, pickRound } from '../public/quiz.js';

const T = 20000;

test('本の一覧: id・名前の重複や、書き忘れがない', () => {
  for (const key of ['id', 'aws', 'azure', 'short', 'does']) assert.equal(new Set(BOOKS.map((b) => b[key])).size, BOOKS.length, key);
  const ids = new Set(BOOKS.map((b) => b.id));
  for (const b of BOOKS) {
    assert.ok(SHELVES.some((s) => s.id === b.shelf), b.id);
    assert.ok(b.does && b.diff && b.short.length <= 15, b.id);
    for (const n of b.near) assert.ok(ids.has(n) && n !== b.id, `${b.id} の near: ${n}`);
  }
});

test('問題文に、答えのサービス名が出てこない', () => {
  for (const b of BOOKS) {
    for (const name of [b.short, b.aws.replace(/^(Amazon|AWS) /, ''), b.azure.replace(/^(Azure|Microsoft) /, '')]) {
      assert.ok(!b.does.toLowerCase().includes(name.toLowerCase()), `${b.id}: ${name}`);
    }
  }
});

test('4択: 答えが必ず1つ入り、紛らわしい本は出ない', () => {
  const kinds = new Set();
  for (const b of BOOKS) for (let i = 0; i < 40; i++) {
    const q = makeQuestion(b, BOOKS);
    kinds.add(q.kind);
    assert.equal(new Set(q.choices).size, 4);
    assert.equal(q.choices.filter((c) => c === q.answer).length, 1);
    const ids = q.choices.map((c) => BOOKS.find((x) => x[q.cloud] === c));
    for (const x of ids) if (x !== b) assert.ok(!b.near.includes(x.id) && !x.near.includes(b.id), `${b.id} と ${x.id}`);
  }
  assert.equal(kinds.size, 4);
});

test('覚え具合: 正解で間があき、間違えると最初に戻る', () => {
  let r, day = T;
  const gaps = [];
  for (let i = 0; i < 6; i++) { r = grade(r, true, day, i); gaps.push(r.due - day); day = r.due; }
  assert.deepEqual(gaps, [1, 3, 7, 14, 30, 30]);
  assert.deepEqual(grade(r, false, day, 9), { level: 0, due: day, at: 9 });
});

test('予定より早い復習で正解しても、覚え具合は変わらない', () => {
  const r = { level: 2, due: T + 3, at: 1 };
  assert.equal(grade(r, true, T), r);
  assert.equal(grade(r, false, T).level, 0);
});

test('出題: 復習が先、次に新しい本。最初の1回は全部の棚から出る', () => {
  const first = pickRound(BOOKS, {}, T);
  assert.equal(first.length, 10);
  assert.equal(new Set(first.map((b) => b.shelf)).size, SHELVES.length);
  const records = { cost: { level: 1, due: T, at: 1 }, ocr: { level: 1, due: T - 2, at: 1 }, vm: { level: 3, due: T + 5, at: 1 } };
  const next = pickRound(BOOKS, records, T).map((b) => b.id);
  assert.deepEqual(next.slice(0, 2), ['ocr', 'cost']);
  assert.ok(!next.includes('vm'));
});

test('出題: 今日の分が終わっていれば、近い予定から前倒しする', () => {
  const records = Object.fromEntries(BOOKS.map((b, i) => [b.id, { level: 1, due: T + 1 + i, at: 1 }]));
  assert.deepEqual(pickRound(BOOKS, records, T).map((b) => b.id), BOOKS.slice(0, 10).map((b) => b.id));
});

test('日付は端末の暦で数える', () => {
  assert.equal(dayOf(new Date(2027, 0, 1, 0, 1)) - dayOf(new Date(2026, 11, 31, 23, 59)), 1);
});

test('記録の合体: 新しい方を残し、壊れた記録は捨てる', () => {
  const a = { vm: { level: 1, due: 5, at: 10 }, cdn: { level: 2, due: 5, at: 50 } };
  const b = { vm: { level: 0, due: 4, at: 20 }, cdn: { level: 1, due: 5, at: 40 }, dns: { level: 99, due: 1, at: 1 }, l4: null, l7: 'x' };
  assert.deepEqual(mergeRecords(a, b), { vm: b.vm, cdn: a.cdn });
  assert.deepEqual(mergeRecords({}, null), {});
});
