import { addDays, dateOf, keyOf, lookBack, monthGrid, skyOf } from './days.js';
import { LINES, createDiary, isEmpty, toText } from './diary.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const full = new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' });
const long = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
const NAMES = { good: 'よかったこと', noticed: '気づいたこと', next: '明日やること' };

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const diary = createDiary({ storage, onChange: () => { fill(); drawRest(); } });

let today = keyOf(), day = today, dirty = false, timer = 0;
let month = { y: dateOf(today).getFullYear(), m: dateOf(today).getMonth() };

/* ---- 書くページ ---- */
function fill() {
  if (dirty) return; // 書いている途中の文字は、置きかえない
  const d = diary.get(day);
  for (const k of LINES) if ($(k).value !== (d?.[k] ?? '')) $(k).value = d?.[k] ?? '';
}

const SAVED = { sent: '保存しました', local: 'この端末に保存しました', none: '保存できません。この端末では、閉じると消えます' };
async function save() {
  clearTimeout(timer);
  if (!dirty) return;
  dirty = false;
  const id = day, old = diary.get(id);
  const d = { id, done: old?.done ?? false, at: Date.now() };
  for (const k of LINES) d[k] = $(k).value.trim();
  if (d.next !== old?.next) d.done = false;
  if (!old && isEmpty(d)) return;
  const state = await diary.put(d);
  if (day === id && !dirty) $('saved').textContent = SAVED[state];
  drawRest();
}

function open(id) {
  save();
  day = id > today ? today : id;
  const d = dateOf(day);
  month = { y: d.getFullYear(), m: d.getMonth() };
  dirty = false;
  $('saved').textContent = '';
  fill(); drawRest();
}

/* ---- ふり返りと暦 ---- */
function drawRest() {
  const d = dateOf(day);
  $('date').textContent = (d.getFullYear() === dateOf(today).getFullYear() ? full : long).format(d);
  $('next-day').disabled = day >= today;
  $('today').hidden = day === today;
  const y = diary.get(addDays(day, -1));
  $('yesterday').hidden = !y?.next;
  $('plan').textContent = y?.next ?? '';
  $('done').checked = !!y?.done;

  const backs = lookBack(day).map(([name, id]) => [name, diary.get(id)]).filter(([, x]) => !isEmpty(x));
  $('backs').replaceChildren(...(backs.length ? backs.map(([name, x]) => el('div', {},
    el('h3', {}, el('button', { type: 'button', textContent: `${name}(${long.format(dateOf(x.id))})`, onclick: () => { open(x.id); scrollTo(0, 0); } })),
    ...LINES.filter((k) => x[k]).map((k) => el('p', { textContent: `${NAMES[k]}:${x[k]}` }))))
    : [el('p', { textContent: '書きためると、1週間前、1か月前、1年前の今日の日記がここに出ます。' })]));

  $('month').textContent = `${month.y}年${month.m + 1}月`;
  const now = dateOf(today);
  $('next-month').disabled = month.y * 12 + month.m >= now.getFullYear() * 12 + now.getMonth();
  const cells = monthGrid(month.y, month.m);
  $('grid').replaceChildren(...[...'日月火水木金土'].map((w) => el('span', { textContent: w })), ...cells.map((id) => {
    if (!id) return el('i');
    const wrote = !isEmpty(diary.get(id));
    const b = el('button', { type: 'button', textContent: String(dateOf(id).getDate()), className: wrote ? 'wrote' : '', disabled: id > today, onclick: () => { open(id); scrollTo(0, 0); } });
    b.setAttribute('aria-label', `${full.format(dateOf(id))}${wrote ? '、書いた日' : ''}`);
    if (id === day) b.setAttribute('aria-current', 'date');
    return b;
  }));
  const n = cells.filter((id) => id && !isEmpty(diary.get(id))).length;
  $('count').textContent = n ? `この月は${n}日書きました。` : 'この月の日記は、まだありません。';
  $('copy').hidden = !diary.days.length;
}

/* ---- つなぎ込み ---- */
for (const k of LINES) {
  $(k).oninput = () => { dirty = true; $('saved').textContent = ''; clearTimeout(timer); timer = setTimeout(save, 700); };
  $(k).onblur = save;
}
$('form').onsubmit = (e) => e.preventDefault();
$('form').onkeydown = (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  const i = LINES.indexOf(e.target.id);
  if (LINES[i + 1]) $(LINES[i + 1]).focus(); else e.target.blur();
};
$('done').onchange = async () => { const y = diary.get(addDays(day, -1)); await diary.put({ ...y, done: $('done').checked, at: Date.now() }); drawRest(); };
$('prev').onclick = () => open(addDays(day, -1));
$('next-day').onclick = () => open(addDays(day, 1));
$('today').onclick = () => open(today);
const turn = (n) => { const d = new Date(month.y, month.m + n, 1); month = { y: d.getFullYear(), m: d.getMonth() }; drawRest(); };
$('prev-month').onclick = () => turn(-1);
$('next-month').onclick = () => turn(1);
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(toText(diary.days)); $('copied').textContent = `${diary.days.length}日分をコピーしました`; } catch { $('copied').textContent = 'コピーできませんでした'; }
};
function wake() { // 日付が変わっていたら、今日のページに進める
  $('scene').dataset.sky = skyOf(new Date().getHours());
  const now = keyOf();
  if (now === today) return;
  const wasToday = day === today;
  if (wasToday) save();
  today = now;
  if (wasToday) open(today); else drawRest();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else wake(); });
addEventListener('pagehide', save);
setInterval(wake, 60e3);
$('scene').dataset.sky = skyOf(new Date().getHours());
open(today);
Promise.resolve(globalThis.claude?.use?.('db')).then((db) => { if (db) diary.connect(db); }, () => {});
