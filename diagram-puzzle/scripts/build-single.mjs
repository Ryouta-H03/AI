// アプリを1つのHTMLにまとめる(dist/puzzle.html)。Claudeのページとして置くときに使う。
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const read = (p) => readFile(new URL(`../public/${p}`, import.meta.url), 'utf8');

export async function buildSingle() {
  const [html, css, ...scripts] = await Promise.all(['index.html', 'style.css', 'puzzles.js', 'board.js', 'store.js', 'app.js'].map(read));
  const js = scripts.map((s) => s.replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
  if (/<\/script/i.test(js)) throw new Error('スクリプト内に </script> があります');
  const out = html
    .replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
    .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>`)
    .replace('<script type="module" src="app.js"></script>', () => `<script type="module">\n${js}</script>`);
  if (/(src|href)="(app\.js|style\.css)"/.test(out)) throw new Error('まとめられていないファイルがあります');
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = await buildSingle();
  await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
  await writeFile(new URL('../dist/puzzle.html', import.meta.url), out);
  console.log(`dist/puzzle.html ${(out.length / 1024).toFixed(0)} KB`);
}
