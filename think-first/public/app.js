import { questionOf } from './questions.js';
import { MIN, answerPrompt, comparePrompt, messageOf, readCompare } from './ai.js';
import { createNotes, newId } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const DRAFT = 'think-first.draft';
const valid = (n) => !!n && typeof n.id === 'string' && Number.isFinite(n.at) && typeof n.question === 'string' && typeof n.mine === 'string';
const notes = createNotes({ storage, name: 'think-first', valid, onChange: () => { if (!$('notes').hidden) drawNotes(); } });

let sample = null, waiting = true; // waiting: Claudeを使えるか、まだわからない
let step = 0, state = 'write', note = null, stopper = null; // state: write → asking → answered → done

/* ---- 考える ---- */
const saveDraft = () => { try { storage.setItem(DRAFT, JSON.stringify({ question: $('question').value, mine: $('mine').value })); } catch { /* 使えない端末 */ } };
const length = () => $('mine').value.trim().length;

function draw(message = '') {
  const writing = state === 'write';
  const ready = length() >= MIN && !!$('question').value.trim();
  $('question').readOnly = !writing;
  $('mine').readOnly = !writing;
  $('other').hidden = !writing;
  $('closed').hidden = !writing;
  $('opened').hidden = writing;
  $('compare').hidden = state !== 'done';
  $('stop').hidden = state !== 'asking';
  $('go').hidden = state === 'done' || state === 'asking';
  $('go').disabled = writing && (!ready || waiting);
  $('go').textContent = state === 'answered' ? 'もう一度くらべる' : sample || waiting ? 'AIと見くらべる' : 'きろくに残す';
  $('note').textContent = message || (writing && length() < MIN ? `あと${MIN - length()}文字で、AIの答えを開けます` : '');
}

function reset(question) {
  stopper?.abort();
  state = 'write'; note = null;
  $('question').value = question;
  for (const id of ['mine', 'after']) $(id).value = '';
  $('ai').textContent = '';
  saveDraft(); draw();
}

function points(c) {
  const part = (title, items) => (items.length ? [el('div', {}, el('h3', { textContent: title }), el('ul', {}, ...items.map((t) => el('li', { textContent: t }))))] : []);
  return el('div', { className: 'points' }, ...part('どちらも考えたこと', c.both), ...part('あなただけの視点', c.mine), ...part('見落としていたかもしれない視点', c.ai));
}

async function go() {
  if (state === 'write') {
    note = { id: newId(), at: Date.now(), question: $('question').value.trim(), mine: $('mine').value.trim() };
    if (!sample) { // AIを使えない開き方では、自分の答えだけ残す
      notes.put(note);
      reset(questionOf(new Date(), ++step));
      return draw('きろくに残しました。');
    }
  }
  const mine = stopper = new AbortController();
  const opts = { signal: mine.signal };
  const current = note;
  try {
    if (!current.ai) {
      state = 'asking';
      $('ai').textContent = '考えています…';
      draw('AIは、あなたの答えを見ずに考えています。');
      const { text } = await sample(answerPrompt(current.question), { ...opts, cache: false, onText: ({ text: t }) => { $('ai').textContent = t; } });
      current.ai = text;
      $('ai').textContent = text;
      notes.put({ ...current });
      try { storage.removeItem(DRAFT); } catch { /* 使えない端末 */ }
    }
    state = 'asking';
    draw('2つの答えを見くらべています。');
    const c = readCompare(await sample.json(comparePrompt(current.question, current.mine, current.ai), opts));
    if (!c) throw { code: 'invalid_json' };
    current.compare = c;
    notes.put({ ...current });
    state = 'done';
    $('points').replaceChildren(points(c));
    $('next').textContent = c.next || '見くらべて、考えは変わりましたか?';
    draw();
  } catch (e) {
    if (note !== current) return; // もう次の問いに移っている
    if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(e?.code)) sample = null;
    state = current.ai && sample ? 'answered' : 'write';
    if (e?.code && !e.message) console.warn(e.code);
    draw(messageOf(e?.code));
  } finally { if (stopper === mine) stopper = null; }
}

function saveAfter() {
  if (!note || state !== 'done') return;
  const after = $('after').value.trim();
  if (after === (note.after ?? '')) return;
  note.after = after;
  notes.put({ ...note });
}

/* ---- きろく ---- */
const day = new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });

function drawNotes() {
  const open = new Set([...document.querySelectorAll('#list details[open]')].map((d) => d.dataset.id));
  const list = notes.list;
  $('empty').textContent = list.length ? '' : 'まだきろくがありません。最初の問いに答えてみましょう。';
  $('list').replaceChildren(...list.map((n) => {
    const c = readCompare(n.compare);
    const del = el('button', { type: 'button', className: 'del', textContent: '消す' });
    del.onclick = () => {
      if (del.dataset.sure) { notes.remove(n.id); drawNotes(); return; }
      del.dataset.sure = 1; del.textContent = 'もう一度押すと消えます';
    };
    const d = el('details', { open: open.has(n.id) },
      el('summary', {}, el('time', { textContent: day.format(n.at) }), el('b', { textContent: n.question })),
      el('div', { className: 'two' },
        el('div', {}, el('b', { textContent: 'あなたの答え' }), el('p', { textContent: n.mine })),
        ...(typeof n.ai === 'string' ? [el('div', {}, el('b', { textContent: 'AIの答え' }), el('p', { textContent: n.ai }))] : [])),
      ...(c ? [points(c)] : []),
      ...(typeof n.after === 'string' && n.after ? [el('p', { className: 'later' }, el('b', { textContent: '考え直したこと' }), n.after)] : []),
      del);
    d.dataset.id = n.id;
    return d;
  }));
}

/* ---- つなぎ込み ---- */
function route() {
  const view = location.hash === '#notes' ? 'notes' : 'think';
  saveAfter();
  $('think').hidden = view !== 'think';
  $('notes').hidden = view !== 'notes';
  for (const a of document.querySelectorAll('nav a')) { if (a.hash === `#${view}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  if (view === 'notes') drawNotes();
  scrollTo(0, 0);
}

for (const id of ['question', 'mine']) $(id).oninput = () => { saveDraft(); draw(); };
$('question').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) e.preventDefault(); };
$('other').onclick = () => { $('question').value = questionOf(new Date(), ++step); saveDraft(); draw(); };
$('go').onclick = go;
$('stop').onclick = () => stopper?.abort();
$('after').onchange = saveAfter;
$('again').onclick = () => { saveAfter(); reset(questionOf(new Date(), ++step)); scrollTo(0, 0); $('mine').focus({ preventScroll: true }); };
addEventListener('hashchange', route);

let draft = null;
try { draft = JSON.parse(storage.getItem(DRAFT)); } catch { /* 下書きなし */ }
const kept = typeof draft?.mine === 'string' && draft.mine.trim() && typeof draft.question === 'string';
$('question').value = kept ? draft.question : questionOf();
$('mine').value = kept ? draft.mine : '';

const use = async (name) => { try { return (await globalThis.claude?.use?.(name)) ?? null; } catch { return null; } };
use('sample').then((s) => { sample = s; waiting = false; if (state === 'write') draw(); });
use('db').then((db) => { if (db) notes.connect(db); });
route(); draw();
