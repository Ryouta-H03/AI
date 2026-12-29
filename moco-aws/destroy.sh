#!/usr/bin/env bash
# deploy.sh で作ったものをすべて消す
set -euo pipefail
STACK=${STACK:-moco}; export AWS_REGION=${MOCO_REGION:-ap-northeast-1} AWS_DEFAULT_REGION=${MOCO_REGION:-ap-northeast-1} AWS_PAGER=""
read -rp "スタック $STACK($AWS_REGION)と保存したキーを消します。よければ「$STACK」と入力: " A; [ "$A" = "$STACK" ] || { echo "中止しました"; exit 1; }
BUCKET=$(aws cloudformation describe-stacks --stack-name "$STACK" --query "Stacks[0].Outputs[?OutputKey=='Bucket'].OutputValue" --output text)
[ -n "$BUCKET" ] && [ "$BUCKET" != None ] && aws s3 rm "s3://$BUCKET" --recursive --only-show-errors
aws cloudformation delete-stack --stack-name "$STACK"; echo "削除中(5分ほど)..."; aws cloudformation wait stack-delete-complete --stack-name "$STACK"
aws ssm delete-parameters --names /$STACK/gemini-api-key /$STACK/passphrase /$STACK/persona >/dev/null; echo "すべて消しました"
