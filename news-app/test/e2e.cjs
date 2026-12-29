// 実際のブラウザ(スマホの大きさ)で操作する試験。playwright が必要。
//   npm run test:e2e
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

const now = Date.now();
const art = (i, title, extra = {}) => ({ title, link: `https://example.com/${i}`, date: new Date(now - i * 36e5).toISOString(), source: '試験', summary: '', ...extra });
const DATA = {
  updated: new Date(now).toISOString(), failed: ['止まった配信元'],
  articles: [
    art(1, 'Amazon S3 の新機能'), art(2, 'AWS Lambda の更新'), art(3, 'Azure Blob の更新'),
    art(4, '<img src=x onerror="window.hacked=1"> Claude の話', { summary: '<script>window.hacked=1</script>', source: '<b>x</b>' }),
    art(5, '危険なリンク', { link: 'javascript:window.hacked=1' }),
    art(6, 'どのジャンルでもない話'),
    ...Array.from({ length: 60 }, (_, i) => art(10 + i, `Python の話 その${i}`)),
  ],
};

(async () => {
  const { server } = await import('../scripts/serve.mjs');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, locale: 'ja-JP' });
  let data = DATA;
  await ctx.route('**/data/news.json', (r) => (data ? r.fulfill({ json: data }) : r.fulfill({ status: 500 })));
  await ctx.route('https://example.com/**', (r) => r.fulfill({ body: 'article' }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const heading = () => page.textContent('#heading');
  const tap = (box, name) => page.locator(`${box} button`).filter({ hasText: name }).first().click();
  const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };

  try {
    await page.goto(base);
    await step('一覧が出て、危険なリンクの記事は除かれる', async () => {
      await page.waitForSelector('#list li');
      assert.equal(await heading(), 'すべて 65件');
      assert.match(await page.textContent('#failed'), /止まった配信元/);
    });
    await step('記事に埋め込まれたHTMLは実行されず、文字として出る', async () => {
      assert.equal(await page.evaluate(() => window.hacked), undefined);
      assert.equal(await page.locator('#list img, #list script').count(), 0);
      assert.ok((await page.textContent('#list')).includes('<img src=x'));
    });
    await step('クラウド > AWS > ストレージ と絞り込める', async () => {
      await tap('#groups', 'クラウド'); assert.equal(await heading(), 'クラウド 3件');
      await tap('#genres', 'AWS'); assert.equal(await heading(), 'AWS 2件');
      await tap('#topics', 'ストレージ'); assert.equal(await heading(), 'AWS › ストレージ 1件');
      await tap('#genres', 'Azure'); assert.equal(await heading(), 'Azure 1件');
    });
    await step('開き直しても同じジャンルが出る', async () => {
      await page.reload(); await page.waitForSelector('#list li');
      assert.equal(await heading(), 'Azure 1件');
    });
    await step('分類できない記事は「その他」に入る', async () => {
      await tap('#groups', 'その他'); assert.equal(await heading(), 'その他 1件');
    });
    await step('もっと見る・検索', async () => {
      await tap('#groups', 'すべて');
      assert.equal(await page.locator('#list li:not(.day)').count(), 40);
      await page.click('#more'); assert.equal(await page.locator('#list li:not(.day)').count(), 65);
      await page.fill('#search', 'ｌａｍｂｄａ'); assert.equal(await heading(), 'すべて 1件');
      await page.fill('#search', 'ない言葉'); assert.match(await page.textContent('#message'), /ありません/);
      await page.fill('#search', '');
    });
    await step('保存・既読', async () => {
      await page.locator('.save').first().click();
      const [popup] = await Promise.all([ctx.waitForEvent('page'), page.locator('#list a').first().click()]);
      assert.equal(await popup.evaluate(() => window.opener), null); await popup.close();
      await page.check('#unread'); assert.equal(await heading(), 'すべて 64件'); await page.uncheck('#unread');
      await page.reload(); await tap('#groups', '保存'); assert.equal(await heading(), '保存 1件');
      await page.locator('.save').first().click(); assert.equal(await heading(), '保存 0件');
    });
    await step('マイジャンルを作る・編集する・消す', async () => {
      await tap('#groups', 'マイジャンル'); await tap('#genres', 'ジャンルを作る');
      await page.fill('#g-name', '<i>更新</i>'); await page.fill('#g-words', '更新、新機能'); await page.fill('#g-exclude', 'Azure');
      assert.match(await page.textContent('#preview'), /2件/);
      await page.click('#g-save'); assert.equal(await heading(), '<i>更新</i> 2件');
      await page.reload(); await page.waitForSelector('#list li'); assert.equal(await heading(), '<i>更新</i> 2件');
      await page.click('#edit'); await page.fill('#g-exclude', ''); await page.click('#g-save'); assert.equal(await heading(), '<i>更新</i> 3件');
      await page.click('#edit'); await page.click('#g-delete'); assert.equal(await heading(), 'マイジャンル 0件');
    });
    await step('途中まで読んでジャンルを変えると、新しい一覧の先頭に戻る', async () => {
      await tap('#groups', 'すべて'); await page.evaluate(() => scrollTo(0, 3000)); await tap('#groups', '開発');
      const [first, nav] = await page.evaluate(() => [document.querySelector('#list a').getBoundingClientRect().top, document.querySelector('nav').getBoundingClientRect().bottom]);
      assert.ok(first > nav && first < 400, `${first} ${nav}`);
    });
    await step('保存ボタンとタブは指で押せる大きさ(44px以上)', async () => {
      const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && (b.offsetHeight < 44 || b.offsetWidth < 44)).length);
      assert.equal(small, 0);
    });
    await step('横にはみ出さない(360px幅)', async () => {
      await page.setViewportSize({ width: 360, height: 700 }); await tap('#groups', 'クラウド'); await tap('#genres', 'AWS');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    });
    await step('保存データが壊れていても開ける', async () => {
      await page.evaluate(() => { for (const k of ['custom', 'saved', 'read', 'view']) localStorage.setItem(`news.${k}`, k === 'view' ? '{"group":5}' : '[null,{"link":"javascript:1"}'); });
      await page.reload(); await page.waitForSelector('#list li'); assert.equal(await heading(), 'すべて 65件');
    });
    assert.deepEqual(errors, []); console.log('✓ 画面のエラーなし');
    await step('ニュースが取れないときは案内が出る', async () => {
      data = null; await page.reload(); await page.waitForFunction(() => /読み込めません/.test(document.getElementById('message').textContent));
    });
    await step('手元用サーバーは公開フォルダの外を見せない', async () => {
      const net = require('node:net');
      const status = await new Promise((ok) => { const s = net.connect(server.address().port, '127.0.0.1', () => s.write('GET /..%2fpackage.json HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n')); s.once('data', (d) => ok(String(d).split(' ')[1])); });
      assert.equal(status, '404');
    });
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
