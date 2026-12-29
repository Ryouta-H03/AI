#!/usr/bin/env bash
# モコをAWSに公開・更新する。AWS CloudShellで実行: bash deploy.sh   (キーを入れ直す: bash deploy.sh --key)
set -euo pipefail
cd "$(dirname "$0")"
STACK=${STACK:-moco}; P=/$STACK; export AWS_REGION=${MOCO_REGION:-ap-northeast-1} AWS_DEFAULT_REGION=${MOCO_REGION:-ap-northeast-1} AWS_PAGER=""
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
echo "公開先: アカウント $ACCOUNT / $AWS_REGION / スタック $STACK"
has(){ local o; o=$(aws ssm get-parameters --names "$1" --query 'length(Parameters)' --output text); [ "$o" = 1 ]; }
B=$(mktemp -d); chmod 700 "$B"; trap 'rm -rf "$B"' EXIT
# 値はコマンドの引数に出さず、自分だけが読める一時ファイルで渡してすぐ消す
put(){ python3 -c 'import json,sys;print(json.dumps({"Name":sys.argv[1],"Type":sys.argv[2],"Value":sys.stdin.read().strip(),"Overwrite":True}))' "$1" "$2" >"$B/p.json"; aws ssm put-parameter --cli-input-json "file://$B/p.json" >/dev/null; rm -f "$B/p.json"; }

if [ "${1:-}" = --key ] || ! has $P/gemini-api-key; then
  read -rsp "GeminiのAPIキーを貼り付けてEnter(画面には出ません): " KEY; echo
  printf %s "$KEY" | python3 server/checkkey.py
  printf %s "$KEY" | put $P/gemini-api-key SecureString; unset KEY
fi
has $P/passphrase || python3 -c 'import secrets;print("m"+secrets.token_urlsafe(12))' | put $P/passphrase SecureString
put $P/persona String < server/persona.txt

python3 - "$B/template.yaml" <<'PY'
import sys
code="".join("          "+l if l.strip() else l for l in open("server/index.py",encoding="utf-8").read().splitlines(True))
open(sys.argv[1],"w",encoding="utf-8").write(open("template.yaml",encoding="utf-8").read().replace("__CODE__","|\n"+code))
PY
echo "AWSの設定を作成中(初回は5分ほど)..."
aws cloudformation deploy --stack-name "$STACK" --template-file "$B/template.yaml" --capabilities CAPABILITY_IAM --parameter-overrides Prefix=$P ${MODEL:+Model=$MODEL} ${SILENCE_MS:+SilenceMs=$SILENCE_MS} --no-fail-on-empty-changeset
out(){ aws cloudformation describe-stacks --stack-name "$STACK" --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text; }
aws s3 sync web/ "s3://$(out Bucket)/" --delete --cache-control "max-age=300" --only-show-errors
aws cloudfront create-invalidation --distribution-id "$(out Distribution)" --paths '/*' >/dev/null
WORD=$(aws ssm get-parameter --name $P/passphrase --with-decryption --query Parameter.Value --output text)
echo; echo "できました。次のリンクを開いてください(合言葉入りなので、人に見せないでください):"; echo "  $(out Url)/#k=$WORD"
