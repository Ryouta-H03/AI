// デスクトップアプリとして開いたときだけ使う。このパソコンから直接ニュースを取りに行く。
// 通信にはOS付属の curl を使い、シェルは通さない。一時ファイルは毎回消す。
import { ACCEPT, MAX_BYTES, USER_AGENT, assertAllowed, merge, parseWith } from './feed.js';
import { ALLOWED_HOSTS, SOURCES } from './sources.js';

const escapeText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** ブラウザの機能でXMLを読み、fast-xml-parser と同じ形にする。 */
export function domToObject(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XMLとして読めません');
  const convert = (node) => {
    let text = '';
    const out = {};
    for (const a of node.attributes) out[`@${a.name}`] = escapeText(a.value);
    let nested = node.attributes.length > 0;
    for (const c of node.childNodes) {
      if (c.nodeType === 4) text += c.data;
      else if (c.nodeType === 3) text += escapeText(c.data);
      else if (c.nodeType === 1) {
        nested = true;
        const v = convert(c);
        if (!Object.hasOwn(out, c.nodeName)) out[c.nodeName] = v;
        else if (Array.isArray(out[c.nodeName])) out[c.nodeName].push(v);
        else out[c.nodeName] = [out[c.nodeName], v];
      }
    }
    if (!nested) return text.trim();
    if (text.trim()) out['#text'] = text.trim();
    return out;
  };
  return { [doc.documentElement.nodeName]: convert(doc.documentElement) };
}

function run(desktop, command, args) {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    const child = desktop.childProcess.spawn(command, args);
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(stdout) : reject(new Error(stderr.trim().slice(0, 200) || `curl ${code}`))));
  });
}

async function get(desktop, curl, url, file) {
  let target = new URL(url);
  for (let hop = 0; hop < 4; hop++) {
    assertAllowed(target, ALLOWED_HOSTS);
    const info = await run(desktop, curl, [
      '-q', '--globoff', '-sS', '--compressed', '--proto', '=https', '--max-time', '25', '--max-filesize', String(MAX_BYTES),
      '-A', USER_AGENT, '-H', `Accept: ${ACCEPT}`, '-o', file, '-w', '%{http_code} %{redirect_url}', '--url', target.href,
    ]);
    const [status, location] = info.trim().split(' ');
    if (/^3/.test(status) && location) { target = new URL(location, target); continue; }
    if (!/^2/.test(status)) throw new Error(`HTTP ${status}`);
    if ((await desktop.fs.stat(file)).size > MAX_BYTES) throw new Error('配信データが大きすぎます');
    return desktop.fs.readFile(file, 'utf8');
  }
  throw new Error('転送が多すぎます');
}

/** すべての配信元を読み、これまでの記事に足して返す。 */
export async function collect(desktop, previous) {
  const curl = (await desktop.os.platform()) === 'darwin' ? '/usr/bin/curl' : 'curl';
  const dir = `${(await desktop.os.tmpdir()).replace(/[\\/]+$/, '')}/komakai-news-${crypto.randomUUID()}`;
  await desktop.fs.mkdir(dir, { recursive: true });
  const queue = SOURCES.map((s, i) => ({ s, file: `${dir}/${i}.xml` }));
  const got = [];
  const failed = [];
  const worker = async () => {
    for (let job; (job = queue.shift()); ) {
      const { s, file, retried } = job;
      try {
        got.push(...parseWith(domToObject, await get(desktop, curl, s.url, file), s).slice(0, 80));
      } catch (e) {
        if (!retried) queue.push({ s, file, retried: true });
        else { failed.push(s.name); console.warn(s.name, e.message); }
      }
    }
  };
  try {
    await Promise.all(Array.from({ length: 4 }, worker));
  } finally {
    await desktop.fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
  if (!got.length) throw new Error('ニュースを1件も取得できませんでした');
  return { updated: new Date().toISOString(), failed, articles: merge([...got, ...previous], { max: 2000 }) };
}
