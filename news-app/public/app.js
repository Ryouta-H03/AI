import { GROUPS } from './genres.js';
import { classify, matchesCustom, splitWords, normalize } from './classify.js';
import { collect } from './desktop.js';
import { receiveNews, sendNews } from './sync.js';

const PAGE = 40;
const $ = (id) => document.getElementById(id);

// 保存した記事・既読・自作ジャンルは、この端末のブラウザの中だけに置く。
const store = {
  get(key, ok, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(`news.${key}`));
      return ok(v) ? v : fallback;
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`news.${key}`, JSON.stringify(value)); return true; } catch { return false; }
  },
};
const isHttps = (u) => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
const isStrings = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isArticle = (a) => a && ['title', 'link', 'date', 'source'].every((k) => typeof a[k] === 'string') && isHttps(a.link) && Number.isFinite(Date.parse(a.date));
const isCustom = (c) => c && typeof c.id === 'string' && typeof c.name === 'string' && isStrings(c.keywords) && isStrings(c.exclude);

let custom = store.get('custom', Array.isArray, []).filter(isCustom);
let saved = store.get('saved', Array.isArray, []).filter(isArticle);
let read = new Set(store.get('read', isStrings, []));
let articles = [];
let view = { group: 'all', genre: '', topic: '', ...store.get('view', (v) => v && typeof v === 'object', {}) };
let shown = PAGE;
let editing = null;

const allGenres = new Map(GROUPS.flatMap((g) => g.genres.map((x) => [x.id, x])));
const TABS = [{ id: 'all', name: 'すべて' }, { id: 'my', name: 'マイジャンル' }, ...GROUPS, { id: 'other', name: 'その他' }, { id: 'saved', name: '保存' }];

function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  const { pressed, ...rest } = props;
  Object.assign(e, rest);
  if (pressed !== undefined) e.setAttribute('aria-pressed', pressed);
  e.append(...children);
  return e;
}

const prepare = (a) => ({ ...a, tags: new Set(classify(a, GROUPS)) });

/** 選んでいる場所に合う記事。検索と未読の条件はまだかけない。 */
function select({ group, genre, topic }) {
  if (group === 'saved') return saved.map(prepare);
  if (group === 'other') return articles.filter((a) => !a.tags.size);
  if (group === 'my') {
    const cs = genre ? custom.filter((c) => c.id === genre) : custom;
    return articles.filter((a) => cs.some((c) => matchesCustom(a, c)));
  }
  if (topic) return articles.filter((a) => a.tags.has(`${genre}/${topic}`));
  if (genre) return articles.filter((a) => a.tags.has(genre));
  const g = GROUPS.find((x) => x.id === group);
  return g ? articles.filter((a) => g.genres.some((x) => a.tags.has(x.id))) : articles;
}

function fixView() {
  if (!TABS.some((t) => t.id === view.group)) view = { group: 'all', genre: '', topic: '' };
  const genres = view.group === 'my' ? custom : GROUPS.find((g) => g.id === view.group)?.genres ?? [];
  const genre = genres.find((g) => g.id === view.genre);
  if (!genre) view.genre = '';
  if (!genre?.topics?.some((t) => t.id === view.topic)) view.topic = '';
}

function go(next) {
  view = { group: view.group, genre: '', topic: '', ...next };
  store.set('view', view);
  shown = PAGE;
  render();
  // 読み進めた途中でジャンルを変えたら、新しい一覧の先頭を見せる
  const top = document.querySelector('.search').getBoundingClientRect().bottom + scrollY;
  if (scrollY > top) scrollTo(0, top);
}

function renderNav() {
  const button = (name, pressed, onclick, count) =>
    el('button', { type: 'button', pressed, onclick }, name, ...(count === undefined ? [] : [el('span', { className: 'n' }, String(count))]));
  const fill = (id, buttons) => {
    const box = $(id);
    const left = box.scrollLeft;
    const index = [...box.children].indexOf(document.activeElement);
    box.replaceChildren(...buttons);
    box.scrollLeft = left;
    if (index >= 0) box.children[index]?.focus({ preventScroll: true });
    const on = box.querySelector('[aria-pressed=true]');
    if (on && (on.offsetLeft < box.scrollLeft || on.offsetLeft + on.offsetWidth > box.scrollLeft + box.clientWidth)) box.scrollLeft = on.offsetLeft - 16;
  };
  const { group, genre, topic } = view;
  fill('groups', TABS.map((t) => button(t.name, t.id === group, () => go({ group: t.id }))));

  const genres = group === 'my' ? custom : GROUPS.find((g) => g.id === group)?.genres ?? [];
  const chips = genres.map((g) => button(g.name, g.id === genre, () => go({ genre: g.id === genre ? '' : g.id }), select({ group, genre: g.id }).length));
  if (group === 'my') chips.push(button('+ ジャンルを作る', false, () => openDialog()));
  fill('genres', chips);

  fill('topics', (allGenres.get(genre)?.topics ?? []).map((t) =>
    button(t.name, t.id === topic, () => go({ genre, topic: t.id === topic ? '' : t.id }), select({ group, genre, topic: t.id }).length)));
}

function dayName(date) {
  const start = (d) => new Date(d).setHours(0, 0, 0, 0);
  const days = Math.round((start(Date.now()) - start(date)) / 864e5);
  return days <= 0 ? '今日' : days === 1 ? '昨日' : new Date(date).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' });
}

function bookmark() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', 'M7 4h10a1 1 0 0 1 1 1v15l-6-4.5L6 20V5a1 1 0 0 1 1-1z');
  svg.append(path);
  return svg;
}

/** 日付が変わるところに「今日」「昨日」の見出しを挟む。 */
function withDays(items) {
  let last = '';
  return items.flatMap((a) => {
    const day = dayName(a.date);
    if (day === last) return [row(a)];
    last = day;
    return [el('li', { className: 'day' }, el('h3', {}, day)), row(a)];
  });
}

function ago(date) {
  const min = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000));
  if (min < 60) return `${min}分前`;
  if (min < 1440) return `${Math.floor(min / 60)}時間前`;
  return new Date(date).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric' });
}

function row(a) {
  const link = el('a', { href: a.link, target: '_blank', rel: 'noopener noreferrer' }, a.title);
  const isSaved = saved.some((s) => s.link === a.link);
  const li = el('li', { className: read.has(a.link) ? 'read' : '' });
  const markRead = () => {
    read.add(a.link);
    li.className = 'read';
    store.set('read', [...read].slice(-3000));
  };
  link.addEventListener('click', markRead);
  link.addEventListener('auxclick', markRead);
  const save = el('button', { type: 'button', className: 'save', pressed: isSaved }, bookmark());
  save.setAttribute('aria-label', `${isSaved ? '保存を取り消す' : '保存する'}: ${a.title}`);
  save.addEventListener('click', () => {
    const { tags, ...plain } = a;
    saved = isSaved ? saved.filter((s) => s.link !== a.link) : [plain, ...saved];
    if (!store.set('saved', saved)) $('message').textContent = 'このブラウザでは保存できません。';
    if (view.group === 'saved') render(); else li.replaceWith(row(a));
  });
  const names = [...a.tags].filter((t) => !t.includes('/')).map((t) => allGenres.get(t)?.name).slice(0, 3);
  const tags = names.length ? [el('p', { className: 'tags' }, ...names.map((n) => el('span', {}, n)))] : [];
  const sum = a.summary ? [el('p', { className: 'sum' }, a.summary)] : [];
  li.append(...tags, link, save, ...sum, el('p', { className: 'meta' }, `${a.source} ・ ${ago(a.date)}`));
  return li;
}

function renderList() {
  const words = normalize($('search').value).toLowerCase().split(/\s+/).filter(Boolean);
  let items = select(view);
  if (words.length) items = items.filter((a) => { const t = normalize(`${a.title} ${a.summary ?? ''} ${a.source}`).toLowerCase(); return words.every((w) => t.includes(w)); });
  if ($('unread').checked) items = items.filter((a) => !read.has(a.link));

  const c = view.group === 'my' && custom.find((x) => x.id === view.genre);
  const g = c || allGenres.get(view.genre);
  const topic = g?.topics?.find((t) => t.id === view.topic);
  const name = [g?.name ?? TABS.find((t) => t.id === view.group).name, topic?.name].filter(Boolean).join(' › ');
  $('heading').replaceChildren(`${name} `, el('span', {}, `${items.length}件`));
  $('edit').hidden = !c;
  $('list').replaceChildren(...(view.group === 'saved' ? items.slice(0, shown).map(row) : withDays(items.slice(0, shown))));
  $('more').hidden = items.length <= shown;
  $('message').textContent = items.length ? ''
    : view.group === 'my' && !custom.length ? '好きな言葉で、自分だけのジャンルを作れます。上の「+ ジャンルを作る」を押してください。'
    : view.group === 'saved' && !saved.length ? '記事の「保存」を押すと、ここに並びます。'
    : '条件に合う記事はありません。';
}

function render() { fixView(); renderNav(); renderList(); }

function draft() {
  return { name: $('g-name').value.trim(), keywords: splitWords($('g-words').value), exclude: splitWords($('g-exclude').value) };
}
function preview() {
  const d = draft();
  $('preview').textContent = d.keywords.length ? `今の記事では ${articles.filter((a) => matchesCustom(a, d)).length}件が当てはまります。` : '';
}
function openDialog(c = null) {
  editing = c;
  $('dialog-title').textContent = c ? 'ジャンルを編集' : 'ジャンルを作る';
  $('g-name').value = c?.name ?? '';
  $('g-words').value = c?.keywords.join('、') ?? '';
  $('g-exclude').value = c?.exclude.join('、') ?? '';
  $('g-delete').hidden = !c;
  preview();
  $('dialog').showModal();
}
function saveCustom(list, genre) {
  custom = list;
  const ok = store.set('custom', custom);
  $('dialog').close();
  go({ group: 'my', genre });
  if (!ok) $('message').textContent = 'このブラウザには残せないため、閉じるとジャンルは消えます。';
}

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const d = draft();
  if (!d.name || !d.keywords.length) { $('preview').textContent = 'ジャンル名と、含む言葉を入れてください。'; return; }
  const c = { id: editing?.id ?? `my-${Date.now().toString(36)}`, ...d };
  saveCustom(editing ? custom.map((x) => (x.id === c.id ? c : x)) : [...custom, c], c.id);
});
$('g-delete').addEventListener('click', () => saveCustom(custom.filter((x) => x.id !== editing.id), ''));
$('g-cancel').addEventListener('click', () => $('dialog').close());
for (const id of ['g-words', 'g-exclude']) $(id).addEventListener('input', preview);
$('edit').addEventListener('click', () => openDialog(custom.find((c) => c.id === view.genre)));
$('search').addEventListener('input', () => { shown = PAGE; renderList(); });
$('unread').addEventListener('change', () => { shown = PAGE; renderList(); });
$('more').addEventListener('click', () => { shown += PAGE; renderList(); });

async function load() {
  const embedded = $('news-data');
  if (embedded) return JSON.parse(embedded.textContent);
  const res = await fetch('data/news.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const isNews = (d) => d && Array.isArray(d.articles) && Number.isFinite(Date.parse(d.updated));
let updated = 0;

function show(data) {
  articles = data.articles.filter(isArticle).map(prepare);
  updated = Date.parse(data.updated);
  $('updated').textContent = `${new Date(updated).toLocaleString('ja-JP', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })} 更新`;
  $('failed').textContent = isStrings(data.failed) && data.failed.length ? `今回取得できなかった配信元: ${data.failed.join('、')}` : '';
  render();
}

// ---- デスクトップアプリでの自動更新 ----
const EVERY = 30 * 60000;
let desktop = null;
let busy = false;
let tried = 0;
let waiting = null;
let sent = false;
let dbReady = Promise.resolve(null);

function bar(text, label, onclick) {
  $('auto').hidden = false;
  $('auto-text').textContent = text;
  $('auto-button').hidden = !label;
  $('auto-button').textContent = label ?? '';
  $('auto-button').onclick = onclick ?? null;
}

function showWaiting() {
  $('fresh').hidden = true;
  if (waiting) show(waiting);
  waiting = null;
  scrollTo(0, 0);
}

/** 届いたニュースを出す。読んでいる途中や入力中は一覧を動かさず、新着ボタンだけ出す。 */
function receive(data) {
  if (Date.parse(data.updated) <= updated) return 0;
  store.set('cache', data);
  const known = new Set(articles.map((a) => a.link));
  const fresh = data.articles.filter((a) => isArticle(a) && !known.has(a.link)).length;
  const reading = scrollY > 200 || $('dialog').open;
  waiting = reading ? data : null;
  $('fresh').hidden = !reading || !fresh;
  $('fresh').textContent = `新しい記事 ${fresh}件を表示`;
  if (!reading) show(data);
  return fresh;
}

async function refresh() {
  if (busy) return;
  busy = true;
  tried = Date.now();
  bar('ニュースを更新しています…');
  try {
    const data = await collect(desktop, waiting?.articles ?? articles.map(({ tags, ...a }) => a));
    const fresh = receive(data);
    let note = '30分ごとに自動更新しています';
    const db = await dbReady;
    if (db && (fresh || !sent)) {
      await sendNews(db, data).then(() => { sent = true; }, (e) => {
        console.warn(e.message);
        note += '(iPhoneなどへの反映は、次の更新でもう一度試します)';
        sent = false;
      });
    }
    bar(note, '今すぐ更新', refresh);
  } catch (e) {
    console.warn(e.message);
    bar('更新できませんでした。インターネット接続を確かめてください。30分後にもう一度試します。', '今すぐ更新', refresh);
  } finally { busy = false; }
}

async function startAuto(attempt = 0) {
  const state = await desktop.permissions.state('full-access');
  if (state === 'granted') {
    const due = () => { if (Date.now() - Math.max(updated, tried) >= EVERY) refresh(); };
    bar('30分ごとに自動更新しています', '今すぐ更新', refresh);
    if (Date.now() - updated > 5 * 60000) refresh();
    setInterval(due, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) due(); });
  } else if (state === 'prompt') {
    bar('このパソコンでニュースを取りに行けるようにすると、30分ごとに自動で更新します。', '自動更新を始める', async () => {
      $('auto-button').hidden = true;
      await desktop.permissions.request(['full-access']).catch(() => {});
      startAuto();
    });
  } else if (state === 'denied') {
    bar('自動更新が許可されていません。', '許可の設定を開く', () => desktop.permissions.manage().then(() => startAuto(), () => {}));
  } else if (attempt < 10) {
    setTimeout(startAuto, 3000, attempt + 1);
  } else bar('このアプリでは自動更新を使えません。', 'もう一度試す', () => startAuto());
}

function drawIcon() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e2c398';
  g.beginPath(); g.roundRect(12, 12, 232, 232, 52); g.fill();
  g.fillStyle = '#3b5530';
  for (const [x, y, w, h] of [[56, 62, 144, 26], [56, 106, 66, 36], [134, 106, 66, 14], [134, 128, 66, 14], [56, 160, 40, 34], [108, 160, 40, 34], [160, 160, 40, 34]]) { g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill(); }
  return c.toDataURL('image/png');
}

async function offerInstall(install) {
  const state = await install.state();
  if (state === 'available') bar('デスクトップアプリにすると、ニュースを自動で更新できます。', 'アプリをインストール', () => install.request().then(() => offerInstall(install), () => {}));
  else if (state === 'installed') bar('デスクトップアプリでは、ニュースが自動で更新されます。', install.open && 'アプリを開く', () => install.open().catch(() => {}));
  else $('auto').hidden = true;
}

async function setupDesktop() {
  if (!window.claude?.use) return;
  dbReady = window.claude.use('db').catch(() => null);
  const api = await window.claude.use('desktop');
  if (!api?.fs) {
    dbReady.then((db) => { if (db) receiveNews(db, (d) => { if (isNews(d)) receive(d); }); });
    if (api?.install) await offerInstall(api.install);
    return;
  }
  desktop = api;
  desktop.app.dock.setIcon(drawIcon()).catch(() => {});
  desktop.window.setOptions({ width: 1180, height: 820, minWidth: 380, minHeight: 480 }).catch(() => {});
  await startAuto();
}

$('fresh').addEventListener('click', showWaiting);
$('message').textContent = '読み込んでいます…';
try {
  const data = await load();
  const cache = store.get('cache', isNews, null);
  show(cache && Date.parse(cache.updated) > Date.parse(data.updated) ? cache : data);
} catch {
  render();
  $('message').textContent = 'ニュースを読み込めませんでした。時間をおいて開き直してください。';
}
setupDesktop().catch((e) => console.warn(e.message));
