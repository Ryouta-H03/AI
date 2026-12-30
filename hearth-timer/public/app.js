import { LENGTHS, MIN, begin, clock, isOver, leftOf, pause, record, resume, span, valid, validRun, week } from './timer.js';
import { createNotes, newId } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const RUN = 'hearth-timer.run', SOUND = 'hearth-timer.sound';
const burns = createNotes({ storage, name: 'hearth-timer', valid, onChange: () => drawWeek() });
let run = null, audio = null, day = '';
const keep = () => { try { if (run) storage.setItem(RUN, JSON.stringify(run)); else storage.removeItem(RUN); } catch { /* 使えない端末 */ } };

$('lengths').append(...LENGTHS.map((n) => el('label', {}, el('input', { type: 'radio', name: 'min', value: n, checked: n === 25 }), `${n}分`)));
const chosen = () => Number(document.querySelector('[name=min]:checked').value);

/* ---- 画面 ---- */
function draw() {
  const now = Date.now(), left = run ? leftOf(run, now) : chosen() * MIN, held = !!run && run.end === undefined;
  $('room').className = `room${run ? (held ? ' held' : ' lit') : ''}`;
  $('fire').style.setProperty('--size', run ? (0.35 + 0.65 * (left / (run.min * MIN))).toFixed(3) : 1);
  $('left').textContent = clock(left);
  $('start').hidden = !!run; $('burning').hidden = !run;
  if (run) { $('doing').textContent = run.what || '集中しています'; $('hold').textContent = held ? '続ける' : 'ひと休み'; }
  document.title = run ? `${clock(left)}${held ? ' ひと休み' : ''}|暖炉タイマー` : '暖炉タイマー';
}
function drawWeek() {
  const days = week(burns.list, Date.now()), total = days.reduce((s, d) => s + d.min, 0);
  $('sum').textContent = total ? `この7日で、${span(total)}集中しました` : '火が燃えつきると、ここに薪が積まれます';
  $('days').replaceChildren(...days.map((d, i) => {
    const pile = el('div', { className: 'pile' }, ...d.burns.slice(0, 12).map((r) => el('i', { className: r.min < 15 ? 'small' : '', title: `${r.what || '集中'} ${r.min}分` })));
    const e = el('div', { className: `day${i === 6 ? ' now' : ''}` }, pile, el('b', { textContent: i === 6 ? '今日' : '日月火水木金土'[d.day.getDay()] }), el('span', { textContent: d.min ? (d.min < 60 ? `${d.min}分` : `${(d.min / 60).toFixed(1)}時間`) : '' }));
    e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${d.day.getMonth() + 1}月${d.day.getDate()}日 ${d.min ? `${d.burns.length}回 ${span(d.min)}` : '記録なし'}`);
    return e;
  }));
}

/* ---- 進み ---- */
function ring() { // やわらかい音を3つ
  if (!audio || !$('sound').checked) return;
  [523, 659, 784].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.35;
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.04); g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1.5);
  });
}
function finish(now) {
  const r = record(run, now), whole = isOver(run, now);
  if (r) burns.put(r);
  run = null; keep(); draw(); drawWeek();
  $('said').textContent = !r ? '1分に満たないので、記録には残しませんでした。' : whole ? `おつかれさまでした。${r.min}分の薪が燃えつきました。5分ほど、目を休めましょう。` : `ここまでの${r.min}分を記録しました。`;
  if (whole) ring();
}
function tick() {
  const now = Date.now(), d = new Date(now).toDateString();
  if (run && run.end !== undefined && isOver(run, now)) finish(now); else if (run) draw();
  if (d !== day) { day = d; drawWeek(); }
}
$('start').onsubmit = (e) => {
  e.preventDefault();
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* 音が使えない端末 */ }
  run = begin(newId(), $('what').value.trim(), chosen(), Date.now());
  $('said').textContent = '';
  keep(); draw(); $('doing').focus({ preventScroll: true });
};
$('hold').onclick = () => { run = run.end === undefined ? resume(run, Date.now()) : pause(run, Date.now()); keep(); draw(); };
$('stop').onclick = () => finish(Date.now());
$('lengths').onchange = draw;
$('sound').onchange = () => { try { storage.setItem(SOUND, $('sound').checked ? '1' : '0'); } catch { /* 使えない端末 */ } };

/* ---- つなぎ込み ---- */
try { $('sound').checked = storage.getItem(SOUND) !== '0'; } catch { /* 使えない端末 */ }
try { const r = JSON.parse(storage.getItem(RUN)); if (validRun(r)) run = r; } catch { /* 動いていない */ }
draw(); tick();
setInterval(tick, 500);
document.addEventListener('visibilitychange', tick);
const use = async (name) => { try { return (await globalThis.claude?.use?.(name)) ?? null; } catch { return null; } };
use('db').then((db) => { if (db) burns.connect(db); });
