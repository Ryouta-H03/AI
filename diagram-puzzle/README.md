# 構成図パズル

お題に合うクラウドの部品を選び、図の空欄に置いて構成図を完成させるパズルです。

| Mac | iPhone |
|---|---|
| <img src="docs/mac.png" alt="Macの画面。左に青い図面、右に木の札のような部品" width="560"> | <img src="docs/iphone.png" alt="iPhoneの画面。お題の一覧" width="200"> |

## 使い方

1. お題を選び、困りごとを読む
2. 部品を押すと、光っている空欄に入る。空欄を押すと、入れる場所を選べる
3. 「答え合わせ」を押すと、選んだ理由と、まちがえた理由が出る
4. 全部合うと、その構成で気をつけたい「落とし穴」が読める

お題は8問です(やさしい2問、ふつう3問、むずかしい3問)。右上で、部品の名前をAWSとAzureで切り替えられます。

## 知っておくこと

- 正解は「このお題なら、まず選びたい形」の1つです。実際の設計では、別の形も選ばれます
- お題と説明はClaudeが書きました。サービス名は2026年12月に確かめたものです
- 解いた記録は端末に残ります。Claudeのページとして開いたときは、本人のMacとiPhoneでそろいます

---

## 開発する人向け

Node.js 22以上が必要です。追加のライブラリはありません。

| コマンド | 内容 |
|---|---|
| `npm start` | http://localhost:8080 で開く |
| `npm test` | お題の書きまちがい、答え合わせ、記録のテスト |
| `npm run test:e2e` | 全部のお題をAWSとAzureで解くテスト(playwright が必要) |
| `npm run build:single` | 1つのHTML(`dist/puzzle.html`)にまとめる |

| ファイル | 役割 |
|---|---|
| `public/puzzles.js` | 部品とお題。**お題を足すときはここ**(書き方はファイルの中に説明あり) |
| `public/board.js` | 図の線と矢印 |
| `public/store.js` | 記録の保存 |
| `public/app.js`、`index.html`、`style.css` | 画面 |

### Claudeのページとして置く

`dist/puzzle.html` をArtifactとして置き、次の機能を宣言します。`clears` は本人だけが読み書きできます。

```json
{ "db": { "rules": [{ "path": "clears", "read": "owner", "write": "owner" }] } }
```
