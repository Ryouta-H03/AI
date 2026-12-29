# おしゃべりモコ(AWS版)

ブラウザとGemini Liveが音声を直接やり取りする。AWSはページの配信と、使い捨てトークンの発行だけを受け持つ。

- 手元で試す: `python local.py`(Python 3.9以上)
- 公開・更新: AWS CloudShellで `bash deploy.sh`(キーの入れ直しは `bash deploy.sh --key`)
- 削除: `bash destroy.sh`

| 変えたいもの | 場所 |
|---|---|
| 性格・話し方 | `server/persona.txt` を書き換えて `bash deploy.sh`(反映まで最大5分) |
| 話し終わりと見なす無音の長さ(標準500ミリ秒) | `SILENCE_MS=700 bash deploy.sh` |
| モデル | `MODEL=gemini-live-1 bash deploy.sh` |
| 見た目 | `web/creature.js` |

無料で使い続ける条件: APIキーを作ったGoogleのプロジェクトで課金を有効にしないこと。
APIキーはSSMパラメータストアに暗号化して保存され、ブラウザには渡らない。
