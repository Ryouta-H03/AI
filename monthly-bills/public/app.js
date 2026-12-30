import { active, between, inMonth, keyOf, lastDay, nextOf, readYen, totals, valid } from './bills.js';
import { createNotes, newId } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const yen = (n) => `${n.toLocaleString('ja-JP')}円`;
const today = () => keyOf(new Date());

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const bills = createNotes({ storage, name: 'monthly-bills', valid, onChange: () => draw() });
let [year, month] = today().split('-').map(Number), shown = '';

/* ---- 画面 ---- */
function drawSum(list) {
  const t = totals(list), kids = [];
  if (active(list).length) kids.push(el('p', { className: 'big' }, '1か月あたり', el('b', { textContent: t.month.toLocaleString('ja-JP') }), '円'), el('p', { textContent: `1年で${yen(t.year)}です。` }));
  if (t.doubt) kids.push(el('p', { className: 'cut', textContent: `考え中のものをやめると、1年で${yen(t.doubt)}浮きます。` }));
  if (t.ended) kids.push(el('p', { textContent: `やめたもので、1年に${yen(t.ended)}減りました。` }));
  $('sum').replaceChildren(...kids);
  $('sum').hidden = !kids.length;
}
function drawCal(list) {
  const pays = inMonth(list, year, month), now = today(), days = lastDay(year, month);
  $('ym').textContent = `${year}年${month}月`;
  const cells = ['日', '月', '火', '水', '木', '金', '土'].map((w) => el('div', { className: 'w', textContent: w }));
  for (let d = 1; d <= days; d++) {
    const here = pays.filter((p) => p.day === d), key = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const doubt = here.length && here.every((p) => p.bill.state === 'doubt');
    const c = el('div', { className: `d${here.length ? ' pay' : ''}${doubt ? ' doubt' : ''}${key === now ? ' now' : ''}` }, el('span', { className: 'n', textContent: d }), ...here.slice(0, 2).map((p) => el('span', { className: 'tag', textContent: p.bill.name, title: `${p.bill.name} ${yen(p.bill.yen)}` })), ...(here.length > 2 ? [el('span', { className: 'tag', textContent: `ほか${here.length - 2}つ` })] : []));
    if (here.length) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${d}日 ${here.map((p) => `${p.bill.name} ${yen(p.bill.yen)}`).join('、')}`); }
    if (d === 1) c.style.gridColumnStart = new Date(year, month - 1, 1).getDay() + 1;
    cells.push(c);
  }
  $('cal').replaceChildren(...cells);
  $('month-sum').replaceChildren(...(pays.length ? [`${month}月に払うのは`, el('b', { textContent: yen(pays.reduce((s, p) => s + p.bill.yen, 0)) })] : [`${month}月の支払いはありません`]));
}
function drawList(list) {
  const now = today();
  const row = (b, text) => {
    const k = el('button', { type: 'button' }, el('span', {}, el('strong', { textContent: b.name }), el('small', {}, text, ...(b.state === 'doubt' ? [' ', el('em', { textContent: 'やめるか考え中' })] : []))), el('span', { className: 'yen', textContent: `${b.yen.toLocaleString('ja-JP')}円${b.cycle === 'year' ? '/年' : ''}` }));
    k.dataset.id = b.id; k.onclick = () => openCard(b);
    return el('li', { className: b.state }, k);
  };
  const on = active(list).map((b) => ({ b, next: nextOf(b, now) })).sort((x, y) => (x.next < y.next ? -1 : x.next > y.next ? 1 : x.b.at - y.b.at));
  const off = list.filter((b) => b.state === 'ended').sort((x, y) => (x.ended < y.ended ? 1 : -1));
  const when = (key) => { const n = between(now, key), [y, m, d] = key.split('-').map(Number); return `${y === Number(now.slice(0, 4)) ? '' : `${y}年`}${m}月${d}日(${n === 0 ? '今日' : n === 1 ? '明日' : `あと${n}日`})`; };
  const focus = document.activeElement?.dataset?.id;
  $('list').replaceChildren(el('h2', { textContent: 'これから払うもの' }),
    on.length ? el('ul', {}, ...on.map((x) => row(x.b, when(x.next)))) : el('p', { className: 'none', textContent: 'まだありません。「支払いを足す」から、家賃やスマホ代を入れてみましょう。' }),
    ...(off.length ? [el('h2', { textContent: 'やめたもの' }), el('ul', {}, ...off.map((b) => row(b, `${b.ended.split('-').map(Number).slice(0, 2).join('年')}月にやめた`)))] : []));
  if (focus) $('list').querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
}
function draw() { const list = bills.list; drawSum(list); drawCal(list); drawList(list); }
const turn = (n) => { month += n; if (month < 1) { month = 12; year--; } else if (month > 12) { month = 1; year++; } drawCal(bills.list); };
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);

/* ---- 知らせと、元に戻す ---- */
let undo = null, timer = 0;
function toast(text, back) {
  undo = back; $('said').textContent = text; $('toast').hidden = false;
  clearTimeout(timer); timer = setTimeout(() => { $('toast').hidden = true; }, 9000);
}
$('undo').onclick = () => { $('toast').hidden = true; undo?.(); draw(); };

/* ---- 足す、直す ---- */
$('month').append(...Array.from({ length: 12 }, (_, i) => el('option', { value: i + 1, textContent: `${i + 1}月` })));
$('day').append(...Array.from({ length: 31 }, (_, i) => el('option', { value: i + 1, textContent: i === 30 ? '31日(月末)' : `${i + 1}日` })));
const cycles = () => [...document.querySelectorAll('[name=cycle]')];
const showMonth = () => { $('month-box').hidden = cycles().find((r) => r.checked)?.value !== 'year'; };
for (const r of cycles()) r.onchange = showMonth;
function openCard(b) {
  shown = b?.id ?? '';
  $('card-title').textContent = b ? b.name : '支払いを足す';
  $('name').value = b?.name ?? ''; $('yen').value = b?.yen ?? '';
  for (const r of cycles()) r.checked = r.value === (b?.cycle ?? 'month');
  $('month').value = b?.month ?? new Date().getMonth() + 1; $('day').value = b?.day ?? new Date().getDate();
  $('doubt').checked = b?.state === 'doubt';
  $('doubt').parentElement.hidden = b?.state === 'ended';
  $('end').hidden = $('erase').hidden = !b;
  $('end').textContent = b?.state === 'ended' ? 'また払い始めた' : 'やめた';
  $('wrong').textContent = '';
  showMonth();
  $('card').showModal();
}
$('new').onclick = () => openCard(null);
$('close').onclick = () => $('card').close();
$('card').onclick = (e) => { if (e.target === $('card') && !shown) return; if (e.target === $('card')) $('card').close(); }; // 足している途中は、外を押しても閉じない
$('form').onsubmit = (e) => {
  e.preventDefault();
  const old = shown ? bills.get(shown) : null, name = $('name').value.trim(), amount = readYen($('yen').value);
  if (!name) { $('wrong').textContent = '名前を入れてください。'; $('name').focus(); return; }
  if (!amount) { $('wrong').textContent = '金額は、1円からの数字で入れてください。'; $('yen').focus(); return; }
  const next = { ...old, id: old?.id ?? newId(), at: old?.at ?? Date.now(), name, yen: amount, cycle: cycles().find((r) => r.checked).value, month: Number($('month').value), day: Number($('day').value), state: old?.state === 'ended' ? 'ended' : $('doubt').checked ? 'doubt' : 'keep' };
  bills.put(next);
  $('card').close(); draw();
  toast(old ? `${name}を直しました` : `${name}を足しました`, () => { if (old) bills.put(old); else bills.remove(next.id); });
};
$('end').onclick = () => {
  const b = bills.get(shown);
  $('card').close();
  if (!b) return;
  const { ended, ...rest } = b;
  bills.put(ended ? { ...rest, state: 'keep' } : { ...rest, state: 'ended', ended: today() });
  draw();
  toast(ended ? `${b.name}を戻しました` : `${b.name}をやめたものに移しました`, () => bills.put(b));
};
$('erase').onclick = () => { const b = bills.get(shown); $('card').close(); if (!b) return; bills.remove(b.id); draw(); toast(`${b.name}を消しました`, () => bills.put(b)); };

/* ---- つなぎ込み ---- */
let day = today();
const check = () => { if (day !== today()) { day = today(); draw(); } };
document.addEventListener('visibilitychange', check);
setInterval(check, 60_000);
draw();
const use = async (name) => { try { return (await globalThis.claude?.use?.(name)) ?? null; } catch { return null; } };
use('db').then((db) => { if (db) bills.connect(db); });
