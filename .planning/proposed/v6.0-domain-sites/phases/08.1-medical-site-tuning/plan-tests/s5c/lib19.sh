# builders of the decision record (plan 19), shared by the sections of plans 19 and 20
# ver19 [verdict] [real-set part]
ver19() { local rs="${2:-}"; [ -n "$rs" ] || rs="$(printf '%s' "$hv" | cut -c1-12)"; echo "scorecard version in force: gates $(printf '%s' "$gh" | cut -c1-12) real-set $rs verdict ${1:-better}"; }
NOTICE='notice: not in the settings (prompt arm not adopted; phase 9 request 17)'
# p19 [proposed] [verdict] [real-set part]; P19 = the prompt or notice line; E19 = the copied customer-data lines
p19() { ver19 "${2:-better}" "${3:-}"; echo "proposed settings: ${1:-candidate values}"; echo "${P19:-RAG_SYSTEM_PROMPT: approved text (sha256 $hb)}"; echo 'RAG_EVAL_ENDPOINT_ENABLED=false'
  if [ -n "${E19:-}" ]; then printf '%s\n' "$E19"; else echo "$e1_ok"; e34; fi
  echo 'calibrated threshold: measured, not applied (phase 9 request 4)'; printf '%s\n' "${K19:-rerank depth evidence: none}"; echo 'rerank depth in force: 75 (application value; no deployment setting exists)'; echo 'decision record drafted'; }
# the in-memory record as far as plan 19 reads it (gates amendment paragraph 29): by default it holds no reading of depth 75
echo 'headroom: shown (default pool recall at 50 = 0.91)' | rec 08-in-memory.md
K75L='backbone K75: recall_at_10=0.885 mrr_at_10=0.792 doc_at_1=0.722 vs K50 recall_at_10 no difference shown mrr_at_10 no difference shown doc_at_1 no difference shown'
p19d() { echo "settings decided: ${1:-candidate values} (2026-12-20)"; echo "owner decision recorded: ${2:-2026-12-20}"; echo "rerank depth decided: ${D19:-none} (2026-12-20)"; }
