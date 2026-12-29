// デスクトップアプリとしての動きの試験。Claudeのアプリが渡す機能(ファイル・プログラム実行)をまね、
// 本物の curl と本物のファイルで動かす。配信元だけ差し替える。--live を付けると本物の配信元につなぐ。
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const live = process.argv.includes('--live');
const step = async (name, fn) => { await fn(); console.log(`✓ ${name}`); };
const rss = (items) => `<?xml version="1.0"?><rss version="2.0"><channel>${items}</channel></rss>`;
const item = (t, l, x = '') => `<item><title>${t}</title><link>${l}</link><pubDate>${new Date(Date.now() - 6e4).toUTCString()}</pubDate>${x}</item>`;

(async () => {
  const { buildSingle } = await import('../scripts/build-single.mjs');
  const { parseFeed } = await import('../scripts/feed.mjs');
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'news-test-'));
  const calls = [];
  let round = 1;
  let offline = false;
  const respond = (url) => {
    if (offline) return { code: 6, err: 'Could not resolve host' };
    if (url.includes('aws.amazon.com/about-aws')) return { body: rss(item(`S3 &amp; Lambda 更新${round}`, `https://aws.amazon.com/n/${round}`, '<description><![CDATA[<p>説明</p>]]></description>') + item('&lt;img src=x onerror=window.hacked=1&gt;危険', 'https://e.com/x') + item('悪い', 'javascript:alert(1)')) };
    if (url.includes('azure.microsoft.com')) return { info: '302 http://169.254.169.254/latest' };
    if (url.includes('qiita.com/tags/Linux')) return { body: '<!DOCTYPE x [<!ENTITY a SYSTEM "file:///etc/passwd">]><rss/>' };
    return { body: rss('') };
  };

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, locale: 'ja-JP' });
  const page = await ctx.newPage();
  const errors = [];
  if (process.env.DEBUG) page.on('console', (m) => console.log('  console:', m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.exposeFunction('hostRun', async (cmd, args) => {
    calls.push([cmd, ...args]);
    const url = args[args.indexOf('--url') + 1];
    if (!live) {
      const r = respond(url);
      if (r.body !== undefined) await fs.writeFile(args[args.indexOf('-o') + 1], r.body);
      return { code: r.code ?? 0, out: r.info ?? '200 ', err: r.err ?? '' };
    }
    return new Promise((ok) => { const c = spawn('curl', args); let out = ''; let err = ''; c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; }); c.on('close', (code) => ok({ code, out, err })); });
  });
  const inTmp = (p) => { assert.ok(p.startsWith(tmp + path.sep), p); return p; };
  await page.exposeFunction('hostFs', async (op, p) => {
    inTmp(p);
    if (op === 'mkdir') await fs.mkdir(p, { recursive: true });
    if (op === 'rm') await fs.rm(p, { recursive: true, force: true });
    if (op === 'stat') return { size: (await fs.stat(p)).size };
    if (op === 'readFile') return fs.readFile(p, 'utf8');
  });
  // 端末どうしで共有される保存場所のまね
  const stored = new Map();
  const listeners = [];
  const setDoc = (p, v) => {
    assert.ok(Buffer.byteLength(JSON.stringify(v)) <= 256 * 1024, '1件の上限を超えた');
    stored.set(p, v);
    for (const l of listeners) l.evaluate(([q, w]) => window.dbChanged?.(q, w), [p, v]).catch(() => {});
  };
  await ctx.exposeFunction('dbSet', setDoc);
  await ctx.exposeFunction('dbGet', (p) => stored.get(p) ?? null);
  const dbMock = () => {
    const snap = (v) => ({ exists: !!v, data: () => v ?? undefined, metadata: { fromCache: false } });
    const subs = [];
    window.dbChanged = (p, v) => subs.forEach(([q, f]) => q === p && f(snap(v)));
    window.fakeDb = { doc: (p) => ({ set: (v) => window.dbSet(p, v), get: async () => snap(await window.dbGet(p)), onSnapshot: (f) => { subs.push([p, f]); window.dbGet(p).then((v) => f(snap(v))); return () => {}; } }) };
  };
  await ctx.addInitScript(dbMock);
  await page.addInitScript((tmpdir) => {
    window.permission = sessionStorage.permission ?? 'prompt';
    const spawnFn = (cmd, args) => {
      const on = {};
      const child = { stdout: { on: (_, f) => { on.out = f; } }, stderr: { on: (_, f) => { on.err = f; } }, on: (e, f) => { on[e] = f; } };
      window.hostRun(cmd, args).then((r) => { if (r.out) on.out(r.out); if (r.err) on.err(r.err); on.close(r.code, null); });
      return child;
    };
    const f = (op) => (p) => window.hostFs(op, p);
    window.claude = { use: async (n) => (n === 'db' ? window.fakeDb : n !== 'desktop' ? null : {
      install: { state: async () => 'installed' },
      permissions: { state: async () => window.permission, request: async () => { window.permission = sessionStorage.permission = 'granted'; }, manage: async () => {} },
      fs: { mkdir: f('mkdir'), rm: f('rm'), stat: f('stat'), readFile: f('readFile') },
      childProcess: { spawn: spawnFn }, os: { platform: async () => 'darwin', tmpdir: async () => tmpdir },
      app: { dock: { setIcon: async (u) => { window.icon = u; } } }, window: { setOptions: async () => {} },
    }) };
  }, tmp);
  const old = { updated: new Date(Date.now() - 36e5).toISOString(), failed: [], articles: Array.from({ length: 60 }, (_, i) => ({ title: `前からあるAWSの記事 その${i}`, link: `https://e.com/${i}`, date: new Date(Date.now() - 36e5 * (i + 1)).toISOString(), source: '前', summary: '' })) };
  const html = await buildSingle(old);
  await ctx.route('https://app.test/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  const idle = () => page.waitForFunction(() => /自動更新しています|できませんでした/.test(document.getElementById('auto-text').textContent), null, { timeout: 180000 });

  try {
    await page.goto('https://app.test/');
    await step('許可する前は何も実行せず、説明とボタンを出す', async () => {
      await page.getByText('自動更新を始める').click({ trial: true });
      assert.equal(calls.length, 0);
      assert.match(await page.evaluate(() => window.icon), /^data:image\/png/);
    });
    await step('許可すると取得し、前の記事に足して表示する', async () => {
      await page.getByText('自動更新を始める').click(); await idle();
      const n = Number((await page.textContent('#heading')).match(/(\d+)件/)[1]);
      if (live) { console.log(`  本物の配信元: ${n}件 / ${await page.textContent('#failed')}`); assert.ok(n > 800); return; }
      assert.equal(n, 62);
      assert.ok((await page.textContent('#list')).includes('S3 & Lambda 更新1'));
      assert.equal(await page.evaluate(() => window.hacked), undefined);
    });
    await step('curlは固定の引数で、https・許可済みの配信元だけに接続する', async () => {
      const { ALLOWED_HOSTS } = await import('../public/sources.js');
      for (const c of calls) {
        assert.equal(c[0], '/usr/bin/curl'); assert.equal(c[1], '-q'); assert.equal(c[2], '--globoff'); assert.ok(c.includes('=https'));
        assert.ok(ALLOWED_HOSTS.has(new URL(c[c.indexOf('--url') + 1]).hostname));
      }
    });
    await step('iPhoneの画面にも届き、更新があれば自動で変わる', async () => {
      const iphone = await browser.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, locale: 'ja-JP' });
      await iphone.exposeFunction('dbSet', () => assert.fail('iPhoneからは書き込まない'));
      await iphone.exposeFunction('dbGet', (p) => stored.get(p) ?? null);
      await iphone.addInitScript(dbMock);
      await iphone.addInitScript(() => { window.claude = { use: async (n) => (n === 'db' ? window.fakeDb : { install: { state: async () => 'unavailable' } }) }; });
      await iphone.route('https://app.test/', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
      const phone = await iphone.newPage();
      phone.on('pageerror', (e) => errors.push(e.message));
      await phone.goto('https://app.test/');
      const parts = stored.get('news/meta').parts;
      if (live) { await phone.waitForFunction(() => Number(document.getElementById('heading').textContent.match(/(\d+)件/)[1]) > 800); console.log(`  iPhone: ${await phone.textContent('#heading')} (${parts}個に分割)`); await iphone.close(); return; }
      await phone.waitForFunction(() => document.getElementById('list').textContent.includes('S3 & Lambda 更新1'));
      assert.ok(await phone.locator('#auto').isHidden());
      listeners.push(phone);
      const next = JSON.parse(JSON.stringify([stored.get('news/meta'), stored.get('news/p0')]));
      const id = new Date(Date.now() + 1000).toISOString();
      next[1].id = next[0].id = next[0].updated = id;
      next[1].articles.unshift({ title: 'Macから届いた新着', link: 'https://e.com/new', date: id, source: 's', summary: '' }, { title: '悪いリンク', link: 'javascript:1', date: id, source: 's' });
      setDoc('news/p0', next[1]); setDoc('news/meta', next[0]);
      await phone.waitForFunction(() => document.getElementById('list').textContent.includes('Macから届いた新着'));
      assert.ok(!(await phone.textContent('#list')).includes('悪いリンク'));
      listeners.pop(); await iphone.close();
    });
    await step('一時ファイルを残さない', async () => assert.deepEqual(await fs.readdir(tmp), []));
    if (live) return;
    await step('内部への転送と、DTD入りのXMLは失敗として扱う', async () => {
      const t = await page.textContent('#failed');
      assert.match(t, /Azure ブログ/); assert.match(t, /Qiita\(Linux\)/);
    });
    await step('読んでいる途中は一覧を動かさず、ボタンで新着を出す', async () => {
      round = 2; await page.evaluate(() => scrollTo(0, 1500));
      await page.evaluate(() => document.getElementById('auto-button').click()); await idle();
      assert.equal(await page.textContent('#fresh'), '新しい記事 1件を表示');
      assert.ok(!(await page.textContent('#list')).includes('更新2'));
      await page.click('#fresh'); assert.ok((await page.textContent('#list')).includes('更新2'));
      assert.ok(await page.locator('#fresh').isHidden());
    });
    await step('開き直すと、前回取得した記事から始まる', async () => {
      const before = calls.length;
      await page.reload(); await idle();
      assert.ok((await page.textContent('#list')).includes('更新2'));
      assert.equal(calls.length, before, '5分以内なら取り直さない');
    });
    await step('30分たつと自動で取りに行く', async () => {
      round = 3;
      const p2 = await page.evaluate(() => { const real = Date.now; Date.now = () => real() + 31 * 60000; document.dispatchEvent(new Event('visibilitychange')); return true; });
      assert.ok(p2); await page.waitForFunction(() => document.getElementById('list').textContent.includes('更新3'));
    });
    await step('接続できないときは知らせ、記事は残す', async () => {
      offline = true; await page.click('#auto-button'); await page.waitForFunction(() => /できませんでした/.test(document.getElementById('auto-text').textContent));
      assert.ok((await page.textContent('#list')).includes('更新3'));
    });
    await step('Node.jsとブラウザで同じ読み取り結果になる', async () => {
      const xml = [rss(item('a &amp; b &lt;b&gt;c&lt;/b&gt;', 'https://e.com/?a=1&amp;b=2', '<description><![CDATA[<i>x</i> &amp; y]]></description>')),
        '<feed xmlns="http://www.w3.org/2005/Atom"><entry><title type="html">T &amp;amp; U</title><link rel="self" href="https://e.com/s"/><link href="https://e.com/a?x=1&amp;y=2"/><updated>2026-12-28T00:00:00Z</updated><content type="html">&lt;p&gt;c&lt;/p&gt;</content></entry></feed>'];
      const js = (await fs.readFile(path.join(__dirname, '../public/desktop.js'), 'utf8')).replace(/^import .*$/gm, '').replace(/^export /gm, '');
      const feed = (await fs.readFile(path.join(__dirname, '../public/feed.js'), 'utf8')).replace(/^export /gm, '');
      for (const x of xml) {
        const got = await page.evaluate(([code, xmlText]) => new Function(`${code}; return (x) => parseWith(domToObject, x, { name: 'S' });`)()(xmlText), [`${feed}\n${js}`, x]);
        assert.equal(got.length, 1); assert.deepEqual(got, parseFeed(x, { name: 'S' }));
      }
    });
    for (const [w, h] of [[1000, 700], [1180, 820], [1920, 1080], [700, 800]]) {
      await step(`${w}×${h}の窓で横にはみ出さない`, async () => {
        await page.setViewportSize({ width: w, height: h });
        await page.locator('#groups button').filter({ hasText: 'クラウド' }).click();
        if ((await page.textContent('#topics')) === '') await page.locator('#genres button').first().click();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && b.offsetHeight < 44).length);
        assert.equal(small, 0);
      });
    }
    assert.deepEqual(errors, []); console.log('✓ 画面のエラーなし');
  } finally { await browser.close(); await fs.rm(tmp, { recursive: true, force: true }); }
})().catch((e) => { console.error(e); process.exit(1); });
