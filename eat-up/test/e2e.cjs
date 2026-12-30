// 実際のブラウザで操作する試験。AIと保存先は、にせものを使う。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

function fake({ items = [] } = {}) {
  const data = new Map(items.map((i) => [`items/${i.id}`, i])), subs = [];
  const tell = () => subs.forEach((f) => f({ docs: [...data.values()].map((v) => ({ data: () => v })) }));
  const db = { doc: (p) => ({ set: async (v) => { data.set(p, structuredClone(v)); tell(); }, delete: async () => { data.delete(p); tell(); } }), collection: () => ({ onSnapshot: (f) => { subs.push(f); tell(); } }) };
  window.saved = () => [...data.values()];
  window.calls = [];
  const sample = { json: async (input) => {
    window.calls.push(input);
    if (window.fail) throw { code: 'rate_limited', message: '' };
    return { dish: '豆腐と卵のふわふわ炒め', uses: ['豆腐', '卵', 'ない物'], extra: ['しょうゆ', 'ごま油'], steps: ['豆腐の水気を切り、大きめにくずす。', 'ごま油で豆腐を焼き、しょうゆを回し入れる。', 'といた卵を加え、中まで火を通す。' + (window.dirty ? '<img src=x onerror="window.hacked=1">' : '')] };
  } };
  window.claude = { use: async (n) => ({ db, sample })[n] ?? null };
}
const NOW = new Date('2026-12-30T10:00:00+09:00');
const until = (d) => new Date(NOW.getTime() + d * 864e5).toLocaleDateString('sv', { timeZone: 'Asia/Tokyo' });
const it = (id, name, kind, d, type = 'best', more = {}) => ({ id, at: 1, name, kind, until: until(d), type, state: 'have', ...more });
const FULL = [it('a', '豆腐', 'tofu', 0, 'use'), it('b', 'ひき肉', 'mince', 0, 'use'), it('c', '葉もの野菜', 'greens', 2), it('d', '牛乳', 'milk', 3), it('e', 'パン', 'bread', 1),
  it('f', '卵', 'egg', 8), it('g', '根菜', 'root', 9), it('h', 'ヨーグルト', 'yogurt', 5), it('i', '納豆', 'natto', 6),
  ...Array.from({ length: 9 }, (_, n) => it(`x${n}`, '卵', 'egg', 0, 'best', { state: n ? 'eaten' : 'binned', done: '2026-12-20' }))];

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
  const names = (page, shelf) => page.locator(`.${shelf} .item .name`).allTextContents();
  const chip = (page, name) => page.locator('#chips button', { hasText: new RegExp(`^${name}$`) }).click();

  try {
    const page = await open(phone, {});
    await step('1回押すだけで、期限に合う棚に入る', async () => {
      await fits(page);
      assert.equal(await page.isDisabled('#think'), true);
      await chip(page, '豆腐'); await chip(page, '卵');
      assert.deepEqual([await names(page, 'soon'), await names(page, 'later')], [['豆腐'], ['卵']]);
      assert.match(await page.textContent('#said'), /卵を入れました/);
      assert.equal((await page.evaluate(() => window.saved())).length, 2);
      await fits(page);
    });
    await step('入れた直後に、元に戻せる', async () => {
      await chip(page, '牛乳'); await page.click('#undo');
      assert.deepEqual(await names(page, 'later'), ['卵']);
      assert.equal((await page.evaluate(() => window.saved())).length, 2);
    });
    await step('名前を書いて入れると、日付を聞く。HTMLは文字として出る', async () => {
      await page.fill('#name', '<img src=x onerror=window.hacked=1>'); await page.press('#name', 'Enter');
      assert.equal(await page.isVisible('#card'), true);
      await page.fill('#until', '2026-12-30');
      await page.check('[value=best]');
      assert.equal(await page.textContent('#card-left'), '今日まで');
      await page.click('.close');
      assert.equal((await names(page, 'today')).length, 1);
      assert.equal(await page.locator('main img').count(), 0);
      assert.equal(await page.evaluate(() => window.hacked), undefined);
    });
    await step('食べきった、捨てた、消した。どれも元に戻せる', async () => {
      const first = page.locator('.today .item');
      await first.click(); await page.click('#eaten');
      assert.equal(await first.count(), 0);
      assert.match(await page.textContent('#tally'), /1つ食べきり、0つ捨て/);
      await page.click('#undo');
      assert.equal(await first.count(), 1);
      assert.equal(await page.textContent('#tally'), '');
      await first.click(); await page.click('#binned');
      assert.match(await page.textContent('#tally'), /0つ食べきり、1つ捨て/);
      await page.locator('.soon .item').click(); await page.click('#erase');
      assert.deepEqual(await names(page, 'soon'), []);
      await page.click('#undo');
      assert.deepEqual(await names(page, 'soon'), ['豆腐']);
    });
    await step('AIの料理。失敗しても、もう一度試せる', async () => {
      await page.evaluate(() => { window.fail = true; window.dirty = true; });
      await page.click('#think');
      await page.waitForFunction(() => /上限/.test(document.getElementById('cook-note').textContent));
      await page.evaluate(() => { window.fail = false; });
      await page.click('#think');
      await page.waitForSelector('#dish li');
      const text = await page.textContent('#dish');
      assert.ok(text.includes('使うもの: 豆腐、卵(') && !text.includes('ない物'));
      assert.equal(await page.locator('#dish img').count(), 0);
      await fits(page);
    });
    await step('期限がすぎたものは別の棚に出て、AIには渡らない。日付が変わると並び直す', async () => {
      const p = await open(phone, { items: [it('o', '古い肉', 'meat', -1, 'use'), it('t', '豆腐', 'tofu', 0, 'use'), it('u', '卵', 'egg', 4)] });
      await p.waitForSelector('.past');
      assert.match(await p.textContent('.past'), /食べないでください/);
      await p.click('#think'); await p.waitForSelector('#dish li');
      assert.ok(!(await p.evaluate(() => window.calls[0])).includes('古い肉'));
      await p.clock.setFixedTime(new Date(NOW.getTime() + 864e5));
      await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      assert.deepEqual([await names(p, 'past'), await names(p, 'soon')], [['古い肉', '豆腐'], ['卵']]);
    });
    await step('Claudeの外で開いても使え、開き直しても残る(幅360px)', async () => {
      const p = await open({ viewport: { width: 360, height: 700 } });
      await chip(p, '葉もの野菜');
      assert.equal(await p.isVisible('#cook'), false);
      await fits(p);
      await p.reload();
      assert.deepEqual(await names(p, 'soon'), ['葉もの野菜']);
      await p.locator('.soon .item').click(); await fits(p);
    });
    if (process.env.SHOTS) for (const [name, options] of [['mac', { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' }], ['iphone', phone], ['iphone-dark', { ...phone, colorScheme: 'dark' }]]) {
      const p = await open(options, { items: FULL });
      await p.click('#think'); await p.waitForSelector('#dish li'); await p.waitForTimeout(400);
      await p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: /iphone/.test(name) });
      if (name === 'iphone') { await p.locator('.today .item').first().click(); await p.screenshot({ path: `${process.env.SHOTS}/card.png` }); }
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
