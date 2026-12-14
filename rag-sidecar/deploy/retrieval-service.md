# Python retrieval service on AWS Lambda (plan 08-29, stage 5)

Runbook for the Python retrieval service (`POST /v1/retrieve`) on the host the owner chose in plan 08-18: **AWS Lambda, on demand, with a Function URL, region eu-west-1 (Europe, Ireland)**, next to Vercel `dub1` and the Supabase eu-west-1 pooler. Every value here is a placeholder (`<ACCOUNT>`, `<FUNCTION_URL>`); never write a real key, secret or account id into this file.

Every step that creates a resource, sets a secret or changes a Vercel variable runs only after the owner approves it at the matching checkpoint of plan 08-29 (D-25, D-29). After this runbook `RAG_RETRIEVAL_RUNTIME` is still `ts` everywhere: the service exists and is configured, and no user request reaches it.

## What is deployed

| Item | Value |
| --- | --- |
| Image | the slim `runtime` target of `rag-sidecar/Dockerfile` (no Docling, no model weights), plus the AWS Lambda Web Adapter extension (`deploy/lambda.Dockerfile`) |
| Function | `myrag-retrieval`, package type Image, architecture x86_64, memory 1024 MB, timeout 30 s, ephemeral storage 512 MB |
| Endpoint | one Function URL, auth type `NONE` (HTTPS only); every route except `/health` and `/ready` requires the `x-sidecar-secret` header, and `/v1/retrieve` also requires the 60-second retrieve token |
| Instances | on demand, scale to zero; reserved concurrency 5 when the account's concurrency limit allows it (it caps cost and load) |
| Image registry | private ECR repository `myrag-retrieval` in eu-west-1 |
| Logs | CloudWatch log group `/aws/lambda/myrag-retrieval`; the sidecar logs no headers, tokens or secrets |

Cold starts: on-demand Lambda pauses after idle time, so stage 5 (plan 08-30) reports cold and warm requests separately or keeps the function warm. The app falls back to TS v2 on any failed or slow hop (timeout at 80% of the search stage timeout), so a cold start never changes an answer.

Cost (D-29): expected $0 a month inside the AWS free tier (Lambda: 1M requests and 400,000 GB-s a month; Function URL: no charge; CloudWatch Logs: 5 GB ingestion). ECR storage is the only item outside a permanent free tier: about $0.10 per GB-month, under $0.05 a month for one slim image (free for 12 months on new accounts up to 500 MB-month). Ceiling (owner, 2026-12-14, set at the 08-29 checkpoint): **$1 a month** for this service (Lambda, Function URL, ECR, CloudWatch Logs together). Guard it with a free AWS Budgets cost budget of $1 a month, alert at 50% actual and 100% forecast, created by the owner in the Billing console after sign-in; if the bill or forecast passes $1, stop the measurement and run Teardown before paying more. The 08-18 rule still holds: free options first, ask before paying.

## Prerequisites (owner)

- AWS CLI v2.43 or later (needed for `--invoked-via-function-url`; older CLIs fail silently, finding of 08-18), Docker with buildx.
- Signed in to the AWS account used in 08-18: `aws sso login` or `aws configure`, then `aws sts get-caller-identity --query Account --output text`.
- Run the commands from the repository root on the owner's machine (WSL works; the 08-18 probe ran there).

## Build

```bash
R=eu-west-1; F=myrag-retrieval
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REPO=$ACCOUNT.dkr.ecr.$R.amazonaws.com/$F
TAG=$(git rev-parse --short=12 HEAD)

docker buildx build --platform linux/amd64 --target runtime -t rag-sidecar:runtime --load rag-sidecar
docker buildx build --platform linux/amd64 --provenance=false -f rag-sidecar/deploy/lambda.Dockerfile \
  -t $REPO:$TAG --load rag-sidecar/deploy
```

`--provenance=false` keeps a single-platform manifest, which Lambda requires. The image is built from the committed `uv.lock`; no package is added. Record the adapter digest for the summary: `docker buildx imagetools inspect public.ecr.aws/awsguru/aws-lambda-adapter:0.9.1 --format '{{json .Manifest.Digest}}'`.

Local smoke check before pushing (no secret needed): `docker run --rm -p 8000:8000 rag-sidecar:runtime`, then `curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/health` prints 200 and `curl -s -o /dev/null -w '%{http_code}\n' -X POST http://127.0.0.1:8000/v1/retrieve` prints 401 (or 503 while no secret is set, which the middleware reports as not configured).

## Deploy

```bash
aws ecr create-repository --region $R --repository-name $F --image-scanning-configuration scanOnPush=true \
  --image-tag-mutability IMMUTABLE >/dev/null
aws ecr get-login-password --region $R | docker login --username AWS --password-stdin $ACCOUNT.dkr.ecr.$R.amazonaws.com
docker push $REPO:$TAG

aws iam create-role --role-name $F-lambda --assume-role-policy-document \
  '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
aws iam attach-role-policy --role-name $F-lambda --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
sleep 10   # role propagation

aws lambda create-function --region $R --function-name $F --package-type Image --code ImageUri=$REPO:$TAG \
  --role arn:aws:iam::$ACCOUNT:role/$F-lambda --architectures x86_64 --memory-size 1024 --timeout 30 \
  --query FunctionArn --output text
aws lambda wait function-active-v2 --region $R --function-name $F
aws lambda put-function-concurrency --region $R --function-name $F --reserved-concurrent-executions 5 || \
  echo "reserved concurrency skipped: account limit too low"

URL=$(aws lambda create-function-url-config --region $R --function-name $F --auth-type NONE --query FunctionUrl --output text)
aws lambda add-permission --region $R --function-name $F --statement-id url-public --action lambda:InvokeFunctionUrl \
  --principal '*' --function-url-auth-type NONE >/dev/null
aws lambda add-permission --region $R --function-name $F --statement-id url-invoke --action lambda:InvokeFunction \
  --principal '*' --invoked-via-function-url >/dev/null
echo "FUNCTION_URL=$URL"
```

The function is created with no environment variables: no secret ever appears on a command line. If either `add-permission` call fails, stop: the URL answers 403 to everyone (fail loudly, finding of 08-18).

Code update later: build with a new `TAG`, `docker push`, then `aws lambda update-function-code --region $R --function-name $F --image-uri $REPO:$TAG` and `aws lambda wait function-updated-v2 --region $R --function-name $F`.

## Variables

The owner enters these in the Lambda console, from the direct link `https://eu-west-1.console.aws.amazon.com/lambda/home?region=eu-west-1#/functions/myrag-retrieval/edit/environment-variables`. Names and placeholders are in `retrieval-service.env.example`.

| Name | Where the value comes from | Secret |
| --- | --- | --- |
| `RAG_SIDECAR_SECRET` | a new random value of 32 or more characters (for example from a password manager); the same value goes to Vercel | yes |
| `RAG_RETRIEVE_TOKEN_SECRET` | a second new random value of 32 or more characters, never equal to the sidecar or voice secret; the same value goes to Vercel | yes |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Dashboard -> Project Settings -> API, of the project the measurement uses | no |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard -> Project Settings -> API keys, same project; bypasses row-level security | yes |
| `RAG_SIDECAR_ENV` | a label such as `stage5`; optional | no |
| `COHERE_API_KEY`, `VOYAGE_API_KEY` | only if hosted rerank should run in Python | yes |

Rules: no secret in a file, a command line, the repository, the image, a log or a chat. Lambda encrypts environment variables at rest with the AWS-managed key; anyone with `lambda:GetFunctionConfiguration` on the account can read them in the console, so keep that permission to the owner. The session never reads the configuration back: when it needs the function state it asks only for named fields, for example `aws lambda get-function-configuration --region eu-west-1 --function-name myrag-retrieval --query '{State:State,Update:LastUpdateStatus,Memory:MemorySize}'`, never the `Environment` block. AWS Secrets Manager would cost $0.40 per secret a month and needs a code change to read; it is not used.

App side (Vercel, team `team_tHRDIP8AtALXIH4nKvMjUBwg`, the project chosen for the measurement): `RAG_SIDECAR_URL` = the Function URL without the trailing slash, `RAG_SIDECAR_SECRET` and `RAG_RETRIEVE_TOKEN_SECRET` = the same values as on Lambda, entered by the owner at Vercel Dashboard -> Project -> Settings -> Environment Variables. `RAG_RETRIEVAL_RUNTIME` stays unset or `ts`.

### What else counts as configured once the app has the URL and secret

Setting `RAG_SIDECAR_URL` and `RAG_SIDECAR_SECRET` on a Vercel project makes every sidecar client of that app count as configured. Each keeps its own switch, and with those switches at their defaults nothing new is called, except the three ingest-side clients marked below, which have no switch of their own:

| Client | Its switch (default) | Effect on the slim Lambda image |
| --- | --- | --- |
| Python retrieval runtime | `RAG_RETRIEVAL_RUNTIME=ts` | none until the switch is `python` (plan 08-30) |
| Groundedness and claim check | `RAG_GROUNDEDNESS=false`, `RAG_CLAIM_CHECK=false` | none while off |
| Prompt Guard classifier | `RAG_INJECTION_PROMPT_GUARD=false` | none while off |
| Hidden-text check | `RAG_HIDDEN_TEXT_CHECK=off` | none while off |
| RedisVL semantic cache | `RAG_SEMANTIC_CACHE=off` | none while off |
| BGE-M3 sidecar serving | `RAG_BGE_M3_SERVING=hosted` | none while `hosted` |
| Language ID | `RAG_LANGID_SIDECAR=false` | none while off |
| Admin provider probe (Config UI test button) | admin action | calls `/ready` and `/v1/info` only when an admin presses it |
| **Docling parser in the unified ingest chain** | none; runs only under `RAG_INGEST_PIPELINE=unified` | the chain may send a document to `/v1/parse/jobs`; the slim image answers 503 `docling_unavailable` and the chain falls back to the next parser. Document bytes reach the owner's Lambda; keep the measurement project on `RAG_INGEST_PIPELINE=legacy` or accept that |
| **Invoice extraction** | none; runs only under the unified pipeline for a processing profile that lists the invoice extractor | calls `/v1/extract/invoice` on the sidecar |
| **Ingest wake** | none; runs only after an enqueue, which needs `RAG_INGEST_ASYNC=on` | a best-effort `POST /v1/ingest/wake` (1 s timeout); the slim image runs no worker |

## Checks after deploy

```bash
curl -s -o /dev/null -w '%{http_code}\n' "${URL}health"                      # expect 200
curl -s -o /dev/null -w '%{http_code}\n' -X POST "${URL}v1/retrieve"         # expect 401 once the owner's variables are in (503 before)
curl -s -o /dev/null -w '%{http_code}\n' --max-time 10 "http://${URL#https://}health" || echo refused   # expect refused or a redirect, never 200 over plain HTTP
curl -s "${URL}ready"                                                        # after the owner's variables: {"status":"ready",...}
aws lambda get-function --region $R --function-name $F --query 'Configuration.{State:State,Arch:Architectures,Mem:MemorySize}'
```

Record in the 08-29 summary: the URL host (`<id>.lambda-url.eu-west-1.on.aws`), the region, the three status codes, the `/ready` status word and the adapter digest. Never record a secret value.

App-side check (plan 08-29 task 3): the startup log has no `[RAG Config]` warning about the retrieval runtime, and a chat request's trace has no `python_runtime` stage.

## Rollback

- App: remove `RAG_SIDECAR_URL`, `RAG_SIDECAR_SECRET` and `RAG_RETRIEVE_TOKEN_SECRET` from the Vercel project and redeploy. Every sidecar client returns to not configured; users see no change at any point because the switch is `ts`.
- Service, to an earlier image: `aws lambda update-function-code --region $R --function-name $F --image-uri $REPO:<previous tag>`.
- Rotate a secret: enter the new value on Lambda and on Vercel, then redeploy the app (old and new must match).

## Teardown

```bash
aws lambda delete-function-url-config --region $R --function-name $F
aws lambda delete-function --region $R --function-name $F
aws logs delete-log-group --region $R --log-group-name /aws/lambda/$F
aws ecr delete-repository --region $R --repository-name $F --force
aws iam detach-role-policy --role-name $F-lambda --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
aws iam delete-role --role-name $F-lambda
echo "functions left: $(aws lambda list-functions --region $R --query "length(Functions[?FunctionName=='$F'])" --output text)"
echo "repositories left: $(aws ecr describe-repositories --region $R --query "length(repositories[?repositoryName=='$F'])" --output text)"
```

Expect `functions left: 0` and `repositories left: 0`. Remove the three Vercel variables first (rollback, App), so no app calls a deleted URL.
