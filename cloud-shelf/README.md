# クラウドの本棚

AWSとAzureの似たサービスを、くらべて覚えるクイズアプリです。覚えるほど、本棚の本に色がつきます。
ログインもAPIキーもいりません。

| Mac | iPhone |
|---|---|
| <img src="docs/mac.png" alt="Macの画面。木の本棚に、色のついた本が並ぶ" width="560"> | <img src="docs/iphone.png" alt="iPhoneの画面。上に開始ボタン、下に本棚" width="220"> |

※途中まで覚えた状態の見本です。

## できること

- **1回10問の4択クイズ**: 答えるとすぐ、2つのサービスのちがいが出ます
- **忘れたころに復習**: 正解すると1日後、3日後、7日後…と間をあけて出題。間違えた本は、その回の最後にもう一度出ます
- **棚ごとに勉強**: 棚の名前を押すと、その分野だけが出ます
- **対応表**: 「S3」「ロードバランサー」などの言葉で探せます

本は55冊(55組)あります。3回続けて予定どおりに正解すると「覚えた」になります。

## 知っておくこと

- 対応は「いちばん近いもの」で、まったく同じサービスではありません
- 対応は[Microsoftの公式の比較](https://learn.microsoft.com/en-us/azure/architecture/aws-professional/)をもとに、2026年12月に確かめました。名前や機能はよく変わります
- 記録は端末のブラウザに残ります。Claudeのページとして開いたときは、本人のMacとiPhoneで記録がそろいます

---

## 開発する人向け

Node.js 22以上が必要です。追加のライブラリはありません。

```sh
cd cloud-shelf
npm start        # http://localhost:8080 を開く
```

| コマンド | 内容 |
|---|---|
| `npm test` | 本の一覧、出題、記録のテスト |
| `npm run test:e2e` | ブラウザで操作するテスト(playwright が必要) |
| `npm run build:single` | 1つのHTML(`dist/shelf.html`)にまとめる |

| ファイル | 役割 |
|---|---|
| `public/services.js` | 本の一覧。**サービスを足す・直すときはここ** |
| `public/quiz.js` | 出題と、覚え具合の計算 |
| `public/store.js` | 記録の保存と、端末どうしの合体 |
| `public/app.js`、`index.html`、`style.css` | 画面 |

### Claudeのページとして置く

`dist/shelf.html` をArtifactとして置き、次の機能を宣言します。`progress` は本人だけが読み書きできます。

```json
{ "db": { "rules": [{ "path": "progress", "read": "owner", "write": "owner" }] } }
```
