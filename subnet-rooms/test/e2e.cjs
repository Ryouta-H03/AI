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
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.copied = t; } } });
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
  const add = async (page, name, need) => { await page.fill('#name', name); await page.fill('#need', String(need)); await page.click('#add [type=submit]'); };
  const codes = (page) => page.locator('#rooms code').allTextContents();
  const home = async (page, text) => { await page.fill('#home', text); await page.press('#home', 'Enter'); await page.evaluate(() => document.activeElement.blur()); };

  try {
    const page = await open(phone);
    await step('はじめから見本が出る。部屋を足すと、並べ直す', async () => {
      await fits(page);
      assert.deepEqual(await codes(page), ['10.0.0.0/24', '10.0.1.0/25', '10.0.1.128/27']);
      assert.equal((await page.evaluate(() => window.saved())).length, 0);
      await add(page, 'lambda', '５００台');
      assert.deepEqual(await codes(page), ['10.0.0.0/23', '10.0.2.0/24', '10.0.3.0/25', '10.0.3.128/27']);
      assert.match(await page.textContent('#detail'), /lambda10\.0\.0\.0\/23.*507台まで/);
      assert.equal((await page.evaluate(() => window.saved()))[0].rooms.length, 4);
      await fits(page);
    });
    await step('部屋を押すと、使えない5つの番号がわかる。AWSとAzureで説明が変わる', async () => {
      await page.locator('#house button', { hasText: 'web' }).click();
      assert.match(await page.textContent('#detail'), /10\.0\.3\.4つなげる最初の番号10\.0\.3\.126つなげる最後の番号/);
      assert.match(await page.textContent('#detail'), /10\.0\.3\.1VPCのルーター/);
      await page.click('[data-cloud=azure]');
      assert.match(await page.textContent('#detail'), /10\.0\.3\.1既定のゲートウェイ/);
    });
    await step('消しても、元に戻せる。表をコピーできる', async () => {
      await page.click('[aria-label="lambdaを消す"]');
      assert.equal((await codes(page)).length, 3);
      await page.click('#undo');
      assert.equal((await codes(page)).length, 4);
      await page.click('#copy');
      assert.match(await page.evaluate(() => window.copied), /^VNet\t10\.0\.0\.0\/16\n名前\t範囲\tつなげる台数\nlambda\t10\.0\.0\.0\/23\t507\n/);
    });
    await step('まちがった範囲は理由を出し、前の計画はこわさない', async () => {
      await home(page, '10.0.1.0/16');
      assert.match(await page.textContent('#home-note'), /始まりは、10\.0\.0\.0/);
      assert.equal((await codes(page)).length, 4);
      await home(page, '192.168.1.0/24');
      assert.match(await page.textContent('#over'), /「lambda」「web」「db」が入りません/);
      await home(page, '10.0.0.0/8');
      assert.equal(await page.textContent('#over'), '');
      await page.click('[data-cloud=aws]');
      assert.equal(await page.inputValue('#home'), '10.0.0.0/16');
      assert.match(await page.textContent('#said'), /家を\/16にしました/);
    });
    await step('入力のまちがいを止める。HTMLは文字として出る', async () => {
      await add(page, 'x', '0');
      assert.match(await page.textContent('#wrong'), /1から/);
      await add(page, '<img src=x>', 3);
      assert.equal(await page.locator('main img').count(), 0);
      assert.equal((await codes(page)).length, 5);
    });
    await step('Claudeの外で開いても使え、開き直しても残る。小さい部屋がたくさんでもはみ出さない(幅360px)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } }, false);
      for (let i = 0; i < 12; i++) await add(p, `とても長い名前の部屋その${i}`, 1 + i * 9);
      await fits(p);
      await p.reload();
      assert.equal((await codes(p)).length, 15);
      assert.equal(await p.locator('#house button').count(), 15);
      await fits(p);
    });
    if (process.env.SHOTS) for (const [name, options] of [['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }], ['iphone', phone]]) {
      const p = await open(options);
      for (const [n, c] of [['監視', 10], ['踏み台', 3], ['バッチ', 50]]) await add(p, n, c);
      await p.locator('#house button', { hasText: 'web' }).click();
      await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
      await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
      if (name === 'iphone') await p.screenshot({ path: `${process.env.SHOTS}/long.png`, fullPage: true });
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
