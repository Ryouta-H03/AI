// 図を描く。置き場所は puzzles.js の列と行から計算する。
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

/** 線と矢印。w,h は図の大きさ、box は部品の高さ */
export function drawLines(p, w, h, box, arrow = 7) {
  const s = svg('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, 'aria-hidden': 'true' });
  const x = (c) => ((c + 0.5) / p.cols) * w, y = (r) => ((r + 0.5) / p.rows) * h;
  for (const [a, b] of p.edges) {
    const [ac, ar] = p.nodes[a].at, [bc, br] = p.nodes[b].at;
    const x1 = x(ac), y1 = y(ar) + box / 2, x2 = x(bc), y2 = y(br) - box / 2, mid = (y1 + y2) / 2;
    s.append(svg('path', { d: `M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2 - arrow}`, class: 'line' }));
    s.append(svg('path', { d: `M${x2 - arrow * 0.8} ${y2 - arrow - 1}h${arrow * 1.6}L${x2} ${y2 - 1}z`, class: 'head' }));
  }
  return s;
}

/** お題の一覧に出す、小さな図 */
export function drawMini(p) {
  const w = 150, h = 130, bw = p.cols > 1 ? 52 : 64, bh = Math.min(20, h / p.rows - 12);
  const s = drawLines(p, w, h, bh, 4);
  for (const n of Object.values(p.nodes)) {
    s.append(svg('rect', { x: ((n.at[0] + 0.5) / p.cols) * w - bw / 2, y: ((n.at[1] + 0.5) / p.rows) * h - bh / 2, width: bw, height: bh, rx: 4, class: n.answer ? 'blank' : 'fixed' }));
  }
  return s;
}
