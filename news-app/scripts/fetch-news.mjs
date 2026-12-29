import { mkdir, rename, writeFile } from 'node:fs/promises';
import { download, merge, parseFeed } from './feed.mjs';
import { ALLOWED_HOSTS, SOURCES } from '../public/sources.js';

const dir = new URL('../public/data/', import.meta.url);
// Googleニュースの配信は個人での閲覧に限られるため、誰でも見られるサイトを作るときは使わない
const forPublic = process.argv.includes('--public');
const queue = SOURCES.filter((s) => !(forPublic && s.aggregator)).map((s) => ({ ...s }));
const articles = [];
const failed = [];

async function worker() {
  for (let s; (s = queue.shift()); ) {
    try {
      const got = parseFeed(await download(s.url, ALLOWED_HOSTS), s).slice(0, 80);
      articles.push(...got);
      console.log(`OK    ${s.name}: ${got.length}件`);
      if (!got.length) failed.push(s.name);
    } catch (e) {
      if (!s.retried) {
        queue.push({ ...s, retried: true });
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      failed.push(s.name);
      console.log(`失敗  ${s.name}: ${e.message}${e.cause ? ` (${e.cause.code ?? e.cause.message})` : ''}`);
    }
  }
}
await Promise.all(Array.from({ length: 4 }, worker));

const result = merge(articles);
console.log(`合計 ${result.length}件 / 失敗 ${failed.length}か所`);
if (!result.length) {
  console.error('1件も取得できなかったため、前回のデータを残します');
  process.exit(1);
}
await mkdir(dir, { recursive: true });
await writeFile(new URL('news.json.tmp', dir), JSON.stringify({ updated: new Date().toISOString(), failed, articles: result }));
await rename(new URL('news.json.tmp', dir), new URL('news.json', dir));
