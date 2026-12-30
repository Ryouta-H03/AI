import { KINDS, PLACES, listOf, newTrip, valid } from './items.js';
import { createNotes, newId } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const store = createNotes({ storage, name: 'trip-bag', valid, onChange: () => draw() });
const START = newTrip();
const trip = () => store.get('trip') ?? START;
let fresh = '';
const save = (patch) => { store.put({ ...trip(), ...patch, at: Date.now() }); draw(); };

function draw() {
  const t = trip(), list = listOf(t), inBag = list.filter((i) => t.packed.includes(i.id)), rest = list.length - inBag.length;
  $('nights').textContent = `${t.nights}泊${t.nights + 1}日`;
  $('less').disabled = t.nights <= 1; $('more').disabled = t.nights >= 30;
  for (const b of $('kinds').children) b.setAttribute('aria-pressed', String(t.kinds.includes(b.dataset.kind)));
  const label = (i) => `${i.name}${i.count > 1 ? ` ${i.count}つ` : ''}`;
  $('case').replaceChildren(...(inBag.length ? inBag.map((i) => el('span', { className: `${i.place}${i.id === fresh ? ' new' : ''}`, textContent: label(i) })) : [el('p', { textContent: t.back ? '帰りに入れたものから、もう一度印をつけます' : 'かばんは空です。入れたものに印をつけましょう' })]));
  fresh = '';
  $('say').textContent = rest ? `${t.back ? '帰りの確認: ' : ''}あと${rest}つ` : t.back ? '忘れ物はありません。気をつけて帰りましょう' : '全部入りました。いってらっしゃい';
  $('turn').textContent = t.back ? '行きの準備に戻る' : '帰りの確認を始める';
  $('turn').className = !rest && !t.back ? 'primary' : '';
  $('reset').hidden = !t.skip.length;
  const focus = document.activeElement?.dataset?.id;
  $('list').replaceChildren(...PLACES.map(([place, name]) => [name, place, list.filter((i) => i.place === place)]).filter((g) => g[2].length).map(([name, place, some]) => el('div', {}, el('h2', {}, el('i', { className: place }), name), el('ul', {}, ...some.map((i) => {
    const c = el('input', { type: 'checkbox', checked: t.packed.includes(i.id) });
    c.dataset.id = i.id;
    c.onchange = () => { if (c.checked) fresh = i.id; save({ packed: c.checked ? [...trip().packed, i.id] : trip().packed.filter((x) => x !== i.id) }); };
    const out = el('button', { type: 'button', textContent: '外す', ariaLabel: `${i.name}を一覧から外す` });
    out.onclick = () => { const old = trip(); save(i.own ? { own: old.own.filter((o) => o.id !== i.id) } : { skip: [...old.skip, i.id] }); toast(`${i.name}を外しました。次の旅にも出ません`, () => save({ own: old.own, skip: old.skip })); };
    return el('li', {}, el('label', {}, c, el('span', {}, label(i), ...(i.note ? [el('small', { textContent: i.note })] : []))), out);
  })))));
  if (focus) $('list').querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}

let undo = null, timer = 0;
function toast(text, back) {
  undo = back; $('said').textContent = text; $('toast').hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { $('toast').hidden = true; }, 9000);
}
$('undo').onclick = () => { $('toast').hidden = true; undo?.(); };

$('kinds').append(...KINDS.map(([id, name]) => {
  const b = el('button', { type: 'button', textContent: name });
  b.dataset.kind = id;
  b.onclick = () => { const k = trip().kinds; save({ kinds: k.includes(id) ? k.filter((x) => x !== id) : [...k, id] }); };
  return b;
}));
$('less').onclick = () => save({ nights: Math.max(1, trip().nights - 1) });
$('more').onclick = () => save({ nights: Math.min(30, trip().nights + 1) });
$('turn').onclick = () => { const old = trip(); save({ back: !old.back, packed: [] }); toast(old.back ? '印を消して、行きの準備に戻しました' : '印を消して、帰りの確認を始めました', () => save({ back: old.back, packed: old.packed })); scrollTo(0, 0); };
$('fresh').onclick = () => { const old = trip(); save(newTrip(old)); toast('次の旅の準備を始めました', () => save(old)); };
$('reset').onclick = () => save({ skip: [] });
$('add').onsubmit = (e) => {
  e.preventDefault();
  const name = $('name').value.trim(), own = trip().own;
  if (!name || own.length >= 60) { $('name').focus(); return; }
  save({ own: [...own, { id: newId(), name }] });
  $('name').value = '';
};
draw();
const use = async (name) => { try { return (await globalThis.claude?.use?.(name)) ?? null; } catch { return null; } };
use('db').then((db) => { if (db) store.connect(db); });
