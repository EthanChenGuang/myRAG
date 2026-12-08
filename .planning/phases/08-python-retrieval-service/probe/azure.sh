#!/usr/bin/env bash
# Plan 08-18: Azure Container Apps probe in northeurope, scale to zero. Usage: bash azure.sh up | run | down
# Needs: az CLI logged in, openssl, PROBE_TARGETS exported (comma-separated https Supabase REST roots).
set -euo pipefail
cd "$(dirname "$0")"
G=rag-probe-rg; ENV=rag-probe-env; APP=rag-latency-probe; L=northeurope
case "${1:-}" in
up)
  : "${PROBE_TARGETS:?export PROBE_TARGETS first}"
  az extension add --name containerapp --upgrade --only-show-errors
  az provider register --namespace Microsoft.App --wait
  az provider register --namespace Microsoft.OperationalInsights --wait
  az group create -n $G -l $L -o none
  az containerapp env create -n $ENV -g $G -l $L --logs-destination none -o none
  mkdir -p .local && umask 077
  openssl rand -hex 32 > .local/secret
  { echo 'const core = (() => {'; sed 's#^module.exports = #return #' probe-core.cjs; echo '})();';
    sed "s#require('./probe-core.cjs')#core#" aca-server.cjs; } > .local/bundle.cjs
  CODE=$(base64 -w0 .local/bundle.cjs)
  az containerapp create -n $APP -g $G --environment $ENV --image docker.io/library/node:22-alpine \
    --ingress external --target-port 8080 --min-replicas 0 --max-replicas 1 --cpu 0.25 --memory 0.5Gi \
    --secrets "probe-secret=$(cat .local/secret)" "probe-code=$CODE" \
    --env-vars PROBE_SECRET=secretref:probe-secret PROBE_CODE_B64=secretref:probe-code "PROBE_TARGETS=$PROBE_TARGETS" \
    --command node --args "-e" "eval(Buffer.from(process.env.PROBE_CODE_B64,'base64').toString())" -o none
  FQDN=$(az containerapp show -n $APP -g $G --query properties.configuration.ingress.fqdn -o tsv)
  echo "health: $(curl -s -o /dev/null -w '%{http_code} in %{time_total}s' https://$FQDN/health)"
  echo "ACA_URL=https://$FQDN/health"
  ;;
run)
  FQDN=$(az containerapp show -n $APP -g $G --query properties.configuration.ingress.fqdn -o tsv)
  for i in 1 2; do
    echo "run $i: $(curl -s --max-time 180 -H "x-probe-secret: $(cat .local/secret)" https://$FQDN/run)"
  done
  ;;
down)
  az group delete -n $G --yes
  rm -rf .local
  echo "resource group left: $(az group exists -n $G)"
  ;;
*) echo "usage: bash azure.sh up | run | down"; exit 2;;
esac
