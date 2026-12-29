import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUPS } from '../public/genres.js';
import { classify, matchesCustom, splitWords } from '../public/classify.js';

const tags = (title, summary = '', hint) => classify({ title, summary, hint }, GROUPS);

for (const [title, want, not] of [
  ['Amazon S3の料金を下げる方法', ['aws', 'aws/storage'], ['azure', 'aws/ai']],
  ['AWS Lambda がPythonの新版に対応', ['aws', 'aws/container', 'python'], ['aws/storage']],
  ['Azure Blob Storage の新機能', ['azure', 'azure/storage'], ['aws']],
  ['AWSからAzureへ移行した話', ['aws', 'azure'], ['gcp']],
  ['Cloud Run で動かすアプリ', ['gcp', 'gcp/container'], ['aws', 'azure']],
  ['ＡＷＳの全角表記でも見つかる', ['aws'], []],
  ['JavaScript入門', ['jsts'], ['java']],
  ['Java 25の新機能', ['java'], ['jsts']],
  ['C#と.NETの始め方', ['dotnet'], []],
  ['Claude Codeの使い方', ['claude'], ['openai']],
  ['PHPに重大な脆弱性', ['vuln', 'phpruby'], ['incident']],
]) test(`振り分け: ${title}`, () => {
  const got = tags(title);
  for (const w of want) assert.ok(got.includes(w), `${w} が必要: ${got}`);
  for (const n of not) assert.ok(!got.includes(n), `${n} は不要: ${got}`);
});

test('単語の一部には一致しない', () => {
  assert.deepEqual(tags('LAWSON and DRAWS, rusty claudette'), []);
});
test('本文に1回だけ出た言葉では分類しない', () => {
  assert.ok(!tags('今週のまとめ', 'AWSの話題も少し').includes('aws'));
  assert.ok(tags('今週のまとめ', 'AWSの更新。AWSの障害。').includes('aws'));
});
test('配信元でジャンルが決まる記事は言葉がなくても分類する', () => {
  assert.deepEqual(tags('New region now open', '', 'aws'), ['aws']);
});
test('話題は親ジャンルに入った記事だけに付く', () => {
  assert.ok(!tags('IAM and Lambda calculus').some((t) => t.startsWith('aws/')));
});
test('ジャンルIDに重複がない', () => {
  const ids = GROUPS.flatMap((g) => g.genres.map((x) => x.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const g of GROUPS.flatMap((x) => x.genres)) assert.equal(new Set(g.topics?.map((t) => t.id)).size, g.topics?.length ?? 0);
});
test('自作ジャンル: 含む言葉と除く言葉', () => {
  const c = { keywords: splitWords('S3、コスト削減, s3'), exclude: ['求人'] };
  assert.ok(matchesCustom({ title: 'S3の話' }, c));
  assert.ok(!matchesCustom({ title: 'S3の求人' }, c));
  assert.ok(!matchesCustom({ title: 'EC2の話' }, c));
});
test('自作ジャンルに記号を入れても壊れず、長時間止まらない', () => {
  const start = Date.now();
  for (const k of ['(a+)+$', '[', '\\', '.*', 'C++', '=', '=(', '-', '^a|b']) matchesCustom({ title: 'a'.repeat(5000) + '!', summary: 'C++' }, { keywords: [k], exclude: [] });
  assert.ok(Date.now() - start < 500);
  assert.ok(matchesCustom({ title: 'C++入門' }, { keywords: ['C++'], exclude: [] }));
  assert.ok(!matchesCustom({ title: 'なんでも' }, { keywords: ['.*'], exclude: [] }));
});
