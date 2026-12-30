# いつ動く?

日本時間で予定を選ぶだけで、cronの式を作る道具です。日本とUTCの2つの掛け時計で、9時間のずれと、曜日や日付のずれが見えます。

| Mac | iPhone |
|---|---|
| <img src="docs/mac.png" alt="Macの画面。左に2つの掛け時計、右にcronの式が並ぶ" width="560"> | <img src="docs/iphone.png" alt="iPhoneの画面。予定を選ぶ所の下に、2つの掛け時計が出る" width="200"> |

## 使い方

1. くり返し方(毎日、曜日で、毎月、時間ごと、分ごと)と時刻を、日本時間で選ぶ
2. 動かす所に合う式を「コピー」する
3. 「次に動く5回」で、思った日時になっているかを確かめる

## 作れる式

| 動かす所 | 時計 |
|---|---|
| EventBridge Scheduler(AWS) | 日本時間(時間帯に `Asia/Tokyo` を選ぶ) |
| EventBridge ルール(AWS) | UTC |
| Azure Functions | UTC(はじめの設定) |
| Linuxのcron | UTC、日本時間の両方 |

## 知っておくこと

- **書けない予定は、式を出さずに理由を出します。** たとえば「毎月1日の8時」は、UTCでは前の月の末日になるため、cronやAzure Functionsでは書けません
- 毎月の29日、30日、31日は選べません。その日がない月があるためです。代わりに「月末」が選べます
- 書き方の決まりは、AWSとMicrosoftの公式の説明で確かめました(2026年12月)。[ルール](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-scheduled-rule-pattern.html)、[Scheduler](https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html)、[Azure Functions](https://learn.microsoft.com/azure/azure-functions/functions-bindings-timer)
- 選んだ内容は保存しません

---

## 開発する人向け

Node.js 22以上が必要です。追加のライブラリはありません。

| コマンド | 内容 |
|---|---|
| `npm start` | http://localhost:8080 で開く |
| `npm test` | 作った式を別の読み取り機で読み、本当にその日時に動くかを確かめるテスト |
| `npm run test:e2e` | ブラウザで操作するテスト(playwright が必要) |
| `npm run build:single` | 1つのHTML(`dist/when.html`)にまとめる |

| ファイル | 役割 |
|---|---|
| `public/cron.js` | 式を作る計算と、次に動く日時 |
| `public/app.js`、`index.html`、`style.css` | 画面 |

### Claudeのページとして置く

`dist/when.html` をArtifactとして置きます。宣言する機能はありません。
