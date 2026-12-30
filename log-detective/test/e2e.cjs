// 実際のブラウザで操作する試験。保存先は、にせものを使う。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

function fake() {
  const data = new Map(), subs = [];
  const tell = () => subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })) }));
  const db = { doc: (p) => ({ set: async (v) => { data.set(p, structuredClone(v)); tell(); }, delete: async () => { data.delete(p); tell(); } }), collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
  window.saved = () => Object.fromEntries(data);
  window.claude = { use: async (n) => ({ db })[n] ?? null };
}

(async () => {
  const { server } = await import('../scripts/serve.mjs');
  const { buildSingle } = await import('../scripts/build-single.mjs');
  const { CASES } = await import('../public/cases.js');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}/`;
  const html = await buildSingle();
  const browser = await chromium.launch();
  const errors = [];
  const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };
  const open = async (options, inClaude = true) => {
    const ctx = await browser.newContext({ locale: 'ja-JP', ...options });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/ERR_|404/.test(m.text()) && errors.push(m.text()));
    if (inClaude) await page.addInitScript(fake);
    await page.route('**/single.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    await page.goto(`${base}${inClaude ? 'single.html' : ''}`);
    return page;
  };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');
  const line = (page, i) => page.locator('#log button').nth(i);
  const cause = (page, i) => page.locator('.causes button').nth(i);
  const enter = async (page, c) => { await page.locator('.file', { hasText: c.title }).click(); await page.waitForFunction((t) => document.getElementById('title').textContent === t && !document.getElementById('case').hidden, c.title); };

  try {
    const page = await open(phone);
    const [first] = CASES;
    await step('手がかりを見つけるまで、原因は選べない', async () => {
      await fits(page);
      await enter(page, first);
      assert.equal(await page.locator('.causes').count(), 0);
      await line(page, 0).click();
      assert.match(await page.textContent('#work'), /いつもどおりの記録/);
      await line(page, 3).click();
      assert.match(await page.textContent('#work'), /直前に、理由/);
      await page.click('text=ヒントを見る');
      assert.match(await page.textContent('#work'), /ヒント: /);
      await line(page, first.clue[0]).click();
      assert.equal(await page.locator('#log .clue').count(), 1);
      await fits(page);
    });
    await step('ちがう原因には理由が出て、もう一度選べる。正解すると直し方が出る', async () => {
      await cause(page, 0).click();
      assert.match(await cause(page, 0).textContent(), /ちがいます.*413/);
      assert.ok(!(await page.textContent('#work')).includes('どう直すか'));
      await cause(page, first.answer).click();
      assert.match(await page.textContent('#work'), /どう直すか.*覚えておくこと/);
      assert.equal(await page.textContent('#count'), `1 / ${CASES.length} 件を解決`);
      assert.equal((await page.evaluate(() => window.saved()))['cases/disk'].miss, 3);
    });
    await step('一度で当てると「名推理」。あとで間違えても、よいほうが残る', async () => {
      const go = async (wrong) => {
        await page.goto(`${base}single.html#`); await page.evaluate(() => { location.hash = ''; }); await page.waitForSelector('#list:not([hidden])');
        await enter(page, first);
        if (wrong) await line(page, 0).click();
        await line(page, first.clue[0]).click(); await cause(page, first.answer).click();
      };
      await go(false);
      await page.click('.next a:last-child');
      await page.waitForSelector('#list:not([hidden])');
      assert.equal(await page.textContent('.file em'), '名推理');
      await enter(page, first);
      await line(page, 0).click(); await line(page, first.clue[0]).click(); await cause(page, first.answer).click();
      assert.equal((await page.evaluate(() => window.saved()))['cases/disk'].miss, 0);
    });
    await step('全部の事件を、幅360pxで最後まで解ける(Claudeの外)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } }, false);
      await enter(p, CASES[0]);
      for (const [n, c] of CASES.entries()) {
        await p.waitForFunction((t) => document.getElementById('title').textContent === t, c.title);
        await line(p, c.clue.at(-1)).click(); await cause(p, c.answer).click(); await fits(p);
        const next = p.locator('.next .primary');
        if (n < CASES.length - 1) await next.click(); else assert.equal(await next.count(), 0);
      }
      await p.goto(base);
      assert.equal(await p.locator('.file.closed').count(), CASES.length);
    });
    if (process.env.SHOTS) for (const [name, options] of [['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }], ['iphone', phone]]) {
      const p = await open(options), c = CASES[2];
      await enter(p, CASES[0]); await line(p, 2).click(); await cause(p, 1).click(); await p.click('.next a:last-child'); await p.waitForSelector('#list:not([hidden])');
      await p.screenshot({ path: `${process.env.SHOTS}/${name}-list.png` });
      await enter(p, c); await line(p, 2).click(); await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.waitForTimeout(700);
      await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
      await cause(p, 0).click(); await p.waitForTimeout(300);
      await p.screenshot({ path: `${process.env.SHOTS}/${name}-full.png`, fullPage: true });
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
