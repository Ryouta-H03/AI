import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, LEVELS, valid } from '../public/cases.js';

test('どの事件にも、手がかり、原因、説明がそろっている', () => {
  assert.equal(new Set(CASES.map((c) => c.id)).size, CASES.length);
  for (const c of CASES) {
    assert.ok(LEVELS[c.level], c.id);
    for (const k of ['title', 'report', 'hint', 'fix', 'tip']) assert.ok(c[k]?.length > 3, `${c.id} ${k}`);
    assert.ok(c.clue.length && c.clue.every((i) => c.log[i]), c.id);
    assert.equal(c.causes.length, c.why.length, c.id);
    assert.ok(c.causes[c.answer], c.id);
    assert.equal((c.fix.match(/`/g) ?? []).length % 2, 0, c.id);
    for (const i of Object.keys(c.near)) assert.ok(c.log[i] && !c.clue.includes(Number(i)), `${c.id} near ${i}`);
  }
});

test('ログの時刻は、順番に並んでいる', () => {
  for (const c of CASES) { const t = c.log.map((l) => l[0]); assert.deepEqual(t, [...t].sort(), c.id); }
});

test('ログに、本物かもしれないアドレスを書かない', () => {
  const ok = /^(10\.|203\.0\.113\.|198\.51\.100\.|192\.0\.2\.)/;
  for (const c of CASES) for (const [, text] of c.log) {
    for (const ip of text.match(/\b\d+\.\d+\.\d+\.\d+\b/g) ?? []) assert.match(ip, ok, c.id);
    for (const host of text.match(/\b[a-z.]+\.(com|net|org|jp)\b/g) ?? []) assert.match(host, /(example|exmaple)\.(com|net|org)$/, c.id);
  }
});

test('正解の場所が、かたよらない', () => {
  const n = {};
  for (const c of CASES) n[c.answer] = (n[c.answer] ?? 0) + 1;
  assert.ok(Object.keys(n).length >= 3 && Math.max(...Object.values(n)) <= CASES.length / 2, JSON.stringify(n));
});

test('こわれた記録は読まない', () => {
  assert.ok(valid({ id: 'disk', at: 1, miss: 0 }));
  for (const bad of [null, {}, { id: 'nai', at: 1, miss: 0 }, { id: 'disk', at: 1, miss: -1 }, { id: 'disk', miss: 0 }]) assert.equal(valid(bad), false);
});
