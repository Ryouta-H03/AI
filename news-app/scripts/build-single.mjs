// アプリと今のニュースを1つのHTMLにまとめる(dist/news.html)。スマホでの閲覧とデスクトップアプリに使う。
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const read = (p) => readFile(new URL(`../public/${p}`, import.meta.url), 'utf8');

export async function buildSingle(news) {
  const [html, css, ...scripts] = await Promise.all(['index.html', 'style.css', 'genres.js', 'classify.js', 'feed.js', 'sources.js', 'desktop.js', 'sync.js', 'app.js'].map(read));
  const js = scripts.map((s) => s.replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
  if (/<\/script/i.test(js)) throw new Error('スクリプト内に </script> があります');
  const data = JSON.stringify(news).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const out = html
    .replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
    .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>\n<script type="application/json" id="claude-artifacts-manifest">{"permissions":["full-access"]}</script>`)
    .replace('<script type="module" src="app.js"></script>', () => `<script type="application/json" id="news-data">${data}</script>\n<script type="module">\n${js}</script>`);
  if (/(src|href)="(app\.js|style\.css)"/.test(out)) throw new Error('まとめられていないファイルがあります');
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = await buildSingle(JSON.parse(await read('data/news.json')));
  await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
  await writeFile(new URL('../dist/news.html', import.meta.url), out);
  console.log(`dist/news.html ${(out.length / 1024).toFixed(0)} KB`);
}
