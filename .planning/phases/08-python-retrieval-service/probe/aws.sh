#!/usr/bin/env bash
# Plan 08-18: AWS Lambda probe in eu-west-1. Usage: bash aws.sh up | run | down
# Needs: aws CLI v2 logged in, python3, PROBE_TARGETS exported (comma-separated https Supabase REST roots).
set -euo pipefail
cd "$(dirname "$0")"
R=eu-west-1; F=rag-latency-probe; ROLE=rag-latency-probe-lambda
case "${1:-}" in
up)
  : "${PROBE_TARGETS:?export PROBE_TARGETS first}"
  ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
  aws iam create-role --role-name $ROLE --assume-role-policy-document \
    '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
  aws iam attach-role-policy --role-name $ROLE --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
  rm -rf build && mkdir build && cp lambda-index.cjs build/index.js && cp probe-core.cjs build/
  (cd build && python3 -m zipfile -c ../probe.zip index.js probe-core.cjs)
  python3 -c 'import json,os;print(json.dumps({"Variables":{"PROBE_TARGETS":os.environ["PROBE_TARGETS"]}}))' > build/env.json
  for i in 1 2 3 4 5 6; do
    if aws lambda create-function --region $R --function-name $F --runtime nodejs22.x --handler index.handler \
      --role arn:aws:iam::$ACCOUNT:role/$ROLE --zip-file fileb://probe.zip --memory-size 512 --timeout 120 \
      --environment file://build/env.json >/dev/null 2>build/err.txt; then break; fi
    echo "waiting for the IAM role ($i)"; sleep 10
  done
  aws lambda wait function-active-v2 --region $R --function-name $F
  URL=$(aws lambda create-function-url-config --region $R --function-name $F --auth-type NONE --query FunctionUrl --output text)
  aws lambda add-permission --region $R --function-name $F --statement-id url-public --action lambda:InvokeFunctionUrl \
    --principal '*' --function-url-auth-type NONE >/dev/null
  aws lambda add-permission --region $R --function-name $F --statement-id url-invoke --action lambda:InvokeFunction \
    --principal '*' --invoked-via-function-url >/dev/null 2>&1 || true
  sleep 5
  echo "health: $(curl -s -o /dev/null -w '%{http_code}' "${URL}health")"
  echo "LAMBDA_URL=${URL}health"
  ;;
update)
  : "${PROBE_TARGETS:?export PROBE_TARGETS first}"
  rm -rf build && mkdir build && cp lambda-index.cjs build/index.js && cp probe-core.cjs build/
  (cd build && python3 -m zipfile -c ../probe.zip index.js probe-core.cjs)
  python3 -c 'import json,os;print(json.dumps({"Variables":{"PROBE_TARGETS":os.environ["PROBE_TARGETS"]}}))' > build/env.json
  aws lambda update-function-code --region $R --function-name $F --zip-file fileb://probe.zip >/dev/null
  aws lambda wait function-updated-v2 --region $R --function-name $F
  aws lambda update-function-configuration --region $R --function-name $F --environment file://build/env.json >/dev/null
  aws lambda wait function-updated-v2 --region $R --function-name $F
  echo updated
  ;;
run)
  mkdir -p build
  for i in 1 2; do
    aws lambda invoke --region $R --function-name $F --cli-read-timeout 180 --payload '{}' \
      --cli-binary-format raw-in-base64-out build/out.json >/dev/null
    echo "run $i: $(cat build/out.json)"
  done
  ;;
down)
  aws lambda delete-function-url-config --region $R --function-name $F 2>/dev/null || true
  aws lambda delete-function --region $R --function-name $F 2>/dev/null || true
  aws logs delete-log-group --region $R --log-group-name /aws/lambda/$F 2>/dev/null || true
  aws iam detach-role-policy --role-name $ROLE --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole 2>/dev/null || true
  aws iam delete-role --role-name $ROLE 2>/dev/null || true
  rm -rf build probe.zip
  echo "functions left: $(aws lambda list-functions --region $R --query "length(Functions[?FunctionName=='$F'])" --output text)"
  echo "role left: $(aws iam get-role --role-name $ROLE >/dev/null 2>&1 && echo yes || echo no)"
  ;;
*) echo "usage: bash aws.sh up | update | run | down"; exit 2;;
esac
