import { BOOKS, SHELVES } from './services.js';
import { LEARNED, dayOf, grade, makeQuestion, pickRound } from './quiz.js';
import { createStore } from './store.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const shelfName = (id) => SHELVES.find((s) => s.id === id).name;

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const store = createStore({ storage, onChange: () => { if (!$('shelf').hidden) drawShelf(); } });

let round = null; // { shelf, list, index, right, missed, gained }

function show(view) {
  for (const id of ['shelf', 'quiz', 'result', 'table']) $(id).hidden = id !== view;
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === `#${view}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  scrollTo(0, 0);
}

/* ---- 本棚 ---- */
const learned = (books) => books.filter((b) => store.records[b.id]?.level >= LEARNED).length;
const stateName = (r) => (!r ? 'まだ' : r.level >= LEARNED ? '覚えた' : '覚えている途中');

function drawShelf() {
  const today = dayOf();
  const due = BOOKS.filter((b) => store.records[b.id]?.due <= today).length;
  const fresh = BOOKS.filter((b) => !store.records[b.id]).length;
  $('status').textContent = `覚えた本 ${learned(BOOKS)} / ${BOOKS.length}冊${due ? `、今日の復習 ${due}冊` : ''}`;
  $('start').textContent = due || fresh ? `${Math.min(due + fresh, 10)}問はじめる` : '先の分を復習する';
  $('case').replaceChildren(...SHELVES.map((s) => {
    const books = BOOKS.filter((b) => b.shelf === s.id);
    const go = el('button', { type: 'button', onclick: () => startRound(s.id) }, `${s.name}`, el('span', { textContent: `${learned(books)} / ${books.length}冊` }));
    go.setAttribute('aria-label', `${s.name}の棚から出題。${books.length}冊のうち${learned(books)}冊を覚えた`);
    const row = el('div', { className: 'books' }, ...books.map((b, i) => {
      const r = store.records[b.id];
      const e = el('button', { type: 'button', className: 'book', textContent: b.short, onclick: () => openBook(b) });
      e.dataset.level = r ? r.level : 'none';
      e.style.setProperty('--h', `${116 + ((i * 7 + b.short.length * 5) % 4) * 6}px`);
      e.setAttribute('aria-label', `${b.aws}(${stateName(r)})`);
      return e;
    }));
    const board = el('div', { className: 'board' }, el('h3', {}, go), row);
    board.dataset.shelf = s.id;
    return board;
  }));
}

function pair(b) {
  return el('div', { className: 'pair' },
    el('div', {}, el('small', { textContent: 'AWS' }), el('b', { textContent: b.aws })),
    el('div', {}, el('small', { textContent: 'Azure' }), el('b', { textContent: b.azure })),
    el('p', { textContent: b.does }), el('p', { textContent: b.diff }));
}

function openBook(b) {
  const r = store.records[b.id];
  const days = r ? r.due - dayOf() : 0;
  $('d-title').textContent = !r ? 'まだ出題していない本' : `${stateName(r)}(次の復習は${days <= 0 ? '今日' : `${days}日後`})`;
  $('d-body').replaceChildren(pair(b));
  $('d-shelf').textContent = `「${shelfName(b.shelf)}」の棚から出題`;
  $('d-shelf').onclick = () => { $('detail').close(); startRound(b.shelf); };
  $('detail').showModal();
}

/* ---- クイズ ---- */
function startRound(shelf = null) {
  const books = shelf ? BOOKS.filter((b) => b.shelf === shelf) : BOOKS;
  round = { shelf, list: pickRound(books, store.records, dayOf()), index: 0, right: 0, missed: [], gained: 0 };
  round.total = round.list.length;
  show('quiz');
  ask();
}

function questionText(q) {
  const cloud = q.cloud === 'aws' ? 'AWS' : 'Azure';
  if (q.kind === 'toAzure') return `${q.book.aws} に近い、Azureのサービスは?`;
  if (q.kind === 'toAws') return `${q.book.azure} に近い、AWSのサービスは?`;
  return `「${q.book.does}」のは、${cloud}ではどれ?`;
}

function ask() {
  const retry = round.index >= round.total;
  const q = makeQuestion(round.list[round.index], BOOKS);
  $('count').textContent = retry ? `もう一度 ${round.index - round.total + 1} / ${round.list.length - round.total}` : `${round.index + 1} / ${round.total}`;
  $('progress').max = round.list.length;
  $('progress').value = round.index;
  $('q-text').textContent = questionText(q);
  $('answer').hidden = true;
  $('choices').replaceChildren(...q.choices.map((c) => el('button', { type: 'button', textContent: c, onclick: () => answer(q, c) })));
  scrollTo(0, 0);
  $('q-text').focus({ preventScroll: true });
}

function answer(q, choice) {
  const ok = choice === q.answer;
  const before = store.records[q.book.id];
  const after = grade(before, ok, dayOf());
  const retry = round.index >= round.total;
  if (!retry) {
    if (ok) round.right++; else { round.missed.push(q.book); round.list.push(q.book); }
  }
  if (after.level > (before?.level ?? 0)) round.gained++;
  if (after !== before) store.save(q.book.id, after);
  for (const b of $('choices').children) {
    const right = b.textContent === q.answer;
    const mine = b.textContent === choice;
    b.disabled = true;
    if (right) { b.className = 'right'; b.append(el('small', { textContent: '正解' })); }
    else if (mine) { b.className = 'wrong'; b.append(el('small', { textContent: 'あなたの答え' })); }
  }
  $('verdict').textContent = ok ? '正解です' : `正解は ${q.answer}`;
  $('pair').replaceChildren(pair(q.book));
  $('progress').max = round.list.length;
  $('progress').value = round.index + 1;
  $('next').textContent = round.index + 1 < round.list.length ? '次へ' : '結果を見る';
  $('answer').hidden = false;
  $('next').focus({ preventScroll: true });
  $('next').scrollIntoView({ block: 'nearest' });
}

function finish() {
  show('result');
  $('r-title').textContent = `${round.total}問中 ${round.right}問 正解`;
  $('r-text').textContent = [
    round.gained ? `${round.gained}冊の色が濃くなりました。` : '',
    round.missed.length ? '間違えた本は、早めにもう一度出します。' : '全問正解です。次は少し間をあけて出します。',
  ].join('');
  $('r-list').replaceChildren(...round.missed.map(pair));
  $('r-title').focus({ preventScroll: true });
}

/* ---- 対応表 ---- */
const plain = (s) => s.normalize('NFKC').toLowerCase().replace(/[ぁ-ん]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
const index = new Map(BOOKS.map((b) => [b, plain([b.aws, b.azure, b.short, b.does, b.diff, shelfName(b.shelf)].join(' '))]));

function drawTable() {
  const words = plain($('find').value).split(/\s+/).filter(Boolean);
  const hits = BOOKS.filter((b) => words.every((w) => index.get(b).includes(w)));
  $('none').textContent = hits.length ? '' : '見つかりませんでした。別の言葉で探してみてください。';
  $('rows').replaceChildren(...SHELVES.flatMap((s) => {
    const books = hits.filter((b) => b.shelf === s.id);
    if (!books.length) return [];
    return [el('h2', { textContent: s.name }), el('ul', {}, ...books.map((b) => el('li', {}, el('details', {},
      el('summary', {}, el('b', { textContent: b.aws }), el('b', { textContent: b.azure }), el('span', { textContent: b.does })),
      el('p', { textContent: b.diff })))))];
  }));
}

/* ---- つなぎ込み ---- */
function route() {
  round = null;
  if (location.hash === '#table') { drawTable(); show('table'); } else { drawShelf(); show('shelf'); }
}
const goShelf = () => { if (location.hash === '#table') location.hash = '#shelf'; else route(); };

$('start').onclick = () => startRound();
$('quit').onclick = goShelf;
$('home').onclick = goShelf;
$('again').onclick = () => startRound(round.shelf);
$('next').onclick = () => { round.index++; if (round.index < round.list.length) ask(); else finish(); };
$('d-close').onclick = () => $('detail').close();
$('find').oninput = drawTable;
addEventListener('hashchange', route);
for (const a of document.querySelectorAll('nav a')) a.addEventListener('click', () => { if (a.hash === location.hash) route(); });
addEventListener('keydown', (e) => {
  if ($('quiz').hidden || !$('answer').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^[1-4]$/.test(e.key)) $('choices').children[e.key - 1]?.click();
});
// 日付が変わってから戻ってきたとき、復習の数を数え直す
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('shelf').hidden) drawShelf(); });
route();

// Claudeのページとして開いたときだけ、本人の他の端末と記録を合わせる
Promise.resolve(globalThis.claude?.use?.('db')).then((db) => { if (db) store.connect(db); }, () => {});
