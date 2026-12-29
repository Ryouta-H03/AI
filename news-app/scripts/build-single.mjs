// アプリと今のニュースを1つのHTMLにまとめる(dist/news.html)。スマホでの試用や共有に使う。
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const read = (p) => readFile(new URL(`../public/${p}`, import.meta.url), 'utf8');
const [html, css, genres, classify, app, news] = await Promise.all(['index.html', 'style.css', 'genres.js', 'classify.js', 'app.js', 'data/news.json'].map(read));
const js = [genres, classify, app].map((s) => s.replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
if (/<\/script/i.test(js)) throw new Error('スクリプト内に </script> があります');
const data = JSON.stringify(JSON.parse(news)).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const out = html
  .replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
  .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="app.js"></script>', () => `<script type="application/json" id="news-data">${data}</script>\n<script type="module">\n${js}</script>`);
if (/(src|href)="(app\.js|style\.css)"/.test(out)) throw new Error('まとめられていないファイルがあります');
await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
await writeFile(new URL('../dist/news.html', import.meta.url), out);
console.log(`dist/news.html ${(out.length / 1024).toFixed(0)} KB`);
