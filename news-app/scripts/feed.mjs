import { XMLParser } from 'fast-xml-parser';
import { ACCEPT, MAX_BYTES, USER_AGENT, assertAllowed, parseWith } from '../public/feed.js';

export { merge, safeLink, toText } from '../public/feed.js';

const toObject = (xml) => new XMLParser({
  ignoreAttributes: false, attributeNamePrefix: '@', processEntities: false,
  parseTagValue: false, parseAttributeValue: false,
}).parse(xml);

export const parseFeed = (xml, source, now) => parseWith(toObject, xml, source, now);

/** 許可した相手だけに https で接続し、時間と大きさに上限を設けて読む。 */
export async function download(url, allowedHosts, fetchFn = fetch) {
  const signal = AbortSignal.timeout(20000);
  let target = new URL(url);
  for (let hop = 0; hop < 4; hop++) {
    assertAllowed(target, allowedHosts);
    const res = await fetchFn(target, { redirect: 'manual', signal, headers: { 'user-agent': USER_AGENT, accept: ACCEPT } });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      await res.body?.cancel();
      target = new URL(res.headers.get('location'), target);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const chunks = [];
    let size = 0;
    for await (const c of res.body) {
      if ((size += c.length) > MAX_BYTES) throw new Error('配信データが大きすぎます');
      chunks.push(c);
    }
    return Buffer.concat(chunks).toString('utf8');
  }
  throw new Error('転送が多すぎます');
}
