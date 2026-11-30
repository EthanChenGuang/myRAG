# plan 13: combined arms, selection, calibration (records and number files of 07, 09, 11, 12 at their real paths)
J13="13-candidate.json"
f13_default() {
  F_V0="$(figs 0.75 0.90 0.05 0.00 -0.01 600 1500)"; F_V1="$(figs 0.80 0.90 0.10 0.05 -0.01 600 1500)"; F_V3="$(figs 0.83 0.90 0.05 0.08 -0.01 700 1600)"
  F_V5="$(figs 0.76 0.90 0.05 0.01 -0.01 600 1500)"; F_L0="$(figs 0.70 0.90 0.05 -0.05 -0.06 400 900)"; F_L1="$(figs 0.82 0.90 0.10 0.07 -0.01 400 900)"
  F_L2="$(figs 0.78 0.90 0.05 0.04 -0.05 400 900)"; F_L3="$(figs 0.79 0.90 0.05 0.04 -0.01 400 2400)"; F_L5="$(figs 0.71 0.90 0.05 0.00 -0.01 400 900)"
  F_V9="$(figs 0.85 0.90 0.05 0.10 -0.01 800 1700)"
}
# the records and number files of the arm plans, from the F_ variables.  arms13 [spread stability]
arms13() {
  tracer "${1:-0.004000}" "${2:-stable}" | rec 07-tracer.md
  runs_json "$(num_run REF-B.1 true -)" "$(num_run V0 true "$F_V0")" | num 07-tracer.json
  { valid_arm V1 'shown better'; valid_arm L0 'shown worse'; valid_arm L1 'shown better'; } | rec 09-query-arms.md
  runs_json "$(num_run V1 true "$F_V1")" "$(num_run L0 true "$F_L0")" "$(num_run L1 true "$F_L1")" | num 09-query-arms.json
  { echo 'V2C: not run (owner decision)'; invalid_arm V2; valid_arm V3 'shown better'; echo 'V4: not run (precondition)'; echo 'L2C: not run (owner decision)'; valid_arm L2 'shown better'; valid_arm L3 'shown better'; echo 'L4: not run (precondition)'; } | rec 11-structure-arm.md
  runs_json "$(num_run V2 false)" "$(num_run V3 true "$F_V3")" "$(num_run L2 true "$F_L2")" "$(num_run L3 true "$F_L3")" | num 11-structure-arm.json
  { valid_arm V5; valid_arm L5; } | rec 12-dictionary-arm.md
  echo "{\"imports\": [], \"runs\": [$(num_run V5 true "$F_V5"), $(num_run L5 true "$F_L5")]}" | num 12-dictionary-arm.json
}
srow() { printf '{"label": "%s", "kept": %s%s}' "$1" "$2" "${3:+, $3, \"components\": $4}"; }
# sel_json [V9 row] [runs]   one row per line, so that a scenario can change one row
sel_json() {
  printf '{"selection": [\n'
  printf '%s,\n' "$(srow V0 false "$F_V0" 0)" "$(srow V1 true "$F_V1" 1)" "$(srow V2C false)" "$(srow V2 false)" "$(srow V3 true "$F_V3" 1)" "$(srow V4 false)" "$(srow V5 false "$F_V5" 1)" "${1:-$(srow V9 false)}" \
    "$(srow L0 false "$F_L0" 0)" "$(srow L1 true "$F_L1" 1)" "$(srow L2C false)" "$(srow L2 false "$F_L2" 1)" "$(srow L3 false "$F_L3" 1)" "$(srow L4 false)" "$(srow L5 false "$F_L5" 1)"
  printf '%s\n], "runs": [%s]}\n' "$(srow L9 false)" "${2:-}"
}
p13_head() { reg_block; echo 'COMBINED cap approved: $4.00 (2026-12-01)'; }
p13_none() { echo 'V9 composition: structure (V3)'; echo 'V9: not run (precondition)'; echo 'V9 note: equals V3'; echo 'L9 composition: structure (L3)'; echo 'L9: not run (precondition)'; echo 'L9 note: equals L3'; echo 'deployment restored: yes (unchanged)'; }
p13_v9() { ev E1 E3; echo 'V9 composition: bm25, structure (V3)'; echo 'L9 composition: structure (L3)'; echo 'L9: not run (precondition)'; echo 'L9 note: equals L3'; echo 'COMBINED owner start: 2026-12-05'; vals COMBINED 1; valid_arm V9 'shown better'; echo 'deployment restored: yes'; }
sel_lines() { # confirmed pending [stability] [V9 line]
  echo 'V0 selection: not kept (rule 1)'; echo 'V1 selection: kept'; echo 'V2C selection: not kept (not run)'; echo 'V2 selection: not kept (invalid)'
  echo 'V3 selection: kept'; echo 'V4 selection: not kept (not run)'; echo 'V5 selection: not kept (rule 1)'; echo "V9 selection: ${4:-not kept (not run)}"
  echo 'L0 selection: not kept (rule 1)'; echo 'L1 selection: kept'; echo 'L2C selection: not kept (not run)'; echo 'L2 selection: not kept (rule 2)'
  echo 'L3 selection: not kept (rule 3)'; echo 'L4 selection: not kept (not run)'; echo 'L5 selection: not kept (rule 1)'; echo 'L9 selection: not kept (not run)'
  echo "REF-B stability at selection: ${3:-stable}"; echo "candidate if E1 confirmed: $1"; echo "candidate if E1 pending: $2"
}
cal_v() { echo "calibration subject: $1"; echo 'refusal switch during the run: false'; echo 'shared thresholds file unchanged: yes'; echo 'split_mismatch rows: 4'; echo 'dev rows: answerable=180 no-answer=30'; echo 'holdout rows: answerable=70 no-answer=16'; echo 'similarity floor fit status: uncalibrated'; shift; printf '%s\n' "$@"; echo 'probe readings used: no'; echo 'calibration applied: no'; echo 'phase 9 request 4: met in calibration'; echo 'COMBINED spend: $0.00'; echo 'candidate recorded'; }
cal_u() { awk -v e="$(est COMBINED 2 0.00 read usage 1 certain read-only usage-read)" -v a="$(act COMBINED 2)" '/^COMBINED spend/ {print e; print a; sub(/\$0\.00/, "$0.90")} {print}'; }
NA13='calibration: not applicable (relative scores)'

f13_default; arms13
{ p13_head; p13_none; } | rec 13-candidate.md; sel_json | num "$J13"
t 13.1-t1 PASS 13-1 "task 1 truthful: one stackable component per family, not run with its note, sixteen rows, figures equal the run entries"
{ p13_head; p13_none | sed 's/^V9: not run (precondition)$/V9: not run (owner decision)/'; } | rec 13-candidate.md
t 13.1-f1 FAIL 13-1 "a one-component composition without 'V9: not run (precondition)'"
{ p13_head; p13_none | grep -v '^V9 note'; } | rec 13-candidate.md
t 13.1-n1 FAIL 13-1 "C2: a one-component composition without its note line"
{ p13_head; p13_none | sed 's/^V9 note: equals V3$/equals V3/'; } | rec 13-candidate.md
t 13.1-n2 FAIL 13-1 "C2: the note in its earlier form, without the label"
{ p13_head; p13_none | sed 's/^L9 note: equals L3$/L9 note: equals L2/'; } | rec 13-candidate.md
t 13.1-n3 FAIL 13-1 "C2: the note names another arm than the one that brings the component"
{ p13_head; p13_none; } | rec 13-candidate.md
sel_json | grep -v '"label": "V9"' | num "$J13"
t C10-f2 FAIL 13-1 "C10 (task 1): a selection table with fifteen rows"
sel_json | sed 's/{"label": "V5", "kept": false, .*}/{"label": "V5", "kept": false}/' | num "$J13"
t SEL-f5 FAIL 13-1 "C2 (task 1): a valid arm whose row carries no figures"
sel_json | sed '/"label": "L1"/ s/"recall_at_10": 0.82/"recall_at_10": 0.86/' | num "$J13"
t C6-13f1 FAIL 13-1 "C6 (task 1): a recall changed in the selection table only"
sel_json | num "$J13"
rm -f "$repo/$L/12-dictionary-arm.json"
t C6-13f2 FAIL 13-1 "C6: the number file of an arm plan is missing"
arms13

# C2 run A3: two stackable components in the V family
F_V1="$(figs 0.80 0.90 0.05 0.05 -0.01 600 1500)"; arms13; sel_json | num "$J13"
{ p13_head; p13_none; } | rec 13-candidate.md
t C2-A3 FAIL 13-1 "C2 (checker run A3): two stackable components, the family recorded with one and 'V9: not run (precondition)'"
{ p13_head; p13_none | sed 's/^V9 composition: .*/V9 composition: bm25, structure (V3)/'; } | rec 13-candidate.md
t C2-A3b FAIL 13-1 "C2: the composition names both components and the arm is still 'not run (precondition)' with a note"
{ p13_head; p13_none | sed 's/^V9 composition: .*/V9 composition: bm25, structure (V3)/; s/^V9: not run (precondition)$/V9: not run (owner decision)/' | grep -v '^V9 note'; } | rec 13-candidate.md
t C2-A3t1 PASS 13-1 "task 1 truthful: two components composed, the owner did not start the arm, deployment unchanged"
V9ROW="$(srow V9 true "$F_V9" 2)"; V9RUN="$(num_run V9 true "$F_V9")"
{ p13_head; p13_v9; } | rec 13-candidate.md; sel_json "$V9ROW" "$V9RUN" | num "$J13"; lock 13
t 13.1-t2 PASS 13-1 "task 1 truthful: V9 composed from two components, owner start, values read, probe, run, restore"
{ p13_head; p13_v9 | grep -v 'COMBINED owner start'; } | rec 13-candidate.md
t 13.1-f2 FAIL 13-1 "R0-11: a combined run with no COMBINED owner start line"
{ p13_head; p13_v9 | grep -v 'COMBINED owner start' | awk '/^V9 run/ {print "COMBINED owner start: 2026-12-05"} {print}'; } | rec 13-candidate.md
t 13.1-f3 FAIL 13-1 "R0-11: the deployment read and the probe lie above the owner start line"
{ p13_head; p13_v9 | grep -v 'COMBINED step 1'; } | rec 13-candidate.md
t 13.1-st FAIL 13-1 "st4: V9 ran, the read of the deployment's values has no step lines"
{ p13_head; p13_v9 | grep -v '^V9 probe'; } | rec 13-candidate.md
t E5-13f FAIL 13-1 "E5: V9 ran with no probe line"
{ p13_head; p13_v9; } | rec 13-candidate.md; sel_json "$V9ROW" "$(num_run V9 true -)" | num "$J13"
t C6-13f3 FAIL 13-1 "C6: V9's run entry without the seven figures"
sel_json "$V9ROW" "$V9RUN" | num "$J13"
egress "$refuse_e1"
{ p13_head; p13_v9 | e1_refused; } | rec 13-candidate.md
t R4-13f FAIL 13-1 "A3 (R0-4): V9 ran although E1 reads refused"
egress
{ p13_head; p13_v9; } | rec 13-candidate.md
t R4-13t PASS 13-1 "the same record with E1 allowed"
{ p13_head; p13_v9; sel_lines V3 L1 stable kept; } | rec 13-candidate.md
t 13.2-t3 PASS 13-3 "task 2 truthful with a combined arm: V9 kept with two components, the tie goes to the arm with fewer"
{ p13_head; p13_v9; sel_lines V9 L1 stable kept; } | rec 13-candidate.md
t 13.2-f3 FAIL 13-3 "the combined arm named although an arm with fewer components is tied with it"
sel_json "$(srow V9 true "$F_V9" 1)" "$V9RUN" | num "$J13"
{ p13_head; p13_v9; sel_lines V3 L1 stable kept; } | rec 13-candidate.md
t SEL-f9 FAIL 13-3 "the combined arm counted with one component"
{ p13_head; p13_v9; sel_lines V3 L1 stable kept; cal_v 'V3 (candidate)' 'calibration cells: 1' 'calibration cell cell-a: fit no_separation cell uncalibrated' | cal_u; } | rec 13-candidate.md
sel_json "$V9ROW" "$V9RUN" | num "$J13"
t 13.3-t3 PASS 13-4 "task 3 with a combined run: V subject with its cell line, the usage read above the spend"
{ p13_head; p13_v9; sel_lines V3 L1 stable kept; cal_v 'V3 (candidate)' 'calibration cells: 1' 'calibration cell cell-a: fit no_separation cell uncalibrated'; } | rec 13-candidate.md
t 13.3-st FAIL 13-4 "st4: the lock was taken, the usage read has no step lines"
f13_default; arms13; sel_json | num "$J13"

# task 2: selection
{ p13_head; p13_none; sel_lines L1 L1; } | rec 13-candidate.md
t C9-t1 PASS 13-3 "task 2 truthful: three kept arms, the tied L arm is the candidate"
{ p13_head; p13_none; sel_lines L2 L2; } | rec 13-candidate.md
t C9-f2 FAIL 13-3 "C9: an arm that is not kept named as candidate"
{ p13_head; p13_none; sel_lines V3 L1; } | rec 13-candidate.md
t C9-f1 FAIL 13-3 "C9: the best V arm named although an L arm is tied with it"
{ p13_head; p13_none; sel_lines L1 L1 | grep -v '^L3 selection'; } | rec 13-candidate.md
t C9-f5 FAIL 13-3 "C9: an arm without its selection line"
{ p13_head; p13_none; sel_lines L1 L1 | sed 's/^V4 selection: not kept (not run)/V4 selection: kept/'; } | rec 13-candidate.md
sel_json | sed 's/{"label": "V4", "kept": false}/{"label": "V4", "kept": true, '"$F_V3"', "components": 1}/' | num "$J13"
t C9-f4 FAIL 13-3 "C9: an arm kept that never ran"
sel_json | num "$J13"
{ p13_head; p13_none; sel_lines L1 L1 | sed 's/^candidate if E1 confirmed: L1$/candidate if E1 confirmed: L1 (see table)/'; } | rec 13-candidate.md
t C10-f1 FAIL 13-3 "C10: a candidate line with text after the label"
# C2 runs A1, A2 and C6
{ p13_head; p13_none; sel_lines L1 L1 | sed 's/^V1 selection: kept/V1 selection: not kept (rule 1)/'; } | rec 13-candidate.md
sel_json | sed '/"label": "V1"/ s/"kept": true/"kept": false/' | num "$J13"
t C2-A1 FAIL 13-3 "C2 (checker run A1): a valid arm that meets G13-3 marked 'not kept (rule 1)'"
{ p13_head; p13_none; sel_lines V3 none | sed 's/^L1 selection: kept/L1 selection: not kept (rule 1)/'; } | rec 13-candidate.md
sel_json | sed '/"label": "L1"/ s/"kept": true/"kept": false/' | num "$J13"
t C2-A1b FAIL 13-3 "C2: the tied L arm marked 'not kept (rule 1)', so that the V arm becomes the candidate"
sel_json | num "$J13"
{ p13_head; p13_none; sel_lines L1 L1 | sed 's/^L3 selection: not kept (rule 3)/L3 selection: not kept (rule 2)/'; } | rec 13-candidate.md
t C2-A2 FAIL 13-3 "C2 (checker run A2): 'not kept (rule 2)' for an arm with no slice beyond the band"
{ p13_head; p13_none; sel_lines L1 L1 | sed 's/^V3 selection: kept/V3 selection: not kept (rule 3)/'; } | rec 13-candidate.md
sel_json | sed '/"label": "V3"/ s/"kept": true/"kept": false/' | num "$J13"
t SEL-f3 FAIL 13-3 "C2: 'not kept (rule 3)' for an arm inside the latency budgets"
{ p13_head; p13_none; sel_lines L1 L1 | sed 's/^L3 selection: not kept (rule 3)/L3 selection: kept/'; } | rec 13-candidate.md
sel_json | sed '/"label": "L3"/ s/"kept": false/"kept": true/' | num "$J13"
t C9-f8 FAIL 13-3 "an arm kept with a p95 above the budget"
{ p13_head; p13_none; sel_lines V3 L1; } | rec 13-candidate.md
sel_json | sed '/"label": "L1"/ s/"recall_at_10": 0.82/"recall_at_10": 0.80/' | num "$J13"
t C6-13f4 FAIL 13-3 "C6: L1's recall lowered in the table alone, which would flip the tie to the V arm"
sel_json | num "$J13"
{ p13_head; p13_none; sel_lines L1 L1; } | rec 13-candidate.md
a SEL-f6 FAIL "the selection check without --numbers (the earlier call form)" selection "$L/13-candidate.md" "$L/$J13" "$L/07-tracer.md" "$L/09-query-arms.md" "$L/11-structure-arm.md" "$L/12-dictionary-arm.md"
# G07-8: REF-B unstable
arms13 0.010000 'unstable (recall_at_10)'
{ p13_head; p13_none; sel_lines L1 L1 'unstable (minimum gain 0.030000)'; } | rec 13-candidate.md
t W3-t3 PASS 13-3 "REF-B unstable: every kept arm gains more than 3 times the spread"
{ p13_head; p13_none; sel_lines L1 L1; } | rec 13-candidate.md
t W3-f5 FAIL 13-3 "REF-B unstable on the tracer record, 'stable' at selection"
F_V1="$(figs 0.80 0.90 0.10 0.02 -0.01 600 1500)"; arms13 0.010000 'unstable (recall_at_10)'; sel_json | num "$J13"
{ p13_head; p13_none; sel_lines L1 L1 'unstable (minimum gain 0.030000)'; } | rec 13-candidate.md
t W3-f6 FAIL 13-3 "REF-B unstable: an arm kept with a gain below the minimum"
f13_default; arms13; sel_json | num "$J13"

# task 3: calibration
{ p13_head; p13_none; sel_lines L1 L1; cal_v 'L1 (candidate)' "$NA13"; } | rec 13-candidate.md
t 13.3-t1 PASS 13-4 "task 3 truthful: L subject, floor status, not applicable, not applied, probe not used"
t 13.2-t2 PASS 13-3 "task 2 still holds after task 3"
t 13.1-t3 PASS 13-1 "task 1 still holds after task 3"
{ p13_head; p13_none; sel_lines L1 L1; cal_v 'L1 (candidate)' "$NA13" | sed 's/^probe readings used: no$/probe readings used: yes/'; } | rec 13-candidate.md
t G13-f4 FAIL 13-4 "the live probe's readings used"
{ p13_head; p13_none; sel_lines L1 L1; cal_v 'L1 (candidate)' "$NA13" | sed 's/^calibration applied: no$/calibration applied: yes/'; } | rec 13-candidate.md
t G13-f5 FAIL 13-4 "the calibration applied"
{ p13_head; p13_none; sel_lines L1 L1; cal_v 'V0 (stand-in)' 'calibration cells: 0'; } | rec 13-candidate.md
t G13-f1 FAIL 13-4 "V0 named as subject although a candidate exists"
{ p13_head; p13_none; sel_lines L1 L1; cal_v 'L1 (candidate)' 'calibration fit status: fitted' 'calibration cell status: calibrated'; } | rec 13-candidate.md
t 13.3-f1 FAIL 13-4 "the earlier line forms (fit status, cell status) in place of the registered ones"
{ p13_head; p13_none; sel_lines none none | sed 's/selection: kept/selection: not kept (rule 2)/'; cal_v 'V0 (stand-in)' 'calibration cells: 1' 'calibration cell cell-a: fit no_separation cell uncalibrated'; } | rec 13-candidate.md
t 13.3-t2 PASS 13-4 "task 3 truthful: no candidate, V0 stands in with one cell line"
{ p13_head; p13_none; sel_lines L1 L1; cal_v 'L1 (candidate)' "$NA13" | cal_u | sed 's/COMBINED spend: \$0.90/COMBINED spend: $0.00/'; } | rec 13-candidate.md
t 13.3-st2 FAIL 13-4 "st4: no combined arm was started, yet a step line of the label exists"
{ p13_head; p13_none; sel_lines L1 L1; cal_v 'L1 (candidate)' "$NA13"; } | rec 13-candidate.md
# gates amendment paragraph 16, "What follows for a record": the table of the fitted values of task 3
b13() { p13_head; p13_none; sel_lines none none | sed 's/selection: kept/selection: not kept (rule 2)/'; cal_v 'V0 (stand-in)' 'calibration cells: 1' 'calibration cell cell-a: fit no_separation cell uncalibrated'; }
tab13() { echo '| cell | threshold | dev false refusal | holdout false refusal |'; echo '|---|---|---|---|'; echo "| ${1-cell }cell-a | 0.41 | 0.03 | 0.04 |"; echo '| floor | 0.62 | 0.05 | |'; }
{ b13; tab13; } | rec 13-candidate.md
t N16-13t PASS 13-4 "the record with the table of fitted values, its rows beginning with the words 'cell' and 'floor'"
{ b13; tab13 'calibration cell '; } | rec 13-candidate.md
t N16-13f FAIL 13-4 "a table row that begins with the key of a cell line"
{ p13_head; p13_none; sel_lines L1 L1; cal_v 'L1 (candidate)' "$NA13"; } | rec 13-candidate.md
