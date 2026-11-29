# builders of the scorecard record (plan 18), shared by the sections of plans 18, 19 and 20
roles() { echo "E1 real-item evaluation (reranker): $1 (2026-12-15)"; echo "E3 real-item evaluation (query embedding): $2 (2026-12-15)"; echo "E4 real-item evaluation (generator): $3 (2026-12-15)"; echo "E4 real-item evaluation (judge model): $4 (2026-12-15)"; echo "E3 real-item evaluation (judge embeddings): $5 (2026-12-15)"; }
e1_ok='E1 customer data: allowed (2026-12-15) opt-out confirmed 2026-12-14'; e1_pending='E1 customer data: pending (2026-12-15)'
e34() { echo 'E3 customer data: allowed (2026-12-15)'; echo 'E4 customer data: allowed (2026-12-15)'; }
# head18 <choice> <E1 line> <candidate> <prompt> <five role answers>
head18() { reg_block; echo "gates file sha256: $gh"; echo 'owner reply received: 2026-12-15'; echo "owner choice: $1 (2026-12-15)"; echo "$2"; e34; roles "${@:5}"; echo "candidate for the scorecard: $3"; echo "candidate prompt: $4"; echo 'latency limit registered: none (budgets apply)'; }
all5=(allowed allowed allowed allowed allowed)
prompt_yes="with the approved prompt (sha256 $hb)"
set_register() { egress 'E1 customer data: pending (2026-11-28)' "$1" $'E3 customer data: allowed (2026-12-15)\nE4 customer data: allowed (2026-12-15)' "$(roles "${@:2}")" 'E7 evaluation use: allowed (2026-12-05)'; }
J18="$repo/$L/18-scorecard.json"
# the records the scorecard checks read from plans 14, 16 and 17
src18() { { reg_block; echo 'candidate if E1 confirmed: V3'; echo 'candidate if E1 pending: L1'; } | rec 17-candidate-record.md
  { echo 'prompt with notice: adopted'; echo "prompt sha256: $hb length=1200"; } | rec 14-answers.md
  { reg_block; echo "verdict file sha256: $hv"; echo 'real set v1 frozen: 2026-12-15'; echo 'benchmark kind: no fit (owner decision)'; } | rec 16-real-set.md
  tracer 0.004000 stable | rec 07-tracer.md; }
s0() { echo 'SCORECARD cap approved: $10.00 (2026-12-01)'; ev E1 E3 E4; echo 'S-0 verdict file: sha256 matches the freeze'; echo "S-0 benchmark file: ${1:-not applicable (no fit)}"; echo 'S-0 ledger: no line for this registration'; echo 'S-0 reserve: untouched'; echo 'S-0 egress: every role allowed'; echo 'S-0: pass'; }
start18() { echo 'SCORECARD owner start: 2026-12-16'; echo "deployment values recorded: 41 names sha256 $ha"; }
# rd <label> [valid] [golden] [items]: run line, injection count (candidate and reference (b)), real-population line (valid K1)
rd() { run_line "$1" "${2:-yes}" "${3:-$hc}" "${4:-120}"; case "$1" in REF-A*) ;; *) inj_line "$1";; esac; case "$1" in *.K1) if [ "${2:-yes}" = yes ]; then echo "$1 gate_population=real gated=${GATED:-120}"; fi;; esac; }
# reads18 [validity of CAND.K1] [none|ran]: for each arm its probe line, then its two reads
reads18() { local v="${1:-yes}" k2="${2:-none}" arm
  for arm in CAND REF-B REF-A; do probe "$arm"
    if [ "$arm" = CAND ]; then rd CAND.K1 "$v"; [ "$v" = yes ] || echo 'CAND.K1 invalid: incomplete run'; else rd "$arm.K1"; fi
    if [ "$k2" = ran ]; then rd "$arm.K2" yes "$hb" 80; else echo "$arm.K2: not run (precondition)"; fi; done; }
tail18() { echo 'deployment restored: yes'; echo 'SCORECARD spend: $7.40'; echo "ledger lines appended: $1"; }
rules18() { echo "ship_check vs REF-B: $1"; echo "S-1: $2"; echo "S-2: $3"; echo "S-2s: $4"; echo "S-3: $5"; echo "S-4: $6"; echo "S-5: $7"; echo "S-6: $8"; echo "K2: $9"; echo "K3: ${10}"; echo 'must-refuse items: n=41 correct_refusal_rate CAND 0.95 REF-B 0.93 REF-A 0.90'; echo 'kind real set: recall_at_10 CAND 0.81 REF-B 0.74'; echo "kind public benchmark: ${11:-not applicable (no fit)}"; echo 'kind must-refuse: false_answer_rate CAND 0.02'; }
# n18 <label> [valid] [golden] [items] [figures]: a read entry; fk1 and fk2 give the figures the rule lines follow from
n18() { printf '{"label": "%s", "run_id": "r-%s", "golden_sha256": "%s", "items": %s, "valid": %s%s}' "$1" "$1" "${3:-$hc}" "${4:-120}" "${2:-true}" "${5:+, $5}"; }
# fk1 [faithfulness] [answer_relevance] [false answers on no_answer] [p50] [p95] [invalid citations]; fk2 [recall_at_5] [recall_at_10] [mrr] [false refusals]
fk1() { printf '"faithfulness": %s, "answer_relevance": %s, "false_answer_rate_no_answer": %s, "p50_ms": %s, "p95_ms": %s, "invalid_citation_rate": %s' "${1:-0.90}" "${2:-0.85}" "${3:-0.03}" "${4:-700}" "${5:-1500}" "${6:-0}"; }
fk2() { printf '"recall_at_5": %s, "recall_at_10": %s, "mrr": %s, "false_refusal_rate": %s' "${1:-0.70}" "${2:-0.80}" "${3:-0.60}" "${4:-0.05}"; }
ck1() { n18 CAND.K1 true "$hc" 120 "$(fk1 "$@")"; }; bk1() { n18 REF-B.K1 true "$hc" 120 "$(fk1 "$@")"; }
# num18 <verdict> <exit> <passed> <target_delta> <reads>...: the reason codes are none with exit 0, else $ship_reasons
num18() { local reads codes=''; reads="$(printf '%s, ' "${@:5}")"; [ "$2" = 0 ] || codes="${ship_reasons:-\"target_not_improved\"}"
  printf '{"read": true, "verdict": %s, "reads": [%s], "ship_check": {"vs_ref_b": {"exit_code": %s, "passed": %s, "target_delta": %s, "reasons": [%s]}}}\n' "$1" "${reads%, }" "$2" "$3" "$4" "$codes"; }
na='not applicable (REF-B stable)'; nofit='not applicable (no fit)'
h18() { head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; }
k18() { n_k1=("$(ck1)" "$(bk1)" "$(n18 REF-A.K1)"); n_k2=("$(n18 CAND.K2 true "$hb" 80 "$(fk2)")" "$(n18 REF-B.K2 true "$hb" 80 "$(fk2)")" "$(n18 REF-A.K2 true "$hb" 80)")
  l_k1=("$(ledger_line v3-candidate r-CAND.K1)" "$(ledger_line ref-b r-REF-B.K1)" "$(ledger_line ref-a r-REF-A.K1)")
  l_k2=("$(ledger_line v3-candidate.benchmark r-CAND.K2)" "$(ledger_line ref-b.benchmark r-REF-B.K2)" "$(ledger_line ref-a.benchmark r-REF-A.K2)"); }
ops18() { { echo 'target ref8: e9539992'; echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-18.md; }
# mk18 better|ng|none: a truthful scorecard record with its number file, ledger and register
mk18() { src18; k18; ops18
  case "$1" in
    better) set_register "$e1_ok" "${all5[@]}"; ledger "${l_k1[@]}"
      { h18; s0; start18; reads18; tail18 3; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
      num18 '"better"' 0 true 0.06 "${n_k1[@]}" > "$J18";;
    ng) set_register "$e1_ok" "${all5[@]}"; ledger "${l_k1[@]}"
      { h18; s0; start18; reads18; tail18 3; rules18 'exit 1' pass 'fail (target_not_improved)' "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: no_gain'; echo 'failing rules: S-2'; } | rec 18-scorecard.md
      num18 '"no_gain"' 1 false 0.01 "${n_k1[@]}" > "$J18";;
    none) egress "$e1_ok" 'E3 customer data: refused (2026-12-15)' 'E4 customer data: allowed (2026-12-15)' "$(roles "${all5[@]}")"; ledger
      { head18 'read now' "$e1_ok" none 'deployment default' "${all5[@]}" | sed 's/^E3 customer data: allowed/E3 customer data: refused/'; echo 'scorecard read: not read (no candidate)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: no candidate'; } | rec 18-scorecard.md
      echo '{"read": false, "verdict": "no_gain"}' > "$J18";;
  esac; }
