// AIへの頼み方。AIの答えは、あなたの答えを見せずに書かせる(影響されないように)。見せるのは、くらべるときだけ。
export const MIN = 20; // これより短いと、まだくらべない

const RULE = '日本語で、わかりやすい言葉で書いてください。見出しや箇条書き、太字などの記号は使わないでください。';

export const answerPrompt = (question) => `次の問いに、あなた自身の考えを答えてください。立場を1つに決めて、理由と具体例を入れ、200字から300字で書いてください。前置きは不要です。経験したふりはしないでください。${RULE}

問い:
${question}`;

export const comparePrompt = (question, mine, ai) => `ある人が、まず自分で考えて答えを書き、そのあとAIの答えと見くらべます。2つの答えを読んで、考えを深める手伝いをしてください。

次の形のJSONだけを返してください。
{"both": ["2つに共通する考え"], "mine": ["本人の答えだけにある視点"], "ai": ["AIの答えだけにある視点"], "next": "もう一歩考えるための、本人への短い問い"}

- both、mine、aiは、それぞれ0から3個。1個は50字以内
- 書いてあることだけを拾う。当てはまるものがなければ空にする
- どちらが優れているかの採点や、お世辞は書かない
- ${RULE}

【問い】
${question}

【本人の答え】
${mine}

【AIの答え】
${ai}`;

/** くらべた結果を、画面で使える形にそろえる。形がちがえばnull */
export function readCompare(v) {
  if (!v || typeof v !== 'object') return null;
  const list = (x) => (Array.isArray(x) ? x.filter((s) => typeof s === 'string' && s.trim()).slice(0, 3).map((s) => s.trim().slice(0, 200)) : []);
  const out = { both: list(v.both), mine: list(v.mine), ai: list(v.ai), next: typeof v.next === 'string' ? v.next.trim().slice(0, 200) : '' };
  return out.both.length || out.mine.length || out.ai.length || out.next ? out : null;
}

const MESSAGES = {
  not_granted: 'Claudeを使う許可がないため、AIの答えは出せません。ページを開き直すと、もう一度選べます。',
  rate_limited: 'Claudeの利用が混み合っているか、上限に達しています。少し待ってから、もう一度押してください。',
  session_expired: 'Claudeにサインインし直してから、もう一度押してください。',
  refused: 'この内容には、AIが答えられませんでした。問いか答えを書きかえてみてください。',
  cancelled: 'AIの答えを止めました。',
};
export const messageOf = (code) => MESSAGES[code] ?? 'AIの答えを受け取れませんでした。もう一度押してください。';
