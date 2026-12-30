import { CLOUDS, KEPT, cidr, layout, readHome, rectOf, sizeOf, textOf, valid, viewOf } from './subnet.js';
import { createNotes, newId } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const num = (n) => n.toLocaleString('ja-JP');

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const SAMPLE = { id: 'plan', at: 0, cloud: 'aws', home: '10.0.0.0/16', rooms: [{ id: 's1', name: 'web', need: 100 }, { id: 's2', name: 'app', need: 200 }, { id: 's3', name: 'db', need: 20 }] };
const store = createNotes({ storage, name: 'subnet-rooms', valid, onChange: () => draw() });
const plan = () => store.get('plan') ?? SAMPLE;
const save = (patch) => { store.put({ ...plan(), ...patch, at: Date.now() }); draw(); };
let chosen = '', typing = false; // typing: 家の範囲を書いている途中

function draw() {
  const p = plan(), home = readHome(p.home, p.cloud), c = CLOUDS[p.cloud];
  const { placed, over, used, spare } = layout(home, p.rooms, p.cloud);
  for (const b of $('cloud').children) b.setAttribute('aria-pressed', String(b.dataset.cloud === p.cloud));
  $('home-kind').textContent = c.home;
  if (!typing) { $('home').value = p.home; $('home').removeAttribute('aria-invalid'); $('home-note').textContent = `${num(sizeOf(home.prefix))}個のアドレスが入ります。`; }
  if (!placed.some((r) => r.id === chosen)) chosen = placed[0]?.id ?? '';
  const view = viewOf(home, used), focus = document.activeElement?.dataset?.room;

  // 間取り図
  const put = (e, block) => {
    const r = rectOf(block, view);
    e.style.cssText = `left:${r.x}%;top:${r.y}%;width:${r.w}%;height:${r.h}%`;
    return r;
  };
  const inView = (b) => b.start < view.start + sizeOf(view.prefix);
  $('house').replaceChildren(...placed.map((r) => {
    const b = el('button', { type: 'button' }), { w, h } = put(b, r), size = w >= 40 && h >= 20 ? 'big' : w >= 20 && h >= 10 ? 'mid' : w >= 6 && h >= 6 ? 'tiny' : 'dot';
    b.className = `f${(r.no - 1) % 5} ${size}`;
    if (size === 'tiny') b.append(el('b', { textContent: r.no }));
    else if (size !== 'dot') b.append(el('b', { textContent: r.name }), el('span', { className: 'cidr', textContent: size === 'big' ? cidr(r) : `/${r.prefix}` }), ...(size === 'big' ? [el('span', { textContent: `${num(sizeOf(r.prefix) - KEPT)}台まで` })] : []));
    b.setAttribute('aria-label', `${r.name} ${cidr(r)}`);
    b.setAttribute('aria-pressed', String(r.id === chosen));
    b.dataset.room = r.id;
    b.onclick = () => { chosen = r.id; draw(); };
    return b;
  }), ...spare.filter(inView).map((s) => {
    const d = el('div', { className: 'yard' }), { w, h } = put(d, s);
    if (w >= 20 && h >= 10) d.append(el('span', { textContent: '空き' }), el('span', { className: 'cidr', textContent: `/${s.prefix}` }));
    return d;
  }));
  if (focus) $('house').querySelector(`[data-room="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  const share = 2 ** (view.prefix - home.prefix);
  $('scale').textContent = !placed.length ? '部屋を足すと、ここに間取りができます。' : share === 1 ? '家の全体です。' : `図は、使っているところ(${cidr(view)})を大きくしたものです。家の全体は、この${num(share)}倍あります。`;

  // 選んだ部屋
  const r = placed.find((x) => x.id === chosen);
  if (r) {
    const last = r.start + sizeOf(r.prefix) - 1, at = [r.start, r.start + 1, r.start + 2, r.start + 3, last];
    $('detail').replaceChildren(el('h2', {}, r.name, el('span', { textContent: cidr(r) })),
      el('p', { className: 'sum', textContent: `/${r.prefix}は${num(sizeOf(r.prefix))}個。${c.name}が${KEPT}個を使うので、つなげるのは${num(sizeOf(r.prefix) - KEPT)}台までです。` }),
      el('dl', {}, el('dt', { textContent: textOf(r.start + 4) }), el('dd', { textContent: 'つなげる最初の番号' }), el('dt', { textContent: textOf(last - 1) }), el('dd', { textContent: 'つなげる最後の番号' })),
      el('h3', { textContent: `${c.name}が使う番号` }),
      el('dl', {}, ...at.flatMap((n, i) => [el('dt', { textContent: textOf(n) }), el('dd', { textContent: c.kept[i] })])));
  } else $('detail').replaceChildren();

  // 一覧
  $('over').textContent = over.length ? `「${over.map((x) => x.name).join('」「')}」が入りません。家を広くするか、台数を減らしてください。` : '';
  $('copy').disabled = !placed.length;
  $('rooms').replaceChildren(...[...placed, ...over].map((x) => {
    const del = el('button', { type: 'button', textContent: '消す', ariaLabel: `${x.name}を消す` });
    del.onclick = () => { const old = p.rooms; save({ rooms: old.filter((o) => o.id !== x.id) }); toast(`${x.name}を消しました`, () => save({ rooms: old })); };
    return el('li', {}, el('span', { className: `no f${(x.no - 1) % 5}`, textContent: x.no }),
      el('div', {}, el('strong', { textContent: x.name }), x.start === undefined ? el('small', { textContent: `入りません(/${x.prefix}が必要)` }) : el('small', {}, el('code', { textContent: cidr(x) }), el('br'), `${num(x.need)}台の予定、${num(sizeOf(x.prefix) - KEPT)}台まで`)), del);
  }));
}

/* ---- 操作 ---- */
let undo = null, timer = 0;
function toast(text, back = null) {
  undo = back; $('said').textContent = text; $('undo').hidden = !back; $('toast').hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { $('toast').hidden = true; }, 9000);
}
$('undo').onclick = () => { $('toast').hidden = true; undo?.(); };

function tryHome(cloud, text) {
  const h = readHome(text, cloud);
  if (h.error) { typing = true; $('home').setAttribute('aria-invalid', 'true'); $('home-note').textContent = h.error; return false; }
  typing = false;
  save({ cloud, home: cidr(h) });
  return true;
}
$('home').oninput = () => { typing = true; };
$('home').onchange = () => tryHome(plan().cloud, $('home').value);
for (const b of $('cloud').children) b.onclick = () => {
  const text = plan().home;
  if (!readHome(text, b.dataset.cloud).error) { typing = false; save({ cloud: b.dataset.cloud }); return; }
  const fit = b.dataset.cloud === 'aws' && Number(text.split('/')[1]) < 16 ? '/16' : '/28', old = plan(); // 広すぎる、狭すぎるときは、入る大きさに直す
  typing = false;
  save({ cloud: b.dataset.cloud, home: `${text.split('/')[0]}${fit}` });
  toast(`${CLOUDS[b.dataset.cloud].name}に合わせて、家を${fit}にしました`, () => save({ cloud: old.cloud, home: old.home }));
};
$('add').onsubmit = (e) => {
  e.preventDefault();
  const name = $('name').value.trim(), need = Number($('need').value.normalize('NFKC').replace(/[,\s台]/g, '') || NaN), rooms = plan().rooms;
  const wrong = !name ? ['name', '部屋の名前を入れてください。'] : !Number.isInteger(need) || need < 1 || need > 1_000_000 ? ['need', '台数は、1から1,000,000までの数字で入れてください。'] : rooms.length >= 40 ? ['name', '部屋は40までです。'] : null;
  $('wrong').textContent = wrong?.[1] ?? '';
  if (wrong) { $(wrong[0]).focus(); return; }
  const room = { id: newId(), name, need };
  chosen = room.id;
  save({ rooms: [...rooms, room] });
  $('name').value = $('need').value = '';
  $('name').focus({ preventScroll: true });
};
$('copy').onclick = async () => {
  const p = plan(), { placed } = layout(readHome(p.home, p.cloud), p.rooms, p.cloud);
  const text = [`${CLOUDS[p.cloud].home}\t${p.home}`, '名前\t範囲\tつなげる台数', ...placed.map((r) => `${r.name.replace(/\s+/g, ' ')}\t${cidr(r)}\t${sizeOf(r.prefix) - KEPT}`)].join('\n');
  try { await navigator.clipboard.writeText(text); toast('表をコピーしました'); } catch { toast('コピーできませんでした'); }
};

draw();
const use = async (name) => { try { return (await globalThis.claude?.use?.(name)) ?? null; } catch { return null; } };
use('db').then((db) => { if (db) store.connect(db); });
