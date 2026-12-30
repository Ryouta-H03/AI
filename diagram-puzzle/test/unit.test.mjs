import test from 'node:test';
import assert from 'node:assert/strict';
import { PARTS, PUZZLES, check, slotsOf, trayOf } from '../public/puzzles.js';
import { createStore } from '../public/store.js';

test('お題: 部品・線・位置・説明に、書きまちがいがない', () => {
  assert.equal(new Set(PUZZLES.map((p) => p.id)).size, PUZZLES.length);
  for (const p of PUZZLES) {
    assert.match(p.id, /^[a-z]+$/); assert.notEqual(p.id, 'list');
    assert.ok(p.title && p.story && p.pitfall && p.level >= 1 && p.level <= 3, p.id);
    const answers = slotsOf(p).map((s) => p.nodes[s].answer);
    assert.equal(new Set(answers).size, answers.length, `${p.id}: 同じ部品は1回だけ`);
    for (const e of p.extra) assert.ok(PARTS[e] && !answers.includes(e), `${p.id}: ${e}`);
    for (const [id, n] of Object.entries(p.nodes)) {
      assert.ok(n.at[0] >= 0 && n.at[0] < p.cols && n.at[1] >= 0 && n.at[1] < p.rows, `${p.id}.${id}`);
      assert.ok(p.edges.some((e) => e.includes(id)), `${p.id}.${id} に線がない`);
      if (!n.answer) { assert.ok(n.label); continue; }
      assert.ok(PARTS[n.answer] && n.need && n.why, `${p.id}.${id}`);
      for (const w of Object.keys(n.wrong ?? {})) assert.ok(w !== n.answer && trayOf(p, 'aws').includes(w), `${p.id}.${id}: ${w} は選べない部品`);
    }
    for (const [a, b] of p.edges) assert.ok(p.nodes[a] && p.nodes[b] && p.nodes[a].at[1] < p.nodes[b].at[1], `${p.id}: ${a}→${b}`);
  }
});

test('使っていない部品や、同じ名前の部品がない', () => {
  const used = new Set(PUZZLES.flatMap((p) => trayOf(p, 'aws')));
  for (const id of Object.keys(PARTS)) assert.ok(used.has(id), id);
  for (const c of ['aws', 'azure', 'does']) assert.equal(new Set(Object.values(PARTS).map((x) => x[c])).size, Object.keys(PARTS).length, c);
});

test('答え合わせ: 正解、まちがえやすい部品、その他の部品で説明が変わる', () => {
  const p = PUZZLES.find((x) => x.id === 'gallery');
  assert.ok(check(p, { a: 'cdn', b: 'object' }).every((r) => r.ok && r.why));
  const [a, b] = check(p, { a: 'vm', b: 'queue' });
  assert.equal(a.why, p.nodes.a.wrong.vm);
  assert.match(b.why, /依頼を列に並べ/);
  assert.equal(check(p, {})[0].ok, false);
});

test('記録: 送れるまで端末に残り、つながったら送られる', async () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const make = () => createStore({ storage, name: 't', valid: (r) => !!r?.id });
  await make().put({ id: 'gallery', at: 1, tries: 1 });
  const s = make(), data = new Map();
  assert.ok(s.get('gallery'));
  await s.connect({ doc: (p) => ({ set: async (v) => { data.set(p, v); } }), collection: () => ({ onSnapshot() {} }) });
  assert.ok(data.has('clears/gallery') && s.get('gallery') && !make().get('gallery'));
});
