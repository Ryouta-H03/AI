// 計画の組み立て。日付はすべて、端末の時刻での「日」で数える。
const two = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dateOf = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (key, n) => { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); };
export const isKey = (k) => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && addDays(k, 0) === k;
export const between = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
const ymd = (k) => { const [y, m, d] = k.split('-').map(Number); return [y, m - 1, d]; };

/** 範囲の文章を読む。「# 見出し 30%」と、1行に1つの項目 */
export function readTopics(text) {
  const out = [], seen = new Set();
  let group = '', percent = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[##]/.test(line)) {
      const m = line.match(/(\d+)(?:\s*[-–〜~]\s*(\d+))?\s*[%%]/);
      percent = m ? (Number(m[1]) + Number(m[2] ?? m[1])) / 2 : 0;
      group = line.replace(/^[##]+\s*/, '').slice(0, 60);
    } else {
      const name = line.replace(/^[・\-*]\s*/, '').slice(0, 60);
      if (!name || seen.has(`${group}\n${name}`)) continue;
      seen.add(`${group}\n${name}`);
      out.push({ group, name, percent });
    }
  }
  // 割合が全部の見出しに書いてあるときだけ、重みに使う
  const weighed = out.every((t) => t.percent > 0);
  const count = (g) => out.filter((t) => t.group === g).length;
  return out.slice(0, 100).map(({ group: g, name, percent: p }) => ({ group: g, name, weight: weighed ? p / count(g) : 1 }));
}
export const writeTopics = (topics) => topics.map((t, i) => `${t.group && t.group !== topics[i - 1]?.group ? `# ${t.group}\n` : ''}${t.name}`).join('\n');

/** 勉強できる日(試験の前日まで)と、最後の見直しの日 */
export function daysOf(from, exam, rest) {
  const days = [];
  for (let k = from; k < exam && days.length < 1000; k = addDays(k, 1)) if (!rest.includes(dateOf(k).getDay())) days.push(k);
  const review = days.length < 3 ? 0 : Math.min(14, Math.max(1, Math.round(days.length * 0.2)));
  return { learn: days.slice(0, days.length - review), review: days.slice(days.length - review) };
}

/** まだの項目に「いつまでに」をつけ直す。勉強できる日がなければnull */
export function arrange(plan, from) {
  const left = plan.topics.filter((t) => !t.done);
  const { learn, review } = daysOf(from, plan.exam, plan.rest);
  if (!learn.length) return left.length ? null : plan;
  const all = left.reduce((s, t) => s + t.weight, 0);
  let sum = 0;
  const topics = plan.topics.map((t) => {
    if (t.done) return t;
    sum += t.weight;
    return { ...t, due: learn[Math.min(learn.length, Math.max(1, Math.ceil((sum / all) * learn.length - 1e-9))) - 1] };
  });
  return { ...plan, topics, review: review[0] ?? '' };
}

/** 1日にやる項目がいちばん多い日の数 */
export const busiest = (plan) => {
  const n = {};
  for (const t of plan.topics) if (!t.done) n[t.due] = (n[t.due] ?? 0) + 1;
  return Math.max(0, ...Object.values(n));
};

/** 今日の様子 */
export function look(plan, today) {
  const left = plan.topics.filter((t) => !t.done), days = between(today, plan.exam);
  const late = left.filter((t) => t.due < today);
  const state = days < 0 ? 'over' : days === 0 ? 'exam' : !left.length ? 'review' : plan.rest.includes(dateOf(today).getDay()) ? 'rest' : 'study';
  const now = left.filter((t) => t.due <= today); // 今日までのもの。なければ、次の1つを少しずつ進める
  return { state, days, late: late.length ? between(late[0].due, today) : 0, now: now.length ? now : left.slice(0, 1), done: plan.topics.length - left.length };
}

export const valid = (p) => !!p && p.id === 'plan' && Number.isFinite(p.at) && typeof p.name === 'string' && isKey(p.exam)
  && Array.isArray(p.rest) && p.rest.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) && (p.review === '' || isKey(p.review))
  && Array.isArray(p.topics) && p.topics.length > 0 && p.topics.every((t) => t && typeof t.name === 'string' && typeof t.group === 'string' && t.weight > 0 && isKey(t.due) && (t.done === '' || isKey(t.done)));
