import test from 'node:test';
import assert from 'node:assert/strict';
import { download, merge, parseFeed, safeLink, toText } from '../scripts/feed.mjs';
import { ALLOWED_HOSTS, SOURCES } from '../scripts/sources.mjs';
import { GROUPS } from '../public/genres.js';

const now = Date.parse('2026-12-29T00:00:00Z');
const D = 'Mon, 28 Dec 2026 10:00:00 GMT';
const rss = (items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>${items}</channel></rss>`;
const item = (title, link, more = '') => `<item><title>${title}</title><link>${link}</link><pubDate>${D}</pubDate>${more}</item>`;

test('RSSを読む', () => {
  const [a] = parseFeed(rss(item('A &amp; B', 'https://e.com/1?utm_source=x&amp;id=2', '<description><![CDATA[<p>本文<b>です</b></p>]]></description>')), { name: 'S', hint: 'aws' }, now);
  assert.deepEqual(a, { title: 'A & B', link: 'https://e.com/1?id=2', date: '2026-12-28T10:00:00.000Z', source: 'S', summary: '本文 です', hint: 'aws' });
});
test('Atomを読む', () => {
  const xml = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">T</title><link rel="self" href="https://e.com/self"/><link rel="alternate" href="https://e.com/a"/><published>2026-12-28T00:00:00Z</published><content type="html">c</content></entry></feed>`;
  const [a] = parseFeed(xml, { name: 'S' }, now);
  assert.equal(a.link, 'https://e.com/a');
});
test('集約サービスの見出しから媒体名を外す', () => {
  const [a, b] = parseFeed(rss(item('見出し - 媒体', 'https://e.com/1', '<source url="https://m.jp">媒体</source>') + item('新機能 - Amazon Web Services', 'https://e.com/2', '<source url="https://aws.amazon.com">Amazon Web Services</source>')), { name: 'G', aggregator: true }, now);
  assert.equal(a.title, '見出し'); assert.equal(a.source, '媒体'); assert.equal(a.hint, undefined);
  assert.equal(b.hint, 'aws');
});
test('壊れた項目・未来の日付・危険なリンクは捨てる', () => {
  const got = parseFeed(rss(item('a', 'javascript:alert(1)') + item('b', 'data:text/html,x') + item('', 'https://e.com') + '<item><title>c</title><link>https://e.com</link><pubDate>zzz</pubDate></item><item><title>d</title><link>https://e.com</link><pubDate>Mon, 28 Dec 2027 10:00:00 GMT</pubDate></item>'), { name: 'S' }, now);
  assert.deepEqual(got, []);
});
test('DTD(XXE・実体の爆発)とXML以外は拒否する', () => {
  assert.throws(() => parseFeed('<!DOCTYPE x [<!ENTITY a SYSTEM "file:///etc/passwd">]><rss/>', { name: 'S' }), /DTD/);
  assert.throws(() => parseFeed('<html></html>', { name: 'S' }), /RSS/);
});
test('safeLink', () => {
  for (const u of ['javascript:alert(1)', 'java&#115;cript:alert(1)', 'https://u:p@e.com/', 'ftp://e.com', '', undefined]) assert.equal(safeLink(u), null);
  assert.equal(safeLink('http://e.com/a#x'), 'https://e.com/a');
});
test('toText はタグ・スクリプト・表示を偽装する文字を除く', () => {
  assert.equal(toText('&lt;script&gt;alert(1)&lt;/script&gt;<b>安全</b>\u202e', 50), '安全');
  assert.equal(toText('😀😀😀', 2), '😀😀…');
  assert.equal(toText('&#99999999;&#xD800;a', 20), '&#99999999;a');
});
test('同じ記事をまとめ、古い記事を除き、新しい順にする', () => {
  const a = (title, link, date, hint) => ({ title, link, date, ...(hint && { hint }) });
  const long = '十五文字を超える長さの同じ見出しの記事です';
  const got = merge([a('古い', 'https://e/0', '2026-10-01T00:00:00.000Z'), a(long, 'https://e/1', '2026-12-27T00:00:00.000Z'), a(long, 'https://e/2', '2026-12-28T00:00:00.000Z'), a('別', 'https://e/2', '2026-12-26T00:00:00.000Z'), a('新', 'https://e/3', '2026-12-28T12:00:00.000Z')], { now });
  assert.deepEqual(got.map((x) => x.link), ['https://e/3', 'https://e/2']);
});

const res = (status, body, headers) => new Response(body, { status, headers });
test('許可していない接続先・http・内部アドレスへの転送を拒否する', async () => {
  const hosts = new Set(['ok.com']);
  for (const loc of ['https://evil.com/', 'http://ok.com/', 'http://169.254.169.254/latest', 'https://ok.com:8443/']) {
    let calls = 0;
    await assert.rejects(download('https://ok.com/', hosts, async () => (calls++, res(302, null, { location: loc }))), /許可していない/);
    assert.equal(calls, 1);
  }
  await assert.rejects(download('https://evil.com/', hosts, async () => assert.fail()), /許可していない/);
  await assert.rejects(download('https://ok.com/', hosts, async () => res(302, null, { location: '/' })), /転送が多すぎ/);
});
test('大きすぎる応答とエラー応答を拒否し、正常な応答は読む', async () => {
  const hosts = new Set(['ok.com']);
  await assert.rejects(download('https://ok.com/', hosts, async () => res(200, 'x'.repeat(5 * 1024 * 1024 + 1))), /大きすぎ/);
  await assert.rejects(download('https://ok.com/', hosts, async () => res(500, '')), /HTTP 500/);
  assert.equal(await download('https://ok.com/', hosts, async () => res(200, '日本')), '日本');
});
test('配信元はすべて許可済みのhttpsで、hintは実在するジャンル', () => {
  const ids = new Set(GROUPS.flatMap((g) => g.genres.map((x) => x.id)));
  for (const s of SOURCES) {
    const u = new URL(s.url);
    assert.ok(u.protocol === 'https:' && ALLOWED_HOSTS.has(u.hostname), s.url);
    assert.ok(!s.hint || ids.has(s.hint), s.hint);
  }
});
