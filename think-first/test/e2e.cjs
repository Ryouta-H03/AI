// 実際のブラウザで操作する試験。AIと保存先は、にせものを使う。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

function fake({ fail, hold, clean } = {}) {
  const data = new Map(), subs = [];
  const tell = () => subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })) }));
  const db = { doc: (p) => ({ set: async (v) => { data.set(p, structuredClone(v)); tell(); }, delete: async () => { data.delete(p); tell(); } }), collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
  window.saved = () => [...data.values()];
  window.calls = [];
  window.fail = fail;
  const wait = (signal) => new Promise((ok, ng) => { signal?.addEventListener('abort', () => ng({ code: 'cancelled', message: '' })); if (!hold) setTimeout(ok, 30); });
  const sample = async (input, o) => {
    window.calls.push(input);
    if (window.fail === 'answer') throw { code: 'rate_limited', message: '' };
    o.onText({ text: '任せたくないのは', delta: '' });
    await wait(o.signal);
    return { text: '私が人の手に残したいのは、相手の気持ちを受け止める仕事です。たとえば、障害の報告を受けた人が何に困っているかを聞き取る場面。原因の候補を並べることは機械にもできますが、「それは大変でしたね」と言える関係は、日々のやりとりから生まれます。' + (clean ? '' : '<img src=x onerror="window.hacked=1">'), truncated: false };
  };
  sample.json = async (input, o) => {
    window.calls.push(input);
    await wait(o.signal);
    if (window.fail === 'compare') throw { code: 'invalid_json', message: '' };
    return { both: ['人との関係は、機械に渡しにくい'], mine: ['最後の判断の責任は、自分で持ちたい', '自分で手を動かすと、次に生かせる'], ai: ['困っている人の話を聞くことも仕事に入る'], next: '判断を任せてもよいと思えるのは、どんな条件がそろったときですか?' };
  };
  window.claude = { use: async (n) => ({ db, sample })[n] ?? null };
}
const MINE = '本番環境に出すかどうかの最後の判断です。手順はAIに任せられても、何かあったときに責任を持つのは自分だから。あと、自分で手を動かして調べた障害は、次のときに思い出せます。';

(async () => {
  const { server } = await import('../scripts/serve.mjs');
  const { buildSingle } = await import('../scripts/build-single.mjs');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}/`;
  const html = await buildSingle();
  const browser = await chromium.launch();
  const errors = [];
  const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };
  const open = async (options, args) => {
    const ctx = await browser.newContext({ locale: 'ja-JP', ...options });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/ERR_|404/.test(m.text()) && errors.push(m.text()));
    if (args) await page.addInitScript(fake, args);
    await page.route('**/single.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    await page.goto(`${base}${args ? 'single.html' : ''}`);
    return page;
  };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');
  const shot = async (page, name, full) => { if (process.env.SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: !!full }); } };

  try {
    const page = await open(phone, {});
    await step('書き終わるまで、AIの答えは開けない', async () => {
      await fits(page);
      assert.equal(await page.isDisabled('#go'), true);
      await page.fill('#mine', '短い');
      assert.equal(await page.isDisabled('#go'), true);
      assert.match(await page.textContent('#note'), /あと18文字/);
      assert.equal(await page.isVisible('#opened'), false);
      assert.equal(await page.evaluate(() => window.calls.length), 0);
    });
    await step('書きかけは、開き直しても残る', async () => {
      await page.fill('#question', 'AIに任せたくない仕事は何ですか?');
      await page.fill('#mine', MINE);
      await page.reload();
      assert.equal(await page.inputValue('#mine'), MINE);
      assert.equal(await page.inputValue('#question'), 'AIに任せたくない仕事は何ですか?');
    });
    await step('見くらべの結果が出る。AIの答えを頼むとき、自分の答えは渡らない', async () => {
      await page.click('#go');
      await page.waitForSelector('#compare:not([hidden])');
      const calls = await page.evaluate(() => window.calls);
      assert.equal(calls.length, 2);
      assert.ok(!calls[0].includes('本番環境') && calls[1].includes('本番環境'));
      assert.match(await page.textContent('#points'), /あなただけの視点/);
      assert.equal(await page.evaluate(() => window.hacked), undefined);
      assert.equal(await page.locator('#think img').count(), 0);
      await fits(page);
    });
    await step('考え直したことも含めて、きろくに残る', async () => {
      await page.fill('#after', '条件しだいだと気づいた');
      await page.click('nav a[href="#notes"]');
      await page.locator('#list summary').click();
      assert.match(await page.textContent('#list'), /条件しだいだと気づいた/);
      const saved = await page.evaluate(() => window.saved());
      assert.equal(saved.length, 1);
      assert.equal(saved[0].after, '条件しだいだと気づいた');
      await fits(page);
    });
    await step('消すには2回押す', async () => {
      await page.click('.del');
      assert.equal(await page.locator('#list details').count(), 1);
      await page.click('.del');
      assert.equal(await page.locator('#list details').count(), 0);
      assert.equal((await page.evaluate(() => window.saved())).length, 0);
    });
    await step('AIが使えないときも、答えは消えず、もう一度試せる', async () => {
      const p = await open(phone, { fail: 'answer' });
      await p.fill('#mine', MINE);
      await p.click('#go');
      await p.waitForFunction(() => /上限/.test(document.getElementById('note').textContent));
      assert.equal(await p.inputValue('#mine'), MINE);
      await p.evaluate(() => { window.fail = 'compare'; });
      await p.click('#go');
      await p.waitForFunction(() => document.getElementById('go').textContent === 'もう一度くらべる');
      await p.evaluate(() => { window.fail = null; });
      await p.click('#go');
      await p.waitForSelector('#compare:not([hidden])');
      assert.equal((await p.evaluate(() => window.saved())).length, 1);
    });
    await step('途中で止められる', async () => {
      const p = await open(phone, { hold: true });
      await p.fill('#mine', MINE);
      await p.click('#go'); await p.click('#stop');
      await p.waitForFunction(() => /止めました/.test(document.getElementById('note').textContent));
      assert.equal(await p.isVisible('#closed'), true);
    });
    await step('Claudeの外で開いても、自分の答えは残せる(幅360px)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } });
      await p.waitForFunction(() => document.getElementById('go').textContent === 'きろくに残す');
      await p.fill('#mine', MINE); await p.click('#go');
      await p.click('nav a[href="#notes"]');
      await p.waitForSelector('#list details');
      assert.equal(await p.locator('#list details').count(), 1);
      await fits(p);
    });
    if (process.env.SHOTS) for (const [name, scheme] of [['mac', 'light'], ['mac-dark', 'dark']]) {
      const p = await open({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, colorScheme: scheme }, { clean: true });
      await p.fill('#question', 'AIに任せたくない仕事は何ですか? それはなぜですか?'); await p.fill('#mine', MINE);
      if (scheme === 'light') await shot(p, 'mac-before');
      await p.click('#go'); await p.waitForSelector('#compare:not([hidden])'); await shot(p, name);
    }
    if (process.env.SHOTS) {
      const p = await open(phone, { clean: true });
      await p.fill('#question', 'AIに任せたくない仕事は何ですか?'); await p.fill('#mine', MINE);
      await p.click('#go'); await p.waitForSelector('#compare:not([hidden])'); await shot(p, 'phone', true);
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
