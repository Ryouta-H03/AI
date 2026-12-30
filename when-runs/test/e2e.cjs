// 実際のブラウザで操作する試験。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');
const fake = () => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.copied = t; } } });

(async () => {
  const { server } = await import('../scripts/serve.mjs');
  const { buildSingle } = await import('../scripts/build-single.mjs');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}/`;
  const html = await buildSingle();
  const browser = await chromium.launch();
  const errors = [];
  const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };
  const open = async (options, path = 'single.html') => {
    const ctx = await browser.newContext({ locale: 'ja-JP', timezoneId: 'America/New_York', ...options }); // 端末の時間帯が日本でなくても、日本時間で出る
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/ERR_|404/.test(m.text()) && errors.push(m.text()));
    await page.clock.setFixedTime(new Date('2026-12-30T10:00:00+09:00'));
    await page.addInitScript(fake);
    await page.route('**/single.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    await page.goto(`${base}${path}`);
    return page;
  };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');
  const codes = (page) => page.locator('#out code').allTextContents();
  const tab = (page, name) => page.locator('#types button', { hasText: name }).click();

  try {
    const page = await open(phone);
    await step('曜日の予定。UTCでは曜日が1つ前になる', async () => {
      assert.deepEqual(await codes(page), ['cron(0 8 ? * MON *)', 'cron(0 23 ? * SUN *)', '0 0 23 * * 0', '0 23 * * 0', '0 8 * * 1']);
      assert.equal(await page.textContent('#jst-at'), '月曜 8:00');
      assert.equal(await page.textContent('#utc-at'), '日曜 23:00');
      assert.match(await page.textContent('#next li'), /2027年1月4日\(月\) 8:00/);
      for (const d of ['火', '水', '木', '金']) await page.click(`[aria-label="${d}曜日"]`);
      assert.equal((await codes(page))[0], 'cron(0 8 ? * MON-FRI *)');
      await fits(page);
    });
    await step('曜日は、最後の1つを外せない', async () => {
      for (const d of ['月', '火', '水', '木', '金']) await page.click(`[aria-label="${d}曜日"]`);
      assert.equal(await page.locator('.days [aria-pressed=true]').count(), 1);
    });
    await step('毎月1日の朝は、書けない所に理由が出る', async () => {
      await tab(page, '毎月');
      assert.equal((await codes(page)).length, 3);
      assert.equal(await page.locator('.why').count(), 2);
      await page.selectOption('[data-key=h]', '9');
      assert.equal((await codes(page)).length, 5);
      await fits(page);
    });
    await step('時間ごと、分ごと、毎日', async () => {
      await tab(page, '時間ごと');
      assert.equal((await codes(page))[3], '0 3,9,15,21 * * *');
      await tab(page, '分ごと');
      assert.equal((await codes(page))[2], '0 */15 * * * *');
      await tab(page, '毎日');
      assert.equal((await codes(page))[4], '0 9 * * *');
    });
    await step('コピーできる', async () => {
      await page.locator('.code button').first().click();
      assert.equal(await page.evaluate(() => window.copied), 'cron(0 9 * * ? *)');
      assert.equal(await page.textContent('#toast'), 'コピーしました');
    });
    await step('幅360pxでも、全部の選び方ではみ出さない(まとめる前のファイル)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } }, '');
      for (const t of ['毎日', '曜日で', '毎月', '時間ごと', '分ごと']) { await tab(p, t); await fits(p); }
    });
    if (process.env.SHOTS) for (const [name, options] of [['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }], ['iphone', phone]]) {
      const p = await open(options);
      await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
      if (name === 'iphone') await p.screenshot({ path: `${process.env.SHOTS}/long.png`, fullPage: true });
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
