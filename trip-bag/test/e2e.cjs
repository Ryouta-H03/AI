// 実際のブラウザで操作する試験。保存先は、にせものを使う。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

function fake() {
  const data = new Map(), subs = [];
  const tell = () => subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })) }));
  const db = { doc: (p) => ({ set: async (v) => { data.set(p, structuredClone(v)); tell(); }, delete: async () => { data.delete(p); tell(); } }), collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
  window.saved = () => [...data.values()];
  window.claude = { use: async (n) => ({ db })[n] ?? null };
}
(async () => {
  const { server } = await import('../scripts/serve.mjs');
  const { buildSingle } = await import('../scripts/build-single.mjs');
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
  const box = (page, name) => page.locator('#list label', { hasText: name }).locator('input');
  const bag = (page) => page.locator('#case span').allTextContents();

  try {
    const page = await open(phone);
    await step('泊数と種類で、一覧が変わる', async () => {
      await fits(page);
      assert.match(await page.textContent('#list'), /下着 3つ/);
      await page.click('#more'); assert.match(await page.textContent('#list'), /下着 4つ/);
      assert.equal(await box(page, 'パスポート').count(), 0);
      await page.click('[data-kind=abroad]'); assert.equal(await box(page, 'パスポート').count(), 1);
    });
    await step('印をつけると、かばんに入る', async () => {
      await box(page, 'パスポート').check(); await box(page, '下着').check();
      assert.deepEqual(await bag(page), ['下着 4つ', 'パスポート']);
      await box(page, '下着').uncheck();
      assert.deepEqual(await bag(page), ['パスポート']);
      assert.deepEqual((await page.evaluate(() => window.saved()))[0].packed, ['pass']);
    });
    await step('足したものは次の旅にも出る。外したものは戻せる。HTMLは文字として出る', async () => {
      await page.fill('#name', '<img src=x>カメラ'); await page.press('#name', 'Enter');
      await page.click('[aria-label="折りたたみのかさを一覧から外す"]');
      assert.equal(await box(page, 'かさ').count(), 0);
      await page.click('#undo'); assert.equal(await box(page, 'かさ').count(), 1);
      await page.click('[aria-label="折りたたみのかさを一覧から外す"]');
      await page.click('#fresh');
      assert.deepEqual(await bag(page), []);
      assert.equal(await box(page, 'カメラ').count(), 1);
      assert.equal(await box(page, 'かさ').count(), 0);
      await page.click('#reset'); assert.equal(await box(page, 'かさ').count(), 1);
      assert.equal(await page.locator('main img').count(), 0);
    });
    await step('全部入れて、帰りの確認をする(幅360px、Claudeの外)。開き直しても残る', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } }, false);
      for (const k of ['work', 'cold', 'swim', 'abroad']) await p.click(`[data-kind=${k}]`);
      const n = await p.locator('#list input').count();
      for (let i = 0; i < n; i++) await p.locator('#list input').nth(i).check();
      assert.match(await p.textContent('#say'), /全部入りました/);
      await fits(p);
      await p.click('#turn'); assert.match(await p.textContent('#say'), new RegExp(`帰りの確認: あと${n}つ`));
      await box(p, '財布').check();
      await p.reload();
      assert.deepEqual(await bag(p), ['財布']);
      await p.click('#turn'); await p.click('#undo');
      assert.deepEqual(await bag(p), ['財布']);
    });
    if (process.env.SHOTS) await Promise.all([['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }], ['iphone', phone]].map(async ([name, options]) => {
      const p = await open(options);
      await p.click('[data-kind=work]');
      for (const n of ['下着', 'くつ下', '上に着る服', '仕事の服', '歯ブラシ', 'スマホの充電器', 'パソコン', '財布', 'いつもの薬', 'ハンカチ']) await box(p, n).check();
      await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.waitForTimeout(500);
      await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    }));
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
