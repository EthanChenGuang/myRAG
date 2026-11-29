# builders of the decision record (plan 19), shared by the sections of plans 19 and 20
# ver19 [verdict] [real-set part]
ver19() { local rs="${2:-}"; [ -n "$rs" ] || rs="$(printf '%s' "$hv" | cut -c1-12)"; echo "scorecard version in force: gates $(printf '%s' "$gh" | cut -c1-12) real-set $rs verdict ${1:-better}"; }
NOTICE='notice: not in the settings (prompt arm not adopted; phase 9 request 17)'
# p19 [proposed] [verdict] [real-set part]; P19 = the prompt or notice line; E19 = the copied customer-data lines
p19() { ver19 "${2:-better}" "${3:-}"; echo "proposed settings: ${1:-candidate values}"; echo "${P19:-RAG_SYSTEM_PROMPT: approved text (sha256 $hb)}"; echo 'RAG_EVAL_ENDPOINT_ENABLED=false'
  if [ -n "${E19:-}" ]; then printf '%s\n' "$E19"; else echo "$e1_ok"; e34; fi
  echo 'calibrated threshold: measured, not applied (phase 9 request 4)'; echo 'decision record drafted'; }
p19d() { echo "settings decided: ${1:-candidate values} (2026-12-20)"; echo "owner decision recorded: ${2:-2026-12-20}"; }
