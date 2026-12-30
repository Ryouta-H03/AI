import test from 'node:test';
import assert from 'node:assert/strict';
import { EXAMS } from '../public/exams.js';
import { arrange, between, busiest, dateOf, daysOf, look, readTopics, valid, writeTopics } from '../public/plan.js';

const T = '2026-12-30'; // 水曜日
const make = (text, exam, rest = []) => ({ id: 'plan', at: 1, name: '試験', exam, rest, review: '', topics: readTopics(text).map((t) => ({ ...t, due: exam, done: '' })) });

test('範囲の文章を読む。割合は見出しの中で分ける', () => {
  const t = readTopics('# 大きい 60%\nあ\nい\n\n# 小さい 30-50%\n・う\nう');
  assert.deepEqual(t.map((x) => [x.group, x.name, x.weight]), [['大きい 60%', 'あ', 30], ['大きい 60%', 'い', 30], ['小さい 30-50%', 'う', 40]]);
  assert.deepEqual(readTopics('# 割合あり 60%\nあ\n# なし\nい').map((x) => x.weight), [1, 1]);
  assert.deepEqual(readTopics(writeTopics(t)), t);
});

test('休む曜日を除き、最後に見直しの日を残す。年をまたいでも正しい', () => {
  const d = daysOf(T, '2027-01-09', [0, 6]); // 12/30〜1/8 の平日は8日
  assert.equal(d.learn.length + d.review.length, 8);
  assert.equal(d.review.length, 2);
  assert.ok([...d.learn, ...d.review].every((k) => ![0, 6].includes(dateOf(k).getDay())));
  assert.equal(between(T, '2027-01-09'), 10);
});

test('どの試験の範囲でも、順番どおりに、見直しの前までにおさまる', () => {
  for (const e of EXAMS) for (const exam of ['2026-12-31', '2027-01-06', '2027-02-10', '2027-12-30']) {
    const p = arrange(make(e.topics, exam, [0]), T);
    assert.ok(valid(p), `${e.id} ${exam}`);
    const dues = p.topics.map((t) => t.due);
    assert.deepEqual(dues, [...dues].sort());
    assert.ok(dues.every((k) => k >= T && k < exam && (!p.review || k < p.review)));
  }
});

test('重い項目ほど長く時間をとる', () => {
  const p = arrange(make('# 大 75%\nあ\n# 小 25%\nい', '2027-01-09'), T); // 勉強8日、見直し2日
  assert.deepEqual(p.topics.map((t) => t.due), ['2027-01-04', '2027-01-06']);
  assert.equal(p.review, '2027-01-07');
});

test('組み直しても、終わった項目は変わらない。日がなければnull', () => {
  const p = arrange(make('あ\nい\nう', '2027-01-09'), T);
  p.topics[0].done = '2026-12-31';
  const q = arrange(p, '2027-01-07');
  assert.deepEqual(q.topics[0], p.topics[0]);
  assert.ok(q.topics.slice(1).every((t) => t.due >= '2027-01-07'));
  assert.equal(arrange(p, '2027-01-09'), null);
  assert.equal(busiest(arrange(make('1\n2\n3\n4\n5', '2026-12-31'), T)), 5);
});

test('今日の様子: 勉強、遅れ、休み、見直し、試験の日、終わったあと', () => {
  const p = arrange(make('あ\nい', '2027-01-09', [4]), T); // 木曜は休み
  assert.equal(look(p, T).state, 'study');
  assert.equal(look(p, '2026-12-31').state, 'rest');
  const late = look(p, '2027-01-06');
  assert.ok(late.late > 0 && late.now[0].name === 'あ');
  assert.equal(look({ ...p, topics: p.topics.map((t) => ({ ...t, done: T })) }, T).state, 'review');
  assert.equal(look(p, '2027-01-09').state, 'exam');
  assert.equal(look(p, '2027-01-10').state, 'over');
});
