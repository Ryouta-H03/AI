# こまかいニュース

「IT」よりも細かく、AWS・Azure・Claude・脆弱性といったジャンルで読めるニュースアプリです。

- **3段階のジャンル**: 例)クラウド › AWS › ストレージ
- **マイジャンル**: 含む言葉・除く言葉を決めて、自分のジャンルを作れます
- 検索、保存、既読、未読だけの表示、暗い画面に対応

## 動かし方(Node.js 22以上)

```sh
cd news-app
npm ci
npm run fetch    # ニュースを取得(public/data/news.json)
npm start        # http://localhost:8080 を開く
```

| コマンド | 内容 |
|---|---|
| `npm test` | 分類・取得処理のテスト |
| `npm run test:e2e` | スマホの大きさのブラウザで操作するテスト(playwright が必要) |
| `npm run test:desktop` | デスクトップアプリとしての動きと、iPhoneへの反映のテスト(playwright と curl が必要) |
| `npm run build:single` | 今のニュースごと1つのHTMLにまとめる(`dist/news.html`) |
| `npm run fetch:public` | 公開サイト用の取得(Googleニュースを除く) |

## ジャンルや配信元を変える

- ジャンルと言葉: `public/genres.js`
- 配信元: `public/sources.js`(新しいサーバーは `ALLOWED_HOSTS` にも追加)

見出しに言葉が1回、または本文に2回以上出た記事を、そのジャンルに入れます。言葉による判定なので、取りこぼしや誤りはあります。

## Macのアプリと自動更新(非公開のまま使う方法)

`npm run build:single` で作ったHTMLをClaudeのArtifactとして置き、Claudeのデスクトップアプリから「アプリとしてインストール」すると、独立したアプリになります。

- アプリを開いている間、30分ごとにMacから直接ニュースを取得します(`public/desktop.js`)。前回の更新から時間がたっていれば、開いた直後にも取得します
- 取得した記事は本人だけが読み書きできる保存場所に置き、iPhoneで開いた同じページにも届きます(`public/sync.js`)
- 初回に「フルアクセス」の許可が必要です。使うのはmacOS付属の `curl` と一時フォルダだけで、接続先は `ALLOWED_HOSTS` に限ります

## GitHub Pagesでの公開(使う場合だけ)

`.github/workflows/news-app.yml` は、mainに入ったあと3時間ごとにニュースを取得し、GitHub Pagesに公開します。
リポジトリの Settings › Pages › Source で「GitHub Actions」を選ぶまでは、何も公開しません。

Googleニュースの配信は「個人のフィードリーダーでの非商用利用」に限られています。そのため公開サイトには含めず、手元での利用だけにしています。

## 安全のための作り

- サーバー・ログイン・APIキーなし。保存や既読、マイジャンルは端末のブラウザ内だけに残ります
- 記事の文字はHTMLとして扱わず、リンクは `https` だけ。CSPで外部スクリプトも禁止
- 取得は許可した配信元だけ(転送先も確認)。時間と大きさに上限があり、DTDを含むXMLは拒否
