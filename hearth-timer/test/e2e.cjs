// 実際のブラウザで操作する試験。時計と保存先は、にせものを使う。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

function fake({ burns = [] } = {}) {
  const data = new Map(burns.map((b) => [`burns/${b.id}`, b])), subs = [];
  const tell = () => subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })) }));
  const db = { doc: (p) => ({ set: async (v) => { data.set(p, structuredClone(v)); tell(); }, delete: async () => { data.delete(p); tell(); } }), collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
  window.saved = () => [...data.values()];
  window.claude = { use: async (n) => ({ db })[n] ?? null };
}
const NOW = new Date('2026-12-30T10:00:00+09:00');
const FULL = [[6, 25], [6, 25], [5, 50], [4, 25], [4, 15], [4, 25], [2, 50], [2, 50], [2, 25], [2, 5], [1, 25], [1, 25], [0, 25], [0, 15]].map(([d, min], i) => ({ id: `b${i}`, at: NOW.getTime() - d * 864e5 - 36e5 + i, min, what: '' }));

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
    await page.clock.install({ time: NOW });
    if (args) await page.addInitScript(fake, args);
    await page.route('**/single.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
    await page.goto(`${base}${args ? 'single.html' : ''}`);
    await page.clock.pauseAt(new Date(NOW.getTime() + 60_000));
    return page;
  };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');
  const left = (page) => page.textContent('#left');

  try {
    const page = await open(phone, {});
    await step('火をつけると、残り時間が減り、火が小さくなる', async () => {
      await fits(page);
      assert.equal(await left(page), '25:00');
      await page.fill('#what', '<img src=x>問題集'); await page.click('#start [type=submit]');
      assert.equal(await page.textContent('#doing'), '<img src=x>問題集');
      await page.clock.runFor(10 * 60_000);
      assert.equal(await left(page), '15:00');
      assert.equal(await page.evaluate(() => document.getElementById('fire').style.getPropertyValue('--size')), '0.740');
      assert.match(await page.title(), /^15:00/);
      await fits(page);
    });
    await step('ひと休みの間は減らない。開き直しても続きから', async () => {
      await page.click('#hold');
      await page.clock.runFor(30 * 60_000);
      assert.equal(await left(page), '15:00');
      await page.reload();
      assert.equal(await left(page), '15:00');
      await page.click('#hold');
      await page.clock.runFor(5 * 60_000);
      assert.equal(await left(page), '10:00');
    });
    await step('燃えつきると、薪が1本積まれる', async () => {
      await page.clock.runFor(10 * 60_000 + 1000);
      assert.match(await page.textContent('#said'), /25分の薪が燃えつきました/);
      assert.equal(await page.locator('.day.now i').count(), 1);
      assert.equal(await page.textContent('#sum'), 'この7日で、25分集中しました');
      assert.equal(await page.isVisible('#start'), true);
    });
    await step('途中で終えると、燃えた分だけ残る。1分に満たなければ残さない', async () => {
      await page.click('#lengths label:has-text("50分")');
      assert.equal(await left(page), '50:00');
      await page.click('#start [type=submit]'); await page.clock.runFor(7 * 60_000 + 5000); await page.click('#stop');
      assert.match(await page.textContent('#said'), /ここまでの7分/);
      await page.click('#start [type=submit]'); await page.clock.runFor(5000); await page.click('#stop');
      assert.match(await page.textContent('#said'), /記録には残しません/);
      assert.equal((await page.evaluate(() => window.saved().map((r) => r.min))).join(), '25,7');
    });
    await step('閉じている間に終わっても、開いたときに記録される(幅360px、Claudeの外)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } });
      await p.click('#start [type=submit]'); await fits(p);
      await p.goto('about:blank'); await p.clock.runFor(60 * 60_000);
      await p.goto(base);
      await p.clock.runFor(1000);
      assert.equal(await p.locator('.day.now i').count(), 1);
      await p.reload();
      assert.equal(await p.locator('.day.now i').count(), 1);
      await fits(p);
    });
    if (process.env.SHOTS) for (const [name, options] of [['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }], ['iphone', phone]]) {
      const p = await open({ ...options, reducedMotion: 'reduce' }, { burns: FULL });
      if (name === 'iphone') { await p.waitForTimeout(300); await p.screenshot({ path: `${process.env.SHOTS}/before.png`, fullPage: true }); }
      await p.fill('#what', '資格の問題集を1章'); await p.click('#start [type=submit]'); await p.clock.runFor(6 * 60_000 + 18_000); await p.clock.resume(); await p.waitForTimeout(2200);
      await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` });
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
