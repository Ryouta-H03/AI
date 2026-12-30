import { CASES, LEVELS, caseOf, valid } from './cases.js';
import { createNotes } from './notes.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// 文章の中の `命令` だけ、字の形を変える
const rich = (tag, text, props = {}) => el(tag, props, ...text.split('`').map((t, i) => (i % 2 ? el('code', { textContent: t }) : t)));

let storage = null;
try { storage = localStorage; } catch { /* 使えない端末 */ }
const solved = createNotes({ storage, name: 'log-detective', valid, onChange: () => { drawCount(); if (!now) drawList(); } });
let now = null, picked = -1, found = false, cause = -1, miss = 0, hinted = false;

function drawCount() { $('count').textContent = `${solved.list.length} / ${CASES.length} 件を解決`; }

/* ---- 事件の一覧 ---- */
function drawList() {
  $('list').replaceChildren(...LEVELS.map((name, level) => el('div', { className: 'level' }, el('h2', { textContent: name }),
    el('div', { className: 'files' }, ...CASES.filter((c) => c.level === level).map((c) => {
      const r = solved.get(c.id);
      return el('a', { className: `file${r ? ' closed' : ''}`, href: `#${c.id}` }, el('b', { textContent: c.title }), el('span', { textContent: c.report }), ...(r ? [el('em', { textContent: r.miss ? '解決' : '名推理' })] : []));
    })))));
}

/* ---- 1つの事件 ---- */
function drawLog() {
  $('log').replaceChildren(...now.log.map(([time, text], i) => {
    const b = el('button', { type: 'button', disabled: found }, el('time', { textContent: time }), ' ', el('span', { textContent: text }));
    b.onclick = () => pick(i);
    b.setAttribute('aria-pressed', String(picked === i));
    return el('li', { className: found && now.clue.includes(i) ? 'clue' : picked === i ? 'picked' : '' }, b);
  }));
}
function pick(i) {
  picked = i;
  if (now.clue.includes(i)) found = true; else miss++;
  drawLog(); drawWork();
  const line = $('log').children[i]?.firstChild;
  if (found) $('work').querySelector('h3')?.focus({ preventScroll: true }); else line?.focus({ preventScroll: true });
  $('work').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function choose(i) {
  cause = i;
  if (i === now.answer) { const old = solved.get(now.id); solved.put({ id: now.id, at: Date.now(), miss: Math.min(miss, old?.miss ?? miss) }); drawCount(); } else miss++;
  drawWork();
  if (i === now.answer) $('work').querySelector('.done')?.focus({ preventScroll: true }); else $('work').querySelectorAll('.causes button')[i]?.focus({ preventScroll: true });
}
function drawWork() {
  const kids = [], done = cause === now.answer;
  if (!found) {
    kids.push(el('h3', { textContent: '1. 原因につながる行を押してください' }));
    if (picked >= 0) kids.push(el('p', { className: 'say', textContent: now.near[picked] ?? 'この行は、いつもどおりの記録です。様子が変わった行を探しましょう。' }));
    if (hinted) kids.push(el('p', { className: 'say', textContent: `ヒント: ${now.hint}` }));
    else { const b = el('button', { type: 'button', textContent: 'ヒントを見る' }); b.onclick = () => { hinted = true; drawWork(); }; kids.push(b); }
  } else {
    kids.push(el('h3', { textContent: done ? 'この行が手がかりでした' : '2. 手がかりを見つけました。何が起きたのでしょう?', tabIndex: -1, className: done ? 'done' : '' }));
    kids.push(el('div', { className: 'causes' }, ...now.causes.map((c, i) => {
      const open = cause === i || (done && i === now.answer), right = done && i === now.answer;
      const b = el('button', { type: 'button', disabled: done, className: open ? (right ? 'right' : 'wrong') : '' }, el('b', { textContent: `${open ? (right ? '正解: ' : 'ちがいます: ') : ''}${c}` }), ...(open || done ? [el('span', { textContent: now.why[i] })] : []));
      b.onclick = () => choose(i);
      return b;
    })));
    if (done) {
      const next = CASES.find((c) => !solved.get(c.id)) ?? null;
      kids.push(el('h3', { textContent: 'どう直すか' }), rich('p', now.fix), el('p', { className: 'tip' }, el('b', { textContent: '覚えておくこと' }), now.tip),
        el('p', { className: 'next' }, ...(next ? [el('a', { className: 'primary', href: `#${next.id}`, textContent: `次の事件「${next.title}」` })] : [el('span', { textContent: 'すべての事件を解決しました。' })]), el('a', { href: '#', textContent: '事件の一覧' })));
    }
  }
  $('work').replaceChildren(...kids);
}

function route() {
  now = caseOf(location.hash.slice(1)) ?? null;
  picked = cause = -1; found = hinted = false; miss = 0;
  $('list').hidden = !!now; $('case').hidden = !now;
  if (now) { $('title').textContent = now.title; $('report').textContent = now.report; drawLog(); drawWork(); } else drawList();
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { route(); if (now) $('title').focus({ preventScroll: true }); });
drawCount(); route();
const use = async (name) => { try { return (await globalThis.claude?.use?.(name)) ?? null; } catch { return null; } };
use('db').then((db) => { if (db) solved.connect(db); });
