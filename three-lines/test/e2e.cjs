// 実際のブラウザで操作する試験。日付は2026年12月30日に固定する。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

const SEED = [
  ['2026-12-29', 'ニュースアプリが形になった', '小さく作ると直しやすい', 'クラウドの本棚を試す'], ['2026-12-23', '早起きして散歩した', '朝は考えごとがはかどる', '読みかけの本を開く'],
  ['2026-11-30', '試験の勉強を10分続けた', '夜より朝の方が覚えられる', '間違えた所だけ見直す'], ['2025-12-30', '大掃除が半日で終わった', '物を減らすと迷わない', '年賀状を出す'],
  ...[1, 3, 4, 7, 8, 9, 12, 15, 16, 18, 21, 24, 26].map((d) => [`2026-12-${String(d).padStart(2, '0')}`, 'よい日だった', '', '']),
].map(([id, good, noticed, next], i) => ({ id, good, noticed, next, done: false, at: i + 1 }));

(async () => {
  const { server } = await import('../scripts/serve.mjs');
  const { buildSingle } = await import('../scripts/build-single.mjs');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };
  const open = async (options, { seed, hour = 10, url = '' } = {}) => {
    const ctx = await browser.newContext({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...options });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.clock.install({ time: new Date(`2026-12-30T${String(hour).padStart(2, '0')}:00:00+09:00`) });
    if (seed) await page.addInitScript((s) => { if (!localStorage.getItem('three-lines.unsent')) localStorage.setItem('three-lines.unsent', s); }, JSON.stringify(Object.fromEntries(SEED.map((d) => [d.id, d]))));
    await page.route('**/single.html', async (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: await buildSingle() }));
    await page.goto(base + url);
    return page;
  };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');
  const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

  try {
    const page = await open(phone);
    await step('書くと自動で保存され、開き直しても残る', async () => {
      await fits(page);
      assert.match(await page.textContent('#date'), /12月30日/);
      await page.fill('#good', 'はじめて書いた <img src=x onerror="window.hacked=1">');
      await page.press('#good', 'Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'noticed');
      await page.fill('#next', '本を読む');
      await page.clock.runFor(1000);
      await page.waitForFunction(() => /保存しました/.test(document.getElementById('saved').textContent));
      await page.reload();
      assert.match(await page.inputValue('#good'), /^はじめて/);
      assert.equal(await page.locator('#grid .wrote').count(), 1);
    });
    await step('次の日になると、昨日決めたことが出て、できたか選べる', async () => {
      await page.clock.runFor(15 * 3600e3);
      await page.waitForFunction(() => /12月31日/.test(document.getElementById('date').textContent));
      assert.equal(await page.inputValue('#good'), '');
      assert.equal(await page.textContent('#plan'), '本を読む');
      await page.check('#done');
      await page.reload();
      assert.equal(await page.isChecked('#done'), true);
      assert.equal(await page.isDisabled('#next-day'), true);
    });
    await step('1週間前、1か月前、1年前の今日が読める。押すとその日が開く(幅360px)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } }, { seed: true });
      await fits(p);
      assert.deepEqual((await p.locator('#backs h3').allTextContents()).map((s) => s.split('(')[0]), ['1週間前', '1か月前', '1年前の今日']);
      assert.match(await p.textContent('#count'), /15日書きました/);
      await p.locator('#backs h3 button').last().click();
      assert.match(await p.textContent('#date'), /2025年12月30日/);
      assert.equal(await p.inputValue('#next'), '年賀状を出す');
      assert.match(await p.textContent('#month'), /2025年12月/);
      await p.click('#today');
      assert.match(await p.textContent('#date'), /^12月30日/);
    });
    await step('書いてすぐ別の日に移っても、元の日に保存される', async () => {
      const p = await open(phone);
      await p.fill('#good', 'すぐ移る');
      await p.click('#prev');
      assert.equal(await p.inputValue('#good'), '');
      await p.click('#next-day');
      assert.equal(await p.inputValue('#good'), 'すぐ移る');
    });
    await step('書いた文字は、HTMLとして動かない', async () => {
      assert.equal(await page.evaluate(() => window.hacked), undefined);
      assert.equal(await page.locator('main img').count(), 0);
    });
    await step('1つにまとめたHTMLでも動く', async () => {
      const p = await open(phone, { seed: true, url: 'single.html' });
      assert.equal(await p.textContent('#plan'), 'クラウドの本棚を試す');
    });
    if (process.env.SHOTS) for (const [name, options, hour] of [['phone', phone, 10], ['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }, 17], ['mac-dark', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' }, 21]]) {
      const p = await open(options, { seed: true, hour });
      await p.fill('#good', '3行日記ができあがった'); await p.fill('#noticed', '短いと、つい書きたくなる');
      await p.evaluate(() => document.activeElement.blur());
      await p.waitForFunction(() => /保存しました/.test(document.getElementById('saved').textContent));
      await shot(p, name);
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
