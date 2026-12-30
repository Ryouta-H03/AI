import test from 'node:test';
import assert from 'node:assert/strict';
import { KEPT, cidr, free, layout, prefixFor, readHome, rectOf, sizeOf, valid, viewOf } from '../public/subnet.js';

const rooms = (...needs) => needs.map((need, i) => ({ id: `r${i}`, name: `r${i}`, need }));

test('家の範囲を読む。使えないものは理由を返す', () => {
  assert.equal(cidr(readHome('10.0.0.0/16', 'aws')), '10.0.0.0/16');
  assert.equal(cidr(readHome('１９２．１６８．１．０／２４', 'aws')), '192.168.1.0/24');
  assert.equal(cidr(readHome('10.0.0.0/8', 'azure')), '10.0.0.0/8');
  for (const [t, c, why] of [['10.0.0.0', 'aws', /形で/], ['10.0.0.256/24', 'aws', /255/], ['10.0.0.0/8', 'aws', /\/16から\/28/], ['10.0.0.0/29', 'aws', /\/16から/], ['8.8.8.0/24', 'aws', /社内用/], ['172.32.0.0/16', 'azure', /社内用/], ['10.0.1.0/16', 'aws', /10\.0\.0\.0です/]]) assert.match(readHome(t, c).error, why, t);
});

test('台数が入る、いちばん小さい大きさを選ぶ', () => {
  assert.deepEqual([1, 11, 12, 27, 28, 251, 252].map((n) => prefixFor(n, 'aws')), [28, 28, 27, 27, 26, 24, 23]);
  assert.deepEqual([1, 3, 4].map((n) => prefixFor(n, 'azure')), [29, 29, 28]);
});

test('大きい順に並べ、始まりの番号が大きさの倍数になる', () => {
  const { placed, spare } = layout(readHome('10.0.0.0/16', 'aws'), rooms(20, 200, 100), 'aws');
  assert.deepEqual(placed.map((r) => [r.name, cidr(r)]), [['r1', '10.0.0.0/24'], ['r2', '10.0.1.0/25'], ['r0', '10.0.1.128/27']]);
  assert.deepEqual(spare.slice(0, 3).map(cidr), ['10.0.1.160/27', '10.0.1.192/26', '10.0.2.0/23']);
});

test('いろいろな組み合わせで、重ならず、はみ出さず、台数が足り、空きと合わせて家の大きさになる', () => {
  let seed = 7;
  const rand = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 400; i++) {
    const cloud = i % 2 ? 'aws' : 'azure', home = readHome(['10.0.0.0/16', '172.16.0.0/20', '192.168.4.0/24'][i % 3], cloud);
    const list = rooms(...Array.from({ length: 1 + rand(12) }, () => 1 + rand(i % 5 ? 60 : 900)));
    const { placed, over, spare } = layout(home, list, cloud);
    assert.equal(placed.length + over.length, list.length);
    const all = [...placed, ...spare].sort((a, b) => a.start - b.start);
    let at = home.start;
    for (const b of all) { assert.equal(b.start, at); assert.equal(b.start % sizeOf(b.prefix), 0); at += sizeOf(b.prefix); }
    assert.equal(at, home.start + sizeOf(home.prefix));
    for (const r of placed) assert.ok(sizeOf(r.prefix) - KEPT >= r.need);
  }
});

test('間取り図の広さは、アドレスの数に比例し、重ならない', () => {
  const home = readHome('10.0.0.0/16', 'aws'), { placed, used, spare } = layout(home, rooms(200, 100, 50, 20, 5), 'aws'), view = viewOf(home, used);
  assert.equal(cidr(view), '10.0.0.0/23');
  const boxes = [...placed, ...spare].filter((b) => b.start < view.start + sizeOf(view.prefix)).map((b) => ({ ...rectOf(b, view), share: sizeOf(b.prefix) / sizeOf(view.prefix) }));
  for (const b of boxes) assert.ok(Math.abs((b.w * b.h) / 1e4 - b.share) < 1e-9);
  assert.ok(Math.abs(boxes.reduce((s, b) => s + b.w * b.h, 0) - 1e4) < 1e-6);
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
});

test('入らない部屋があっても、ほかの部屋は並ぶ。空の家も扱える', () => {
  const home = readHome('192.168.1.0/28', 'aws');
  const { placed, over } = layout(home, rooms(5, 5), 'aws');
  assert.deepEqual([placed.length, over.length], [1, 1]);
  assert.deepEqual(free(home.start, home.start + 16).map(cidr), ['192.168.1.0/28']);
  assert.deepEqual(layout(home, [], 'aws').placed, []);
});

test('こわれた計画は読まない', () => {
  const ok = { id: 'plan', at: 1, cloud: 'aws', home: '10.0.0.0/16', rooms: [{ id: 'a', name: 'web', need: 3 }] };
  assert.ok(valid(ok));
  for (const bad of [{ cloud: 'gcp' }, { home: 'x' }, { rooms: [{ id: 'a', name: 'web', need: 0 }] }, { rooms: null }, { id: 'x' }]) assert.equal(valid({ ...ok, ...bad }), false);
});
