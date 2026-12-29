// 記事をジャンルに振り分ける。画面とテストの両方から使う。

export const normalize = (s) => String(s ?? '').normalize('NFKC');

const cache = new Map();

/** 言葉を正規表現にする。英数字で始まる・終わる側だけ単語の境目を要求する。 */
export function matcher(keyword) {
  let re = cache.get(keyword);
  if (re) return re;
  const exact = keyword.length > 1 && keyword.startsWith('=');
  const word = normalize(exact ? keyword.slice(1) : keyword).trim();
  if (!word) return /(?!)/g;
  const body = word.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&').replace(/\s+/g, '\\s?');
  const head = /^[a-z0-9]/i.test(word) ? '(?<![A-Za-z0-9])' : '';
  const tail = /[a-z0-9]$/i.test(word) ? '(?![A-Za-z0-9])' : '';
  re = new RegExp(head + body + tail, exact ? 'g' : 'gi');
  cache.set(keyword, re);
  return re;
}

const count = (text, keyword) => (text.match(matcher(keyword)) ?? []).length;

/** 見出しに1回、または本文に合計2回以上出たら一致とみなす。 */
export function matches(title, body, keywords) {
  if (keywords.some((k) => count(title, k) > 0)) return true;
  let n = 0;
  for (const k of keywords) if ((n += count(body, k)) >= 2) return true;
  return false;
}

/** @returns {string[]} 'aws' や 'aws/storage' のようなジャンルIDの一覧 */
export function classify(article, groups) {
  const title = normalize(article.title);
  const body = normalize(article.summary);
  const found = [];
  for (const group of groups) {
    for (const g of group.genres) {
      if (article.hint !== g.id && !matches(title, body, g.keywords)) continue;
      found.push(g.id);
      for (const t of g.topics ?? []) {
        if (t.keywords.some((k) => count(title, k) || count(body, k))) found.push(`${g.id}/${t.id}`);
      }
    }
  }
  return found;
}

export function matchesCustom(article, custom) {
  const title = normalize(article.title);
  const body = normalize(article.summary);
  const hit = (k) => count(title, k) + count(body, k) > 0;
  return custom.keywords.some(hit) && !custom.exclude.some(hit);
}

/** 「、」「,」改行で区切った入力を言葉の一覧にする。 */
export const splitWords = (s) =>
  [...new Set(normalize(s).split(/[,、\n]/).map((w) => w.trim().slice(0, 50)).filter((w) => w && w !== '='))].slice(0, 30);
