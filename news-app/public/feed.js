// 配信データを記事の一覧にする。Node.js(定期取得)とデスクトップアプリの両方から使う。

export const MAX_BYTES = 5 * 1024 * 1024;
export const USER_AGENT = 'news-genre-app/1.0';
export const ACCEPT = 'application/rss+xml, application/atom+xml, application/xml, text/xml';
// 集約サービス経由でも、公式ブログの記事と分かるものはジャンルを確定できる
const OFFICIAL = { 'Amazon Web Services': 'aws', 'Amazon Web Services (AWS)': 'aws', 'Google Cloud': 'gcp', 'Microsoft Azure': 'azure' };

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', trade: '™', reg: '®', copy: '©' };

const decode = (s) => s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (all, dec, hex, name) => {
  if (name) return Object.hasOwn(NAMED, name) ? NAMED[name] : all;
  const cp = dec ? Number(dec) : parseInt(hex, 16);
  return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : '';
});

/** タグや制御文字を取り除いて、ただの文字にする。 */
export function toText(value, max) {
  const s = decode(String(value ?? '').slice(0, 20000))
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ');
  const clean = decode(s).replace(/[\p{Cc}\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim();
  const chars = [...clean];
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : clean;
}

/** https の記事リンクだけを通し、追跡用の文字列を落とす。 */
export function safeLink(value) {
  try {
    const u = new URL(decode(String(value ?? '').trim()));
    if (u.protocol === 'http:') u.protocol = 'https:';
    if (u.protocol !== 'https:' || u.username || u.password) return null;
    for (const k of [...u.searchParams.keys()]) if (/^utm_/i.test(k)) u.searchParams.delete(k);
    u.hash = '';
    return u.href;
  } catch { return null; }
}

const list = (v) => (v === undefined || v === '' ? [] : Array.isArray(v) ? v : [v]);
const text = (v) => (Array.isArray(v) ? text(v[0]) : v && typeof v === 'object' ? v['#text'] ?? '' : v ?? '');
const atomLink = (links) => {
  const l = list(links);
  return (l.find((x) => !x?.['@rel'] || x['@rel'] === 'alternate') ?? l[0])?.['@href'];
};

/** toObject はXMLを { rss: { channel: { item: [...] } } } の形にする関数。文字参照は変換せずに渡す。 */
export function parseWith(toObject, xml, source, now = Date.now()) {
  if (/<!(DOCTYPE|ENTITY)/i.test(xml)) throw new Error('DTDを含むXMLは読み込みません');
  const doc = toObject(xml);
  const entries = doc.rss ? list(doc.rss.channel?.item) : doc.feed ? list(doc.feed.entry) : null;
  if (!entries) throw new Error('RSSでもAtomでもない内容です');

  const out = [];
  for (const e of entries) {
    if (!e || typeof e !== 'object') continue;
    const link = safeLink(doc.rss ? text(e.link) : atomLink(e.link));
    const date = Date.parse(text(e.pubDate) || text(e.published) || text(e['dc:date']) || text(e.updated));
    let title = toText(text(e.title), 200);
    if (!link || !title || !Number.isFinite(date) || date > now + 864e5) continue;
    let name = source.name;
    let summary = '';
    let hint = source.hint;
    if (source.aggregator) {
      // 集約サービスは見出しの末尾に媒体名を付け、本文にも見出しを入れてくる
      name = toText(text(e.source), 60) || name;
      if (title.endsWith(` - ${name}`)) title = title.slice(0, -name.length - 3);
      if (Object.hasOwn(OFFICIAL, name)) hint = OFFICIAL[name];
    } else {
      summary = toText(text(e.description) || text(e.summary) || text(e.content), 220);
    }
    out.push({ title, link, date: new Date(date).toISOString(), source: name, summary, ...(hint && { hint }) });
  }
  return out;
}

/** 接続してよい相手かどうか。だめなら例外を投げる。 */
export function assertAllowed(url, allowedHosts) {
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !allowedHosts.has(url.hostname)) throw new Error(`許可していない接続先です: ${url.host}`);
}

/** 重複をまとめ、古い記事を除いて新しい順に並べる。 */
export function merge(articles, { now = Date.now(), days = 30, max = 1500 } = {}) {
  const seen = new Set();
  return articles
    .filter((a) => now - Date.parse(a.date) < days * 864e5)
    .sort((a, b) => b.date.localeCompare(a.date) || Number(!!b.hint) - Number(!!a.hint))
    .filter((a) => {
      const t = a.title.normalize('NFKC').toLowerCase().replace(/\s/g, '');
      const keys = [a.link, ...(t.length >= 15 ? [t] : [])];
      if (keys.some((k) => seen.has(k))) return false;
      keys.forEach((k) => seen.add(k));
      return true;
    })
    .slice(0, max);
}
