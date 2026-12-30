// 実際のブラウザで操作する試験。playwright が必要。
//   npm run test:e2e
//   SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

(async () => {
  const { server } = await import('../scripts/serve.mjs');
  const { buildSingle } = await import('../scripts/build-single.mjs');
  const { BOOKS } = await import('../public/services.js');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const open = async (options) => {
    const ctx = await browser.newContext({ locale: 'ja-JP', ...options });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    return page;
  };
  const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');

  // 今の問題の正解を、一覧から探す
  const solve = async (page, right) => {
    const text = await page.textContent('#q-text');
    const choices = await page.locator('#choices button').allTextContents();
    const book = BOOKS.find((b) => text === `${b.aws} に近い、Azureのサービスは?` || text === `${b.azure} に近い、AWSのサービスは?` || text.startsWith(`「${b.does}」`));
    const good = choices.find((c) => c === book.aws || c === book.azure);
    await page.locator('#choices button').nth(choices.findIndex((c) => (c === good) === right)).click();
    return book;
  };

  try {
    const page = await open(phone);
    await page.goto(base);
    await step('本棚に全部の本が並び、横にはみ出さない', async () => {
      assert.equal(await page.locator('.book').count(), BOOKS.length);
      assert.match(await page.textContent('#status'), new RegExp(`覚えた本 0 / ${BOOKS.length}冊`));
      await fits(page);
    });
    let missed;
    await step('10問に答えられ、間違えた1問は最後にもう一度出る', async () => {
      await page.click('#start');
      await fits(page);
      missed = await solve(page, false);
      assert.match(await page.textContent('#verdict'), /^正解は /);
      await fits(page);
      await shot(page, 'phone-quiz');
      for (let i = 1; i < 10; i++) { await page.click('#next'); await solve(page, true); assert.equal(await page.textContent('#verdict'), '正解です'); }
      await page.click('#next');
      assert.equal(await page.textContent('#count'), 'もう一度 1 / 1');
      assert.equal((await solve(page, true)).id, missed.id);
      await page.click('#next');
      assert.equal(await page.textContent('#r-title'), '10問中 9問 正解');
      assert.ok((await page.textContent('#r-list')).includes(missed.aws));
      await fits(page);
    });
    await step('本に色がつき、開き直しても残る', async () => {
      await page.click('#home');
      assert.equal(await page.locator('.book[data-level="1"]').count(), 10);
      await page.reload();
      assert.equal(await page.locator('.book[data-level="1"]').count(), 10);
    });
    await step('棚を選ぶと、その棚の本だけが出る', async () => {
      await page.locator('[data-shelf=database] h3 button').click();
      assert.equal(await page.textContent('#count'), '1 / 2'); // 3冊のうち1冊は、もう今日の分が終わっている
      assert.equal((await solve(page, true)).shelf, 'database');
      await page.click('#quit');
    });
    await step('本を押すと説明が出る', async () => {
      await page.locator('.book').first().click();
      assert.match(await page.textContent('#d-body'), /Azure Virtual Machines/);
      await page.click('#d-close');
    });
    await step('対応表で探せる(ひらがなでも、見つからない言葉でも)', async () => {
      await page.click('nav a[href="#table"]');
      await fits(page);
      await page.fill('#find', 's3 blob');
      assert.equal(await page.locator('#rows summary').first().locator('b').first().textContent(), 'Amazon S3');
      await page.fill('#find', 'こんてな');
      assert.ok(await page.locator('#rows summary').count() >= 3);
      await page.fill('#find', '<img src=x>');
      assert.match(await page.textContent('#none'), /見つかりません/);
      await page.fill('#find', '');
      await shot(page, 'phone-table');
    });
    await step('翌日になると、答えた本が復習に出る', async () => {
      await page.clock.install({ time: Date.now() + 864e5 });
      await page.goto(`${base}#shelf`); await page.reload();
      assert.match(await page.textContent('#status'), /今日の復習 11冊/);
    });
    await step('キーボードだけで1問答えられる', async () => {
      const p = await open({ viewport: { width: 1280, height: 860 } });
      await p.goto(base);
      await p.focus('#start'); await p.keyboard.press('Enter');
      await p.keyboard.press('2');
      assert.equal(await p.locator('#answer').isVisible(), true);
      await p.keyboard.press('Enter');
      assert.equal(await p.textContent('#count'), '2 / 10');
    });
    await step('1つにまとめたHTMLでも動き、にせのデータベースに記録が届く', async () => {
      const p = await open({ ...phone, viewport: { width: 360, height: 700 } });
      await p.addInitScript(() => {
        let data = null; const subs = [];
        const snap = () => ({ exists: !!data, data: () => data, metadata: { fromCache: false } });
        window.saved = () => data;
        window.claude = { use: async () => ({ doc: () => ({ get: async () => snap(), set: async (v) => { data = v; subs.forEach((f) => f(snap())); }, onSnapshot: (f) => { subs.push(f); f(snap()); } }) }) };
      });
      const html = await buildSingle();
      await p.route('**/single.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
      await p.goto(`${base}single.html`);
      await fits(p);
      await p.click('#start');
      const b = await solve(p, true);
      await p.waitForFunction((id) => window.saved()?.records[id]?.level === 1, b.id);
    });
    if (process.env.SHOTS) {
      const T = Math.floor(Date.now() / 864e5) + 9;
      const records = Object.fromEntries(BOOKS.filter((_, i) => i % 5 !== 3).map((b, i) => [b.id, { level: [4, 3, 1, 5, 2, 3][i % 6], due: T, at: 1 }]));
      for (const [name, options] of [['phone', phone], ['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' }]]) {
        const p = await open(options);
        await p.addInitScript((r) => localStorage.setItem('cloud-shelf.records', r), JSON.stringify(records));
        await p.goto(base); await shot(p, name);
      }
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
