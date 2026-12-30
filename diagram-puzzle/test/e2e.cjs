// 実際のブラウザで操作する試験。playwright が必要。
//   npm run test:e2e     SHOTS=フォルダー を付けると、画面の写真も残す
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

(async () => {
  const { server } = await import('../scripts/serve.mjs');
  const { buildSingle } = await import('../scripts/build-single.mjs');
  const { PARTS, PUZZLES, slotsOf } = await import('../public/puzzles.js');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const errors = [];
  const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };
  const open = async (options) => {
    const page = await (await browser.newContext({ locale: 'ja-JP', ...options })).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    return page;
  };
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
  const fits = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出している');
  // 部品の文字がはみ出したり、部品どうしが重なったりしていないか
  const tidy = async (page, id) => assert.deepEqual(await page.evaluate(() => {
    const n = [...document.querySelectorAll('.node')], r = n.map((e) => e.getBoundingClientRect()), bad = [];
    n.forEach((e, i) => { if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) bad.push(`文字: ${e.textContent}`); r.forEach((b, j) => { if (j > i && r[i].left < b.right && b.left < r[i].right && r[i].top < b.bottom && b.top < r[i].bottom) bad.push(`重なり: ${e.textContent}`); }); });
    return bad;
  }), [], id);
  const put = (page, slot, part) => page.click(`[data-slot="${slot}"]`).then(() => page.click(`#tray [data-part="${part}"]`));
  const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };

  try {
    const page = await open(phone);
    await page.goto(base);
    await step('お題が全部並ぶ', async () => {
      assert.equal(await page.locator('.puzzle').count(), PUZZLES.length);
      await fits(page); await shot(page, 'phone-list');
    });
    await step('まちがえると理由が出て、そこだけやり直せる', async () => {
      await page.locator('.puzzle').first().click();
      await page.waitForSelector('#play:not([hidden])');
      assert.equal(await page.isDisabled('#check'), true);
      await page.click('#tray [data-part="vm"]'); // 最初の空欄は選択ずみ。置くと次の空欄に進む
      await page.click('#tray [data-part="object"]');
      await page.click('#check');
      assert.match(await page.textContent('#result'), /2つのうち1つ正解/);
      assert.match(await page.textContent('#result'), /遠い国からは遅く/);
      await page.click('#retry');
      assert.equal(await page.textContent('[data-slot=b]'), PARTS.object.aws);
      await page.click('#tray [data-part="cdn"]');
      await page.click('#check');
      assert.match(await page.textContent('#result'), /完成です/);
      assert.match(await page.textContent('#result'), /落とし穴/);
    });
    await step('同じ札は1か所だけ。もう一度押すと外れる', async () => {
      await page.goto(`${base}#rush`);
      await page.waitForFunction(() => /急に/.test(document.getElementById('title').textContent));
      await put(page, 'a', 'l7'); await put(page, 'b', 'l7');
      assert.equal(await page.locator('.node.filled').count(), 1);
      await put(page, 'b', 'l7');
      assert.equal(await page.locator('.node.filled').count(), 0);
    });
    await step('全部のお題が、AWSでもAzureでも解けて、図が崩れない(幅360px)', async () => {
      const p = await open({ viewport: { width: 360, height: 720 } });
      for (const cloud of ['aws', 'azure']) for (const z of PUZZLES) {
        await p.goto(`${base}#list`); await p.click(`[data-cloud=${cloud}]`);
        await p.click(`.puzzle[href="#${z.id}"]`);
        await p.waitForFunction((t) => document.getElementById('title').textContent === t, z.title);
        await tidy(p, z.id);
        for (const s of slotsOf(z)) await put(p, s, z.nodes[s].answer);
        await tidy(p, `${z.id} ${cloud}`); await fits(p);
        await p.click('#check');
        assert.match(await p.textContent('#result'), /完成です/);
      }
      await p.goto(`${base}#list`); await p.reload();
      assert.match(await p.textContent('#score'), new RegExp(`${PUZZLES.length}問のうち${PUZZLES.length}問`));
      assert.equal(await p.getAttribute('[data-cloud=azure]', 'aria-pressed'), 'true');
    });
    await step('キーボードだけで解ける', async () => {
      const p = await open({ viewport: { width: 1280, height: 900 } });
      await p.goto(`${base}#gallery`);
      for (const part of ['cdn', 'object']) { await p.focus(`#tray [data-part="${part}"]`); await p.keyboard.press('Enter'); }
      await p.focus('#check'); await p.keyboard.press('Enter');
      assert.match(await p.textContent('#result'), /完成です/);
    });
    await step('1つにまとめたHTMLでも動く', async () => {
      const html = await buildSingle(), p = await open(phone);
      await p.route('**/single.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
      await p.goto(`${base}single.html#order`);
      assert.match(await p.textContent('#title'), /取りこぼさない/);
    });
    if (process.env.SHOTS) {
      for (const [name, options] of [['phone', phone], ['mac', { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 }], ['mac-dark', { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, colorScheme: 'dark' }]]) {
        const p = await open(options);
        await p.goto(`${base}#rush`);
        await put(p, 'a', 'l7'); await put(p, 'b', 'scale');
        if (name === 'mac-dark') { await put(p, 'c', 'cache'); await put(p, 'd', 'object'); await p.click('#check'); }
        await shot(p, name);
      }
    }
    assert.deepEqual(errors, []);
    console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
