# サブネットの間取り

VPCやVNetを「家」、サブネットを「部屋」に見立てて、IPアドレスの割り当てを間取り図で考える道具です。部屋の広さは、アドレスの数に比例します。

| Mac | iPhone |
|---|---|
| <img src="docs/mac.png" alt="Macの画面。左に間取り図、右に選んだ部屋の説明" width="560"> | <img src="docs/iphone.png" alt="iPhoneの画面。入力の下に間取り図が出る" width="200"> |

## 使い方

1. 上のボタンで、AWSかAzureを選ぶ
2. 家の範囲を決める(はじめは `10.0.0.0/16`)
3. 部屋の名前と、つなぐ台数を入れて「足す」を押す。台数が入る、いちばん小さい範囲が割り当てられる
4. 部屋を押すと、つなげる番号と、クラウドが使う5つの番号がわかる
5. 「表をコピー」で、表計算ソフトなどに貼れる

## 知っておくこと

- 部屋は、大きい順にすき間なく並べます。**足したり消したりすると番号が変わるので、作る前の計画に使ってください**
- 台数は、増える分も入れて決めてください。もう動いているサブネットの範囲は、簡単には変えられません
- 家の範囲は、社内用の番号(10.0.0.0/8、172.16.0.0/12、192.168.0.0/16)だけを使えます。大きさは、AWSが/16から/28、Azureは/8から/29です。Azureの/8は、このアプリで決めた上限です
- 使えない5つの番号と、いちばん小さい範囲(AWSは/28、Azureは/29)は、公式の説明で確かめました(2026年12月)。[AWS](https://docs.aws.amazon.com/vpc/latest/userguide/subnet-sizing.html)、[Azure](https://learn.microsoft.com/azure/virtual-network/virtual-networks-faq)
- IPv6と、専用の決まりがあるサブネット(AzureのGatewaySubnetなど)には対応していません
- 計画は1つだけ持てます。Claudeのページでは本人だけが読める場所に保存され、MacとiPhoneの両方で見られます。Claudeの外で開いたときは端末に残ります

---

## 開発する人向け

Node.js 22以上が必要です。追加のライブラリはありません。

| コマンド | 内容 |
|---|---|
| `npm start` | http://localhost:8080 で開く |
| `npm test` | 割り当てのテスト(400通りの組み合わせで、重なりとはみ出しがないか) |
| `npm run test:e2e` | ブラウザで操作するテスト(playwright が必要) |
| `npm run build:single` | 1つのHTML(`dist/rooms.html`)にまとめる |

| ファイル | 役割 |
|---|---|
| `public/subnet.js` | 割り当てと、間取り図の計算 |
| `public/notes.js` | 計画の保存 |
| `public/app.js`、`index.html`、`style.css` | 画面 |

### Claudeのページとして置く

`dist/rooms.html` をArtifactとして置き、次の機能を宣言します。`plans` は本人だけが読み書きできます。

```json
{ "db": { "rules": [{ "path": "plans", "read": "owner", "write": "owner" }] } }
```
