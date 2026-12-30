import { DOW, HOURS, LAST, MINUTES, expression, nextRuns, seen, words } from './cron.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const plan = { type: 'weekly', h: 8, m: 0, dows: [1], dom: 1, every: 15 };
const TYPES = [['daily', '毎日'], ['weekly', '曜日で'], ['monthly', '毎月'], ['hours', '時間ごと'], ['minutes', '分ごと']];

/* ---- 選ぶ所 ---- */
function pickBox(label, key, options) {
  const s = el('select', {}, ...options.map(([v, t]) => el('option', { value: v, textContent: t })));
  s.value = plan[key]; s.dataset.key = key;
  s.onchange = () => { plan[key] = Number(s.value); draw(); };
  return el('label', {}, label, s);
}
const upTo = (n, unit) => Array.from({ length: n }, (_, i) => [i, `${i}${unit}`]);
function drawOpts() {
  $('types').replaceChildren(...TYPES.map(([id, name]) => {
    const b = el('button', { type: 'button', textContent: name });
    b.setAttribute('aria-pressed', String(plan.type === id));
    b.onclick = () => { plan.type = id; if (id === 'hours' && !HOURS.includes(plan.every)) plan.every = 6; if (id === 'minutes' && !MINUTES.includes(plan.every)) plan.every = 15; drawOpts(); draw(); $('types').children[TYPES.findIndex((t) => t[0] === id)].focus(); };
    return b;
  }));
  const kids = [];
  if (plan.type === 'weekly') kids.push(el('div', { className: 'days', role: 'group', ariaLabel: '曜日' }, ...DOW.map((n, d) => {
    const b = el('button', { type: 'button', textContent: n, ariaLabel: `${n}曜日` });
    b.setAttribute('aria-pressed', String(plan.dows.includes(d)));
    b.onclick = () => { // 最後の1つは外せない
      const next = plan.dows.includes(d) ? plan.dows.filter((x) => x !== d) : [...plan.dows, d];
      if (next.length) plan.dows = next;
      b.setAttribute('aria-pressed', String(plan.dows.includes(d)));
      draw();
    };
    return b;
  })));
  if (plan.type === 'monthly') kids.push(pickBox('日', 'dom', [...Array.from({ length: 28 }, (_, i) => [i + 1, `${i + 1}日`]), [LAST, '月末']]));
  if (plan.type === 'hours') kids.push(pickBox('間隔', 'every', HOURS.map((n) => [n, `${n}時間ごと`])));
  if (plan.type === 'minutes') kids.push(pickBox('間隔', 'every', MINUTES.map((n) => [n, `${n}分ごと`])));
  if (['daily', 'weekly', 'monthly'].includes(plan.type)) kids.push(pickBox('時', 'h', upTo(24, '時')));
  if (plan.type !== 'minutes') kids.push(pickBox('分', 'm', upTo(60, '分')));
  $('opts').replaceChildren(...kids);
}

/* ---- 時計 ---- */
const NS = 'http://www.w3.org/2000/svg';
const shape = (tag, props, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); if (text) e.textContent = text; return e; };
function clock(svg, { h, m }) {
  const g = shape('g', { class: h < 6 || h >= 18 ? 'night' : '' }), hand = (deg, len, width) => shape('line', { x1: 0, y1: 0, x2: 0, y2: -len, 'stroke-width': width, transform: `rotate(${deg})` });
  g.append(shape('circle', { r: 58, class: 'rim' }), shape('circle', { r: 51, class: 'face' }));
  for (let i = 1; i <= 12; i++) { const a = (i * Math.PI) / 6; g.append(shape('text', { x: (Math.sin(a) * 41).toFixed(1), y: (4 - Math.cos(a) * 41).toFixed(1) }, i)); }
  g.append(hand((h % 12) * 30 + m / 2, 22, 5), hand(m * 6, 33, 3), shape('circle', { r: 4, class: 'pin' }));
  svg.replaceChildren(g);
}

/* ---- 結果 ---- */
const PLACES = [
  { name: 'EventBridge Scheduler(AWS)', kind: 'aws', utc: false, note: '時間帯に「Asia/Tokyo」を選びます。日本時間のまま書けるので、AWSではこれがおすすめです。' },
  { name: 'EventBridge ルール(AWS)', kind: 'aws', utc: true, note: 'UTCで書きます。AWSは、これから作るならSchedulerをすすめています。' },
  { name: 'Azure Functions', kind: 'azure', utc: true, note: 'はじめの設定のまま(UTC)のときの式です。先頭の0は秒です。' },
  { name: 'Linuxのcron(時計がUTC)', kind: 'cron', utc: true, note: 'クラウドのサーバーは、UTCのことが多いです。date で確かめられます。' },
  { name: 'Linuxのcron(時計が日本時間)', kind: 'cron', utc: false, note: 'date を打って「JST」と出るサーバーで使います。' },
];
let timer = 0;
async function copy(text) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  $('toast').textContent = ok ? 'コピーしました' : 'コピーできませんでした'; $('toast').hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { $('toast').hidden = true; }, 2500);
}
function draw() {
  const runs = nextRuns(plan, Date.now()), a = seen(runs[0], false), b = seen(runs[0], true);
  $('words').textContent = words(plan);
  clock($('jst'), a); clock($('utc'), b);
  $('jst-at').textContent = `${a.dow}曜 ${a.time}`; $('utc-at').textContent = `${b.dow}曜 ${b.time}`;
  $('gap').textContent = plan.type === 'minutes' ? '分ごとの予定は、9時間ずれても同じ式です。' : a.d !== b.d ? `UTCでは、まだ前の日の${b.dow}曜です。${plan.type === 'weekly' ? '式の曜日も1つ前になります。' : plan.type === 'monthly' ? '式の日にちも1つ前になります。' : ''}` : 'UTCは、日本より9時間おそい時計です。日付は同じです。';
  $('out').replaceChildren(...PLACES.map((p) => {
    const x = expression(plan, p.kind, p.utc), kids = [el('h2', { textContent: p.name })];
    if (x.text) { const c = el('button', { type: 'button', textContent: 'コピー', ariaLabel: `${p.name}の式をコピー` }); c.onclick = () => copy(x.text); kids.push(el('div', { className: 'code' }, el('code', { textContent: x.text }), c)); }
    else kids.push(el('p', { className: 'why', textContent: x.why }));
    kids.push(el('p', { className: 'clock', textContent: p.note }));
    return el('div', { className: 'place' }, ...kids);
  }));
  $('next').replaceChildren(...runs.map((t) => { const s = seen(t, false), u = seen(t, true); return el('li', {}, el('b', { textContent: `${s.y}年${s.mo}月${s.d}日(${s.dow}) ${s.time}` }), el('span', { textContent: `UTC ${u.mo}/${u.d} ${u.time}` })); }));
}
$('plan').onsubmit = (e) => e.preventDefault();
document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
setInterval(draw, 60_000);
drawOpts(); draw();
