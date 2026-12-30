// サブネットの割り当ての計算。アドレスは0から2^32未満の数で扱う。
// 使えない5つと、いちばん小さい大きさは、公式の説明で確かめたもの(2026年12月)。
//   AWS:   https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html
//   Azure: https://learn.microsoft.com/azure/virtual-network/virtual-networks-faq
export const CLOUDS = {
  aws: { name: 'AWS', home: 'VPC', widest: 16, smallest: 28, kept: ['ネットワークの番号', 'VPCのルーター', 'DNSサーバー', '将来のための予約', 'ブロードキャスト(使えない)'] },
  azure: { name: 'Azure', home: 'VNet', widest: 8, smallest: 29, kept: ['ネットワークの番号', '既定のゲートウェイ', 'Azure DNS', 'Azure DNS', 'ブロードキャスト(使えない)'] },
};
export const KEPT = 5;
export const sizeOf = (prefix) => 2 ** (32 - prefix);
export const textOf = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
export const cidr = (b) => `${textOf(b.start)}/${b.prefix}`;

const PRIVATE = [[10 * 2 ** 24, 8], [172 * 2 ** 24 + 16 * 2 ** 16, 12], [192 * 2 ** 24 + 168 * 2 ** 16, 16]];
/** 「10.0.0.0/16」を読む。だめなときは、理由を error に入れて返す */
export function readHome(text, cloud) {
  const m = text.normalize('NFKC').trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!m) return { error: '「10.0.0.0/16」のような形で書いてください。' };
  const [a, b, c, d, prefix] = m.slice(1).map(Number), { widest, smallest, name, home } = CLOUDS[cloud];
  if ([a, b, c, d].some((n) => n > 255) || prefix > 32) return { error: '4つの数字は0から255まで、「/」のあとは32までです。' };
  if (prefix < widest || prefix > smallest) return { error: `ここで使える${name}の${home}の大きさは、/${widest}から/${smallest}までです。` };
  const n = ((a * 256 + b) * 256 + c) * 256 + d, start = Math.floor(n / sizeOf(prefix)) * sizeOf(prefix);
  if (!PRIVATE.some(([s, p]) => start >= s && start + sizeOf(prefix) <= s + sizeOf(p))) return { error: '社内用の範囲(10.0.0.0/8、172.16.0.0/12、192.168.0.0/16)の中から選んでください。' };
  if (start !== n) return { error: `/${prefix}の始まりは、${textOf(start)}です。` };
  return { start, prefix };
}
/** 必要な台数が入る、いちばん小さい部屋の大きさ */
export function prefixFor(need, cloud) {
  let p = CLOUDS[cloud].smallest;
  while (p > 0 && sizeOf(p) - KEPT < need) p--;
  return p;
}
/** 空いている範囲を、きりのよい大きさに分ける */
export function free(from, to) {
  const out = [];
  while (from < to) {
    let size = 1;
    while (from % (size * 2) === 0 && from + size * 2 <= to) size *= 2;
    out.push({ start: from, prefix: 32 - Math.log2(size) });
    from += size;
  }
  return out;
}
/** 大きい部屋から順に、すき間なく並べる。入らない部屋は over に入る */
export function layout(home, rooms, cloud) {
  const sorted = rooms.map((r, i) => ({ ...r, no: i + 1, prefix: prefixFor(r.need, cloud) })).sort((a, b) => a.prefix - b.prefix);
  const end = home.start + sizeOf(home.prefix), placed = [], over = [];
  let at = home.start;
  for (const r of sorted) {
    if (at + sizeOf(r.prefix) > end) { over.push(r); continue; }
    placed.push({ ...r, start: at });
    at += sizeOf(r.prefix);
  }
  return { placed, over, used: at - home.start, spare: free(at, end) };
}
/** 図に大きく出す範囲。使っている所がおさまる、いちばん小さい範囲 */
export function viewOf(home, used) {
  let prefix = home.prefix;
  while (prefix < 32 && sizeOf(prefix + 1) >= Math.max(1, used)) prefix++;
  return { start: home.start, prefix };
}
/** 図の中の場所(%)。1ビットごとに、左右、上下の順で半分に切る */
export function rectOf(block, view) {
  let x = 0, y = 0, w = 100, h = 100;
  for (let p = view.prefix; p < block.prefix; p++) {
    const second = Math.floor((block.start - view.start) / sizeOf(p + 1)) % 2 === 1;
    if ((p - view.prefix) % 2 === 0) { w /= 2; if (second) x += w; } else { h /= 2; if (second) y += h; }
  }
  return { x, y, w, h };
}
export const valid = (p) => !!p && p.id === 'plan' && Number.isFinite(p.at) && Object.hasOwn(CLOUDS, p.cloud) && typeof p.home === 'string' && !readHome(p.home, p.cloud).error
  && Array.isArray(p.rooms) && p.rooms.length <= 40 && p.rooms.every((r) => r && typeof r.id === 'string' && typeof r.name === 'string' && !!r.name && Number.isInteger(r.need) && r.need >= 1 && r.need <= 1_000_000);
