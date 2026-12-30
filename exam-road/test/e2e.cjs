// 実際のブラウザで操作する試験。保存先は、にせものを使う。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

function fake() {
  const KEY = 'fake-db', data = new Map(Object.entries(JSON.parse(localStorage.getItem(KEY) ?? '{}'))), subs = [];
  const tell = () => { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(data))); subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })) })); };
  const db = { doc: (p) => ({ set: async (v) => { data.set(p, structuredClone(v)); tell(); }, delete: async () => { data.delete(p); tell(); } }), collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
  window.saved = () => [...data.values()];
  window.claude = { use: async (n) => ({ db })[n] ?? null };
}
const NOW = new Date('2026-12-30T10:00:00+09:00');
const later = (d) => new Date(NOW.getTime() + d * 864e5);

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
    const ctx = await browser.newContext({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...options });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/ERR_|404/.test(m.text()) && errors.push(m.text()));
    await page.clock.setFixedTime(NOW);
    if (inClaude) await page.addInitScript(fake);
    await page.route('**/single.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    await page.goto(`${base}${inClaude ? 'single.html' : ''}`);
    return page;
  };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');
  // 道の上の文字が、となりと重なったり、枠の外に出たりしていないか
  const clear = async (page) => assert.deepEqual(await page.evaluate(() => {
    const box = document.getElementById('road').getBoundingClientRect(), list = [...document.querySelectorAll('#road li>*')].map((e) => [e.textContent, e.getBoundingClientRect()]);
    return list.filter(([, r], i) => r.right > box.right + 1 || r.bottom > box.bottom + 1 || (i && r.top < list[i - 1][1].bottom - 6)).map(([t]) => t);
  }), []);
  const choose = (page, name) => page.locator('#exams label', { hasText: name }).click();
  const say = (page) => page.textContent('#now');
  const go = async (page, days) => { await page.clock.setFixedTime(later(days)); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); };

  try {
    const page = await open(phone);
    await step('試験を選び、日付を入れると、道ができる', async () => {
      await fits(page);
      await choose(page, 'SAA-C03');
      assert.match(await page.inputValue('#topics'), /# 安全な設計 30%/);
      await page.fill('#exam', '2027-02-14');
      await page.locator('#rest label', { hasText: '日' }).click();
      await page.click('#setup [type=submit]');
      assert.match(await say(page), /試験まで46日/);
      assert.equal(await page.locator('#road button').count(), 14);
      await fits(page); await clear(page);
    });
    await step('終わったら石に色がつき、次へ進む。石を押すと戻せる', async () => {
      const first = await page.textContent('#now li strong');
      await page.click('#now li button');
      assert.notEqual(await page.textContent('#now li strong'), first);
      assert.match(await say(page), /今日の分は終わり/);
      assert.equal(await page.locator('#road .done').count(), 1);
      await page.click('#road .done button');
      assert.equal(await page.locator('#road .done').count(), 0);
      await page.click('#now li button');
    });
    await step('開き直しても残る', async () => {
      await page.reload();
      await page.waitForSelector('#road .done');
      assert.equal((await page.evaluate(() => window.saved())).length, 1);
    });
    await step('遅れたら、残りの日で組み直せる。元にも戻せる', async () => {
      await go(page, 20);
      assert.match(await say(page), /日遅れています/);
      const old = await page.locator('#road small').allTextContents();
      await page.click('.late button');
      assert.match(await say(page), /組み直しました/);
      assert.equal(await page.locator('#road .over').count(), 0);
      await page.click('.late button');
      assert.deepEqual(await page.locator('#road small').allTextContents(), old);
      await page.click('.late button');
    });
    await step('計画を直しても、終わった印は残る。HTMLは文字として出る', async () => {
      await page.click('#edit');
      assert.equal(await page.inputValue('#exam'), '2027-02-14');
      await page.fill('#topics', `${await page.inputValue('#topics')}\n<img src=x onerror=window.hacked=1>`);
      await page.click('#setup [type=submit]');
      assert.equal(await page.locator('#road button').count(), 15);
      assert.equal(await page.locator('#road .done').count(), 1);
      assert.equal(await page.locator('main img').count(), 0);
      await clear(page);
    });
    await step('試験の日と、そのあと', async () => {
      await go(page, 46); assert.match(await say(page), /今日は試験の日/);
      await go(page, 47); assert.match(await say(page), /試験の日が終わりました/);
    });
    await step('無理な入力は、理由を出して止める', async () => {
      const p = await open(phone);
      await choose(p, '自分で書く');
      await p.fill('#name', '漢字検定'); await p.fill('#topics', '# 見出しだけ'); await p.fill('#exam', '2026-12-31');
      await p.click('#setup [type=submit]');
      assert.match(await p.textContent('#wrong'), /1行に1つ/);
      await p.fill('#topics', '読み\n書き\n部首\n熟語\n送りがな');
      for (const d of ['水', '木']) await p.locator('#rest label', { hasText: d }).click();
      await p.click('#setup [type=submit]');
      assert.match(await p.textContent('#wrong'), /勉強できる日がありません/);
      await p.locator('#rest label', { hasText: '水' }).click();
      await p.click('#setup [type=submit]');
      assert.match(await say(p), /1日に4つ以上/);
    });
    await step('全部の試験で、道の文字が重ならない(幅360px、Claudeの外)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } }, false);
      for (const code of ['CLF-C02', 'SAA-C03', 'AZ-900', 'AZ-104']) {
        if (await p.isVisible('#edit')) await p.click('#edit');
        await choose(p, code); await p.fill('#exam', '2027-03-20');
        await p.click('#setup [type=submit]');
        await fits(p); await clear(p);
      }
    });
    if (process.env.SHOTS) for (const [name, options] of [['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }], ['iphone', phone]]) {
      const p = await open(options);
      if (name === 'iphone') { await choose(p, 'SAA-C03'); await p.screenshot({ path: `${process.env.SHOTS}/setup.png`, fullPage: true }); }
      await choose(p, 'SAA-C03'); await p.fill('#exam', '2027-02-14'); await p.click('#setup [type=submit]');
      for (let i = 0; i < 4; i++) await p.click('#now li button');
      await go(p, 11);
      await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
      await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
      if (name === 'iphone') await p.screenshot({ path: `${process.env.SHOTS}/long.png`, fullPage: true });
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
