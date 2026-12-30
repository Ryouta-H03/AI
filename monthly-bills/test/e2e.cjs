// 実際のブラウザで操作する試験。保存先は、にせものを使う。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

function fake({ bills = [] } = {}) {
  const data = new Map(bills.map((b) => [`bills/${b.id}`, b])), subs = [];
  const tell = () => subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })) }));
  const db = { doc: (p) => ({ set: async (v) => { data.set(p, structuredClone(v)); tell(); }, delete: async () => { data.delete(p); tell(); } }), collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
  window.saved = () => [...data.values()];
  window.claude = { use: async (n) => ({ db })[n] ?? null };
}
const NOW = new Date('2027-01-08T10:00:00+09:00');
const it = (id, name, yen, day, more = {}) => ({ id, at: 1, name, yen, day, month: 1, cycle: 'month', state: 'keep', ...more });
const FULL = [it('a', '家賃', 72000, 27), it('b', 'スマホ', 2970, 26), it('c', '動画サービス', 1590, 12, { state: 'doubt' }), it('d', '音楽', 1080, 12), it('e', 'クラウドの置き場', 400, 18), it('f', 'ジム', 7700, 31, { state: 'doubt' }),
  it('g', '自分のドメイン', 1650, 15, { cycle: 'year' }), it('h', '電気', 6200, 20), it('i', '英会話アプリ', 1800, 3, { state: 'ended', ended: '2026-11-20' })];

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
    const ctx = await browser.newContext({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...options });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/ERR_|404/.test(m.text()) && errors.push(m.text()));
    await page.clock.setFixedTime(NOW);
    if (args) await page.addInitScript(fake, args);
    await page.route('**/single.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    await page.goto(`${base}${args ? 'single.html' : ''}`);
    return page;
  };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');
  const add = async (page, name, yen, { year, day, doubt } = {}) => {
    await page.click('#new'); await page.fill('#name', name); await page.fill('#yen', yen);
    if (year) { await page.check('[value=year]'); await page.selectOption('#month', String(year)); }
    if (day) await page.selectOption('#day', String(day));
    if (doubt) await page.check('#doubt');
    await page.click('#form [type=submit]');
  };
  const row = (page, name) => page.locator('#list li button', { hasText: name });
  const paid = (page) => page.locator('#cal .pay .n').allTextContents();

  try {
    const page = await open(phone, {});
    await step('支払いを足すと、暦、合計、一覧に出る', async () => {
      await fits(page);
      assert.match(await page.textContent('#list'), /まだありません/);
      await add(page, '家賃', '７２，０００円', { day: 31 });
      await add(page, '会費', '6000', { year: 2, day: 10 });
      await add(page, '動画', '1500', { day: 12, doubt: true });
      assert.deepEqual(await paid(page), ['12', '31']);
      assert.match(await page.textContent('#sum'), /1か月あたり74,000円1年で888,000円です。考え中のものをやめると、1年で18,000円浮きます/);
      assert.match(await row(page, '動画').textContent(), /1月12日\(あと4日\) やめるか考え中1,500円$/);
      assert.equal((await page.evaluate(() => window.saved())).length, 3);
      await fits(page);
    });
    await step('月をめくると、短い月の月末や、毎年の支払いも正しい', async () => {
      await page.click('#next');
      assert.equal(await page.textContent('#ym'), '2027年2月');
      assert.deepEqual(await paid(page), ['10', '12', '28']);
      await page.click('#prev'); await page.click('#prev');
      assert.equal(await page.textContent('#ym'), '2026年12月');
      await page.click('#next');
    });
    await step('やめる、また始める、消す。どれも元に戻せる', async () => {
      await row(page, '動画').click(); await page.click('#end');
      assert.deepEqual(await paid(page), ['31']);
      assert.match(await page.textContent('#sum'), /やめたもので、1年に18,000円減りました/);
      assert.match(await row(page, '動画').textContent(), /2027年1月にやめた/);
      await page.click('#undo');
      assert.deepEqual(await paid(page), ['12', '31']);
      await row(page, '動画').click(); await page.click('#end');
      await row(page, '動画').click(); await page.click('#end');
      assert.deepEqual(await paid(page), ['12', '31']);
      await row(page, '会費').click(); await page.click('#erase');
      assert.equal(await row(page, '会費').count(), 0);
      await page.click('#undo');
      assert.equal(await row(page, '会費').count(), 1);
    });
    await step('直せる。まちがった金額は止める。HTMLは文字として出る', async () => {
      await row(page, '会費').click();
      await page.fill('#yen', 'たくさん'); await page.click('#form [type=submit]');
      assert.match(await page.textContent('#wrong'), /1円からの数字/);
      await page.fill('#yen', '7200'); await page.fill('#name', '<img src=x onerror=1>');
      await page.click('#form [type=submit]');
      assert.match(await row(page, '<img').textContent(), /7,200円\/年/);
      assert.equal(await page.locator('main img').count(), 0);
    });
    await step('Claudeの外で開いても使え、開き直しても残る(幅360px)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } });
      await add(p, 'とても長い名前のサービスとても長い名前のサービス', '99999999', { day: 8 });
      assert.match(await p.textContent('#list'), /今日/);
      await fits(p);
      await p.reload();
      assert.equal(await p.locator('#list li').count(), 1);
      await p.click('#list li button'); await fits(p);
    });
    if (process.env.SHOTS) for (const [name, options] of [['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }], ['iphone', phone]]) {
      const p = await open(options, { bills: FULL });
      await p.waitForSelector('#list li');
      await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
      if (name === 'iphone') { await p.screenshot({ path: `${process.env.SHOTS}/long.png`, fullPage: true }); await row(p, 'ジム').click(); await p.screenshot({ path: `${process.env.SHOTS}/card.png` }); }
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
