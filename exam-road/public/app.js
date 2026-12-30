import { EXAMS } from './exams.js';
import { addDays, arrange, between, busiest, dateOf, isKey, keyOf, look, readTopics, valid, writeTopics } from './plan.js';
import { createNotes } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const today = () => keyOf(new Date());
const fmt = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' });
const show = (key) => fmt.format(dateOf(key));

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const store = createNotes({ storage, name: 'exam-road', valid, onChange: () => { if (!editing) draw(); } });
let editing = false, before = null; // before: 組み直す前の計画
const plan = () => store.get('plan');
const save = (p) => { store.put({ ...p, at: Date.now() }); draw(); };

/* ---- 計画をつくる ---- */
$('exams').append(...[...EXAMS, { id: 'own', name: '自分で書く', code: 'ほかの資格やテスト', topics: '' }].map((e) => {
  const r = el('input', { type: 'radio', name: 'which', value: e.id });
  r.onchange = () => { $('name').value = e.id === 'own' ? '' : e.name; $('topics').value = e.topics; };
  return el('label', {}, r, el('span', {}, e.name, el('small', { textContent: e.code })));
}));
$('rest').append(el('div', {}, ...['日', '月', '火', '水', '木', '金', '土'].map((n, i) => el('label', { title: `${n}曜日` }, el('input', { type: 'checkbox', value: i, ariaLabel: `${n}曜日` }), n))));
const restBoxes = () => [...$('rest').querySelectorAll('input')];

function openSetup() {
  const p = plan();
  editing = true;
  $('exam').min = addDays(today(), 1);
  $('setup').reset();
  $('wrong').textContent = '';
  if (p) {
    $('name').value = p.name; $('exam').value = p.exam; $('topics').value = writeTopics(p.topics);
    for (const b of restBoxes()) b.checked = p.rest.includes(Number(b.value));
  }
  draw();
  scrollTo(0, 0);
}
$('setup').onsubmit = (e) => {
  e.preventDefault();
  const old = plan(), exam = $('exam').value, rest = restBoxes().filter((b) => b.checked).map((b) => Number(b.value));
  const wrong = (text) => { $('wrong').textContent = text; };
  const topics = readTopics($('topics').value).map((t) => ({ ...t, due: exam, done: old?.topics.find((o) => o.name === t.name && o.group === t.group)?.done ?? '' }));
  if (!isKey(exam) || exam <= today()) return wrong('試験の日は、明日よりあとの日にしてください。');
  if (!topics.length) return wrong('勉強することを、1行に1つ書いてください。');
  const next = arrange({ id: 'plan', at: Date.now(), name: $('name').value.trim(), exam, rest, topics, review: '' }, today());
  if (!next) return wrong('試験の日までに、勉強できる日がありません。休む曜日を減らしてください。');
  editing = false; before = null;
  save(next);
  scrollTo(0, 0);
};
$('cancel').onclick = () => { editing = false; draw(); };
$('edit').onclick = openSetup;

/* ---- 今日 ---- */
function mark(topic, done) {
  const p = plan();
  save({ ...p, topics: p.topics.map((t) => (t.name === topic.name && t.group === topic.group ? { ...t, done } : t)) });
}
function drawNow(p, now) {
  const s = look(p, now), kids = [el('p', { className: 'count' }, p.name)];
  if (s.days > 0) kids.push(el('p', { className: 'count' }, '試験まで', el('b', { textContent: s.days }), '日'));
  const say = (t) => kids.push(el('p', { className: 'say', textContent: t }));
  const again = (text) => { const b = el('button', { type: 'button', className: 'primary', textContent: text }); b.onclick = openSetup; kids.push(el('p', { className: 'say' }, b)); };
  if (s.state === 'over') { say('試験の日が終わりました。ここまで歩いた道は、下に残っています。'); again('次の試験の道をつくる'); }
  else if (s.state === 'exam') say('今日は試験の日です。ここまで歩いてきた道を信じて、いってらっしゃい。');
  else if (s.state === 'review') say(`範囲はすべて終わりました。試験まで、まちがえた問題を見直しましょう。`);
  else {
    if (s.late) {
      const b = el('button', { type: 'button', textContent: '残りの日で組み直す' });
      b.onclick = () => { const n = arrange(p, now); if (n) { before = p; save(n); } else openSetup(); };
      kids.push(el('div', { className: 'late' }, `予定より${s.late}日遅れています。`, el('br'), b));
    } else if (before) {
      const b = el('button', { type: 'button', textContent: '元の予定に戻す' });
      b.onclick = () => { const o = before; before = null; save({ ...o, topics: o.topics.map((t, i) => ({ ...t, done: p.topics[i]?.done ?? t.done })) }); };
      kids.push(el('div', { className: 'late' }, '残りの日で組み直しました。', el('br'), b));
    }
    const some = p.topics.some((t) => t.done === now), due = s.now[0].due;
    kids.push(el('h2', { textContent: s.state === 'rest' ? '今日は休みの日。次にやること' : some && due > now ? '今日の分は終わり。次にやること' : due <= now ? '今日やること' : '今やっているところ' }));
    kids.push(el('ul', {}, ...s.now.slice(0, 5).map((t) => {
      const b = el('button', { type: 'button', className: 'primary', textContent: '終わった', ariaLabel: `${t.name}が終わった` });
      b.onclick = () => mark(t, now);
      return el('li', {}, el('div', {}, el('strong', { textContent: t.name }), el('span', { textContent: t.due < now ? `${show(t.due)}までの予定でした` : t.due === now ? '今日まで' : `${show(t.due)}まで(あと${between(now, t.due)}日)` })), b);
    })));
    if (s.now.length > 5) say(`ほかに${s.now.length - 5}つあります。`);
    if (busiest(p) > 3) say('1日に4つ以上の日があります。勉強することを減らすか、試験の日を見直すと、無理がありません。');
  }
  say(`${p.topics.length}のうち、${s.done}が終わりました。`);
  $('now').replaceChildren(...kids);
}

/* ---- 道 ---- */
const NS = 'http://www.w3.org/2000/svg';
const shape = (tag, props) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) { if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v); } return e; };
function drawRoad(p, now) {
  const rows = [];
  p.topics.forEach((t, i) => { if (t.group && t.group !== p.topics[i - 1]?.group) rows.push({ sign: t.group }); rows.push({ topic: t, n: i + 1 }); });
  if (p.review) rows.push({ review: p.review });
  rows.push({ goal: true });
  const next = p.topics.find((t) => !t.done), X = (i) => 62 + 30 * Math.sin(i * 0.95), W = 190;
  let y = 46;
  rows.forEach((r, i) => { r.x = X(i); r.y = y; y += r.sign ? 62 : 74; });
  const H = y - 20, line = (list) => list.map((r, i) => { if (!i) return `M${r.x} ${r.y}`; const q = list[i - 1], m = (q.y + r.y) / 2; return `C${q.x} ${m} ${r.x} ${m} ${r.x} ${r.y}`; }).join('');
  const svg = shape('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
  const way = (d, color, width, more = {}) => svg.append(shape('path', { d, fill: 'none', style: `stroke:var(${color})`, 'stroke-width': width, 'stroke-linecap': 'round', ...more }));
  way(`M${rows[0].x} -10L${rows[0].x} ${rows[0].y}${line(rows).replace(/^M[^C]*/, '')}`, '--way', 30);
  const reach = rows.findLastIndex((r) => r.topic?.done && !p.topics.slice(0, r.n).some((t) => !t.done));
  if (reach >= 0) way(line([{ x: rows[0].x, y: -10 }, ...rows.slice(0, reach + 1)]), '--walked', 5, { 'stroke-dasharray': '1 13' });
  rows.forEach((r, i) => { // 道が右に寄ったところの左に、木を置く
    if (r.x < 80 || r.sign) return;
    const tx = 20, ty = r.y + 8, g = shape('g', { transform: `translate(${tx} ${ty}) scale(${i % 2 ? 1 : 0.86})` });
    g.append(shape('path', { d: 'M-2.5 8h5v14h-5z', style: 'fill:var(--trunk)' }), ...(i % 4 < 2
      ? [shape('path', { d: 'M0-30 14-6H8L17 11H-17L-8-6H-14z', style: 'fill:var(--tree2)' })]
      : [shape('circle', { r: 16, cy: -6, style: 'fill:var(--tree)' })]));
    svg.append(g);
  });
  const goal = rows.at(-1), flag = shape('g', { transform: `translate(${goal.x} ${goal.y})` });
  flag.append(shape('path', { d: 'M-1.5-30h3v40h-3z', style: 'fill:var(--trunk)' }), shape('path', { d: 'M1.5-30 24-21 1.5-12z', style: 'fill:var(--denim)' }));
  svg.append(flag);

  const li = (r, className, kid) => { const e = el('li', { className }, kid); e.style.cssText = `top:${r.y}px;--x:${r.topic ? r.x - 22 : r.x}px`; return e; };
  const ol = el('ol', {}, ...rows.map((r) => {
    if (r.sign) return li(r, '', el('div', { className: 'sign', textContent: r.sign }));
    if (r.review) return li(r, 'rev', el('div', {}, '見直しの期間', el('small', { textContent: `${show(r.review)}から` })));
    if (r.goal) return li(r, 'goal', el('div', {}, el('b', { textContent: '試験の日' }), el('small', { textContent: show(p.exam) })));
    const t = r.topic, over = !t.done && t.due < now;
    const b = el('button', { type: 'button' }, el('span', { className: 'stone', textContent: r.n }), el('span', {}, t.name, el('small', { textContent: t.done ? `${show(t.done)}に終わった` : `${show(t.due)}まで` })));
    b.setAttribute('aria-pressed', String(!!t.done));
    b.dataset.n = r.n;
    b.onclick = () => mark(t, t.done ? '' : now);
    return li(r, `${t.done ? 'done' : ''}${t === next ? ' here' : ''}${over ? ' over' : ''}`, b);
  }));
  ol.style.height = `${H}px`;
  const focus = document.activeElement?.dataset?.n;
  $('road').replaceChildren(svg, ol);
  if (focus) $('road').querySelector(`[data-n="${focus}"]`)?.focus({ preventScroll: true });
}

function draw() {
  const p = plan(), form = editing || !p, now = today();
  $('setup').hidden = !form; $('view').hidden = form;
  $('cancel').hidden = !p; $('edit').hidden = form;
  if (!form) { drawNow(p, now); drawRoad(p, now); }
}

/* ---- つなぎ込み ---- */
let day = today();
const turn = () => { if (day !== today()) { day = today(); if (!editing) draw(); } };
document.addEventListener('visibilitychange', turn);
setInterval(turn, 60_000);
$('exam').min = addDays(today(), 1);
draw();
const use = async (name) => { try { return (await globalThis.claude?.use?.(name)) ?? null; } catch { return null; } };
use('db').then((db) => { if (db) store.connect(db); });
