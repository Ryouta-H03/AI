import { FOODS, addDays, iconOf, inFridge, keyOf, leftText, isKey, shelfOf, tally, valid } from './foods.js';
import { dishPrompt, messageOf, readDish, usable } from './ai.js';
import { createNotes, newId } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const icon = (id) => el('span', { className: 'icon', innerHTML: iconOf(id) }); // このアプリの絵だけが入る
const today = () => keyOf(new Date());

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const items = createNotes({ storage, name: 'eat-up', valid, onChange: () => draw() });
let fresh = '', sample = null, busy = false;

/* ---- 冷蔵庫 ---- */
const SHELVES = [['today', '今日まで', '今日までのものは、ありません。'], ['soon', '3日以内', '3日以内のものは、ありません。'], ['later', 'まだ大丈夫', 'ここには、4日以上あるものが入ります。']];

function draw() {
  const now = today(), have = inFridge(items.list), n = tally(items.list, now);
  const shelf = (id, title, none) => {
    const list = have.filter((i) => shelfOf(i, now) === id);
    const body = !list.length ? [el('p', { className: 'none', textContent: have.length || id !== 'today' ? none : 'まだ空です。「冷蔵庫に入れる」から、ある物を押してください。' })]
      : [...(id === 'past' ? [el('p', { className: 'say', textContent: list.some((i) => i.type === 'use') ? '消費期限がすぎたものは、食べないでください。' : '賞味期限がすぎています。見た目やにおいを確かめて、迷ったら食べないでください。' })] : []),
        el('ul', {}, ...list.map((i) => {
          const b = el('button', { type: 'button', className: `item${i.id === fresh ? ' new' : ''}` }, icon(i.kind), el('span', { className: 'name', textContent: i.name }), el('span', { className: 'left', textContent: leftText(i, now) }));
          b.dataset.id = i.id; b.onclick = () => openCard(i.id);
          return el('li', {}, b);
        }))];
    return el('div', { className: `shelf ${id}` }, el('h2', {}, title, ...(list.length ? [el('small', { textContent: `${list.length}つ` })] : [])), ...body);
  };
  const focus = document.activeElement?.dataset?.id;
  $('shelves').replaceChildren(...(have.some((i) => shelfOf(i, now) === 'past') ? [shelf('past', '期限がすぎたもの')] : []), ...SHELVES.map((s) => shelf(...s)));
  if (focus) $('shelves').querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  fresh = '';
  $('tally').textContent = n.eaten || n.binned ? `今月は、${n.eaten}つ食べきり、${n.binned}つ捨てました` : '';
  $('cook').hidden = !sample;
  $('think').disabled = busy || !usable(items.list, now).length;
}

/* ---- 入れる、元に戻す ---- */
let undo = null, fixing = '', timer = 0;
function toast(text, back, fixId = '') {
  undo = back; fixing = fixId;
  $('said').textContent = text;
  $('fix').hidden = !fixId; $('undo').hidden = !back;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').hidden = true; }, 9000);
}
$('undo').onclick = () => { $('toast').hidden = true; undo?.(); draw(); };
$('fix').onclick = () => { $('toast').hidden = true; openCard(fixing); };

function add(name, kind, days, type) {
  const item = { id: newId(), at: Date.now(), name, kind, until: addDays(today(), days), type, state: 'have' };
  items.put(item); fresh = item.id;
  draw();
  toast(`${name}を入れました(${leftText(item, today())})`, () => items.remove(item.id), item.id);
  return item;
}
$('chips').append(...FOODS.map((f) => { const b = el('button', { type: 'button' }, icon(f.id), f.name); b.onclick = () => add(f.name, f.id, f.days, f.type); return b; }));
$('own').onsubmit = (e) => {
  e.preventDefault();
  const name = $('name').value.trim();
  if (!name) { $('name').focus(); return; }
  $('name').value = '';
  const known = FOODS.find((f) => f.name === name);
  const item = add(name, known?.id ?? 'other', known?.days ?? 3, known?.type ?? 'use');
  if (!known) { $('toast').hidden = true; openCard(item.id); } // 日数がわからないので、日付を聞く
};

/* ---- 1つの食べ物 ---- */
let shown = '';
const types = () => [...document.querySelectorAll('[name=type]')];
function openCard(id) {
  const i = items.get(id);
  if (!i) return;
  shown = id;
  $('card-icon').innerHTML = iconOf(i.kind);
  $('card-name').textContent = i.name;
  $('until').value = i.until;
  for (const r of types()) r.checked = r.value === i.type;
  $('card-left').textContent = leftText(i, today());
  if (!$('card').open) $('card').showModal();
}
function change(patch) {
  const i = items.get(shown);
  if (!i) { $('card').close(); return null; }
  items.put({ ...i, ...patch });
  draw();
  return i;
}
$('until').onchange = () => { if (isKey($('until').value) && change({ until: $('until').value })) $('card-left').textContent = leftText(items.get(shown), today()); };
for (const r of types()) r.onchange = () => change({ type: r.value });
const end = (state, said) => () => { const i = change({ state, done: today() }); $('card').close(); if (i) toast(`${i.name}${said}`, () => items.put({ ...i })); };
$('eaten').onclick = end('eaten', 'を食べきりました');
$('binned').onclick = end('binned', 'を捨てました');
$('erase').onclick = () => { const i = items.get(shown); $('card').close(); if (!i) return; items.remove(i.id); draw(); toast(`${i.name}を消しました`, () => items.put(i)); };
$('card').onclick = (e) => { if (e.target === $('card')) $('card').close(); };

/* ---- 今ある物で一品 ---- */

$('think').onclick = async () => {
  const now = today(), list = usable(items.list, now);
  if (busy || !list.length) return;
  busy = true; draw();
  $('dish').replaceChildren();
  $('cook-note').textContent = '期限の近いものから、料理を考えています。';
  try {
    const d = readDish(await sample.json(dishPrompt(list, now), { cache: false }), list);
    if (!d) throw { code: 'invalid_json' };
    $('cook-note').textContent = '';
    $('dish').replaceChildren(el('h3', { textContent: d.dish }),
      el('p', { textContent: `使うもの: ${d.uses.join('、')}${d.extra.length ? `(ほかに ${d.extra.join('、')})` : ''}` }),
      el('ol', {}, ...d.steps.map((s) => el('li', { textContent: s }))),
      el('p', { textContent: 'AIの案です。アレルギーと、火の通りは自分で確かめてください。' }));
    $('think').textContent = '別の料理を考えてもらう';
  } catch (e) { $('cook-note').textContent = messageOf(e?.code); } finally { busy = false; draw(); }
};

/* ---- つなぎ込み ---- */
let day = today();
const turn = () => { if (day !== today()) { day = today(); draw(); } }; // 日付が変わったら、棚を並べ直す
document.addEventListener('visibilitychange', turn);
setInterval(turn, 60_000);
const use = async (name) => { try { return (await globalThis.claude?.use?.(name)) ?? null; } catch { return null; } };
use('sample').then((s) => { sample = s; draw(); });
use('db').then((db) => { if (db) items.connect(db); });
draw();
