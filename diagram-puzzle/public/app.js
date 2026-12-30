import { PARTS, PUZZLES, check, slotsOf, trayOf } from './puzzles.js';
import { drawLines, drawMini } from './board.js';
import { createStore } from './store.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const valid = (r) => !!r && PUZZLES.some((p) => p.id === r.id) && Number.isFinite(r.at) && Number.isInteger(r.tries);
const store = createStore({ storage, name: 'diagram-puzzle', valid, onChange: () => { if (!$('list').hidden) drawList(); } });

let cloud = 'aws';
try { if (storage.getItem('diagram-puzzle.cloud') === 'azure') cloud = 'azure'; } catch { /* 使えない端末 */ }
let puzzle = null, placed = {}, active = null, results = null, tries = 0;
const name = (id) => PARTS[id][cloud];
const solved = () => results?.every((r) => r.ok);

/* ---- お題の一覧 ---- */
function drawList() {
  const done = PUZZLES.filter((p) => store.get(p.id)).length;
  $('score').textContent = done ? `${PUZZLES.length}問のうち${done}問できました。` : '';
  $('puzzles').replaceChildren(...PUZZLES.map((p) => {
    const r = store.get(p.id);
    return el('a', { className: 'puzzle', href: `#${p.id}` },
      el('div', { className: 'mini' }, drawMini(p)),
      el('div', {}, el('h3', { textContent: p.title }), el('p', { textContent: `${['', 'やさしい', 'ふつう', 'むずかしい'][p.level]}、空欄${slotsOf(p).length}つ` }),
        ...(r ? [el('p', { className: 'done', textContent: r.tries === 1 ? '1回で正解' : 'できました' })] : [])));
  }));
}

/* ---- パズル ---- */
const ROW = 104, BOX = 58;
function drawBoard() {
  const board = $('board'), w = board.clientWidth, h = puzzle.rows * ROW;
  if (!w) return;
  const focus = document.activeElement?.dataset?.slot;
  board.style.height = `${h}px`;
  board.style.setProperty('--w', `${Math.min(190, w / puzzle.cols - 10)}px`);
  board.replaceChildren(drawLines(puzzle, w, h, BOX), ...Object.entries(puzzle.nodes).map(([id, n]) => {
    const part = placed[id], r = results?.find((x) => x.slot === id);
    const e = n.answer
      ? el('button', { type: 'button', className: `node slot${part ? ' filled' : ''}${r ? (r.ok ? ' ok' : ' ng') : ''}`, textContent: part ? name(part) : n.need, disabled: !!results, onclick: () => { active = id; draw(); } })
      : el('div', { className: 'node fixed', textContent: n.label });
    if (n.answer) {
      e.dataset.slot = id;
      e.setAttribute('aria-pressed', String(!results && active === id));
      e.setAttribute('aria-label', `空欄「${n.need}」${part ? `:${name(part)}` : ''}${r ? (r.ok ? '、正解' : '、ちがう') : ''}`);
    }
    e.style.left = `${((n.at[0] + 0.5) / puzzle.cols) * 100}%`;
    e.style.top = `${((n.at[1] + 0.5) / puzzle.rows) * 100}%`;
    return e;
  }));
  if (focus) board.querySelector(`[data-slot="${focus}"]`)?.focus({ preventScroll: true });
}

function place(part) {
  const from = slotsOf(puzzle).find((s) => placed[s] === part);
  if (from) delete placed[from];
  if (from !== active) placed[active] = part; // 同じ札をもう一度押すと、外れる
  const empty = slotsOf(puzzle).find((s) => !placed[s]);
  if (empty) active = empty;
  draw();
  document.querySelector(`#tray [data-part="${part}"]`)?.focus({ preventScroll: true });
}

function draw() {
  const slots = slotsOf(puzzle), full = slots.every((s) => placed[s]);
  drawBoard();
  $('guide').hidden = !!results;
  $('guide').textContent = full ? '全部うまりました。答え合わせをしましょう。' : `「${puzzle.nodes[active].need}」に入る部品は?`;
  $('tray').hidden = !!results;
  $('tray').replaceChildren(...trayOf(puzzle, cloud).map((id) => {
    const b = el('button', { type: 'button', textContent: name(id), onclick: () => place(id) });
    b.dataset.part = id;
    b.setAttribute('aria-pressed', String(Object.values(placed).includes(id)));
    return b;
  }));
  $('check').hidden = !!results;
  $('check').disabled = !full;
  $('retry').hidden = !results || solved();
  $('clear').hidden = !Object.keys(placed).length;
  $('result').hidden = !results;
  $('next').hidden = !solved();
  if (!results) return;
  const next = PUZZLES[PUZZLES.indexOf(puzzle) + 1];
  $('next').href = next ? `#${next.id}` : '#list';
  $('next').textContent = next ? '次のお題へ' : 'お題の一覧へ';
  $('result').replaceChildren(
    el('h3', { tabIndex: -1, textContent: solved() ? '完成です' : `${slots.length}つのうち${results.filter((r) => r.ok).length}つ正解` }),
    ...results.map((r) => el('div', { className: r.ok ? 'ok' : 'ng' }, el('b', { textContent: `${puzzle.nodes[r.slot].need}:${name(r.part)}` }), r.why)),
    ...(solved() ? [el('div', { className: 'pit' }, el('b', { textContent: '落とし穴' }), puzzle.pitfall)] : []));
}

function start(p) {
  puzzle = p; placed = {}; results = null; tries = 0; active = slotsOf(p)[0];
  $('title').textContent = p.title;
  $('story').textContent = p.story;
  draw();
}

$('check').onclick = () => {
  results = check(puzzle, placed); tries++;
  if (solved() && !store.get(puzzle.id)) store.put({ id: puzzle.id, at: Date.now(), tries });
  draw();
  $('result').querySelector('h3').focus({ preventScroll: true });
  $('result').scrollIntoView({ block: 'nearest' });
};
$('retry').onclick = () => {
  for (const r of results) if (!r.ok) delete placed[r.slot];
  results = null; active = slotsOf(puzzle).find((s) => !placed[s]);
  draw(); $('title').scrollIntoView({ block: 'start' });
};
$('clear').onclick = () => { const t = tries; start(puzzle); tries = t; };

/* ---- つなぎ込み ---- */
function drawCloud() { for (const b of document.querySelectorAll('[data-cloud]')) b.setAttribute('aria-pressed', String(b.dataset.cloud === cloud)); }
for (const b of document.querySelectorAll('[data-cloud]')) b.onclick = () => {
  cloud = b.dataset.cloud;
  try { storage.setItem('diagram-puzzle.cloud', cloud); } catch { /* 使えない端末 */ }
  drawCloud(); if (puzzle) draw();
};
function route() {
  const p = PUZZLES.find((x) => `#${x.id}` === location.hash);
  $('list').hidden = !!p; $('play').hidden = !p;
  if (p) { start(p); $('title').focus({ preventScroll: true }); } else { puzzle = null; drawList(); }
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
let width = 0;
const watch = new ResizeObserver(() => { const w = $('board').clientWidth; if (puzzle && w !== width) { width = w; drawBoard(); } });
watch.observe($('board'));
drawCloud(); route();
Promise.resolve(globalThis.claude?.use?.('db')).then((db) => { if (db) store.connect(db); }, () => {});
