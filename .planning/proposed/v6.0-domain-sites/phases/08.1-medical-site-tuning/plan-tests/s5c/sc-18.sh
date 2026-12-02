# plan 08.1-18: the scorecard. cmds: 18-1 (decision), 18-2 (S-0 and the read), 18-3 (rules and verdict)
. "$S/lib18.sh"
src18; k18; ops18; rm -f "$J18"
set_register "$e1_ok" "${all5[@]}"; ledger
W18() { head18 "$@"; }

# ---- task 1: the decision
h18 | rec 18-scorecard.md
t 18.1-t1 PASS 18-1 "read now, V3 with E1 confirmed, five roles allowed, approved prompt"
# gates amendment paragraph 29 as revised on 2026-12-02 (G17-3): the owner's answer to a removal flag of the candidate record
flag17() { { reg_block; echo 'candidate if E1 confirmed: V3'; echo 'candidate if E1 pending: L1'; echo "removal flag: $1"; } | rec 17-candidate-record.md; }
flag17 'header on M10'
h18 | rec 18-scorecard.md
t 18f1 FAIL 18-1 "a removal flag on the candidate record and no answer of the owner"
{ h18; echo 'removal flag answered: read as selected (2026-12-15)'; } | rec 18-scorecard.md
t 18f2 PASS 18-1 "the flag answered 'read as selected', with the choice 'read now'"
{ h18; echo 'removal flag answered: reduced arm first (2026-12-15)'; } | rec 18-scorecard.md
t 18f3 FAIL 18-1 "'reduced arm first' next to the choice 'read now'"
{ h18; echo 'removal flag answered: read as selected'; } | rec 18-scorecard.md
t 18f4 FAIL 18-1 "an answer without its date"
{ head18 'later arm first: served embedder arm' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (later wave)'; echo 'removal flag answered: served embedder first (2026-12-15)'; } | rec 18-scorecard.md
echo '{"read": false, "verdict": null}' > "$J18"
t 18f5 PASS 18-1 "the flag answered 'served embedder first', with the choice 'later arm first'"
rm -f "$J18"; flag17 none
{ h18; echo 'removal flag answered: read as selected (2026-12-15)'; } | rec 18-scorecard.md
t 18f6 FAIL 18-1 "an answer although the flag reads none"
h18 | rec 18-scorecard.md
t 18f7 PASS 18-1 "the flag reads none: no answer line"
src18
head18 'read now' "$e1_ok" V1 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t C6-f1 FAIL 18-1 "a candidate that is not the line of the candidate record"
{ reg_block; echo 'candidate if E1 confirmed: V4'; echo 'candidate if E1 pending: L1'; } | rec 17-candidate-record.md
h18 | rec 18-scorecard.md
t M-cand FAIL 18-1 "mandatory: the candidate record's copied line differs (V4 there, V3 on the scorecard)"
src18
head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t C6-f3 FAIL 18-1 "'stop' with a candidate and no waits line"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (owner stop)'; } | rec 18-scorecard.md
t J-f1 FAIL 18-1 "a waits state without its number file"
echo '{"read": true, "verdict": null}' > "$J18"
t J-f2 FAIL 18-1 "a waits state whose number file says read: true"
echo '{"read": false, "verdict": "no_gain"}' > "$J18"
t J-f3 FAIL 18-1 "a waits state whose number file carries a verdict"
echo '{"read": false, "verdict": null}' > "$J18"
t 18.1-t2 PASS 18-1 "'stop' with its waits line and its number file"
t C1-t2 PASS 18-2 "task 2: the no-read state"
t C1-t2b PASS 18-3 "task 3: the no-read state"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; s0; echo 'scorecard read: waits (owner stop)'; } | rec 18-scorecard.md
t A3-18t PASS 18-2 "the owner declined after S-0: the S-0 lines stay, no line of the read"
t A3-18tb PASS 18-3 "the same on the task 3 check"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (owner stop)'; run_line CAND.K1 yes; } | rec 18-scorecard.md
t C1-f2 FAIL 18-2 "the no-read state with a read line on the record"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; s0; start18; echo 'scorecard read: waits (owner stop)'; } | rec 18-scorecard.md
t A3-18f1 FAIL 18-2 "A3 class: a waits state next to an owner start and a deployment-values line"
t A3-18f1b FAIL 18-3 "A3 class: the same on the task 3 check"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; s0; probe CAND; echo 'scorecard read: waits (owner stop)'; } | rec 18-scorecard.md
t A3-18f2 FAIL 18-2 "A3 class: a waits state next to a probe line"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; s0; echo 'scorecard read: waits (owner stop)'; echo 'SCORECARD spend: $4.00'; echo 'deployment restored: yes'; } | rec 18-scorecard.md
t A3-18f3 FAIL 18-2 "A3 class: a waits state next to a spend and a restore line"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (owner stop)'; echo 'CAND.K1: not run (owner decision)'; } | rec 18-scorecard.md
t A3-18f4 FAIL 18-2 "A3 class: a waits state next to a not-run line of a read"
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (owner stop)'; echo 'S-3: pass'; echo 'kind real set: recall_at_10 CAND 0.81 REF-B 0.74'; } | rec 18-scorecard.md
t A3-18f5 FAIL 18-3 "A3 class: a waits state next to a rule line and an item-kind line"
head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" | grep -v 'judge embeddings' | rec 18-scorecard.md
t W2-f2 FAIL 18-1 "no decision line for the judge embeddings"
set_register "$e1_ok" refused allowed allowed allowed allowed
head18 'read now' "$e1_ok" V3 "$prompt_yes" refused allowed allowed allowed allowed | rec 18-scorecard.md
t W2-f1 FAIL 18-1 "the reranker role refused and no waiting state"
{ head18 'read now' "$e1_ok" V3 "$prompt_yes" refused allowed allowed allowed allowed; echo 'scorecard read: waits (egress decision)'; } | rec 18-scorecard.md
t W2-t1 PASS 18-1 "the reranker role refused: the read waits"
t W2-t1b PASS 18-2 "task 2 accepts that waiting state"
{ head18 'read now' "$e1_ok" V3 "$prompt_yes" refused allowed allowed allowed allowed; echo 'scorecard read: waits (egress decision)'; s0; start18; reads18; tail18 3; } | rec 18-scorecard.md
t M-role1 FAIL 18-2 "mandatory: a role refused, the waits line, and read lines"
t M-role1b FAIL 18-3 "mandatory: the same on the task 3 check"
t M-role1c FAIL 18-1 "mandatory: the same on the task 1 check"
{ head18 'read now' "$e1_ok" V3 "$prompt_yes" refused allowed allowed allowed allowed; s0; start18; reads18; tail18 3; } | rec 18-scorecard.md
num18 null 0 true 0.06 "${n_k1[@]}" > "$J18"; ledger "${l_k1[@]}"
t M-role2 FAIL 18-2 "mandatory: a role refused, no waits line, the read made"
t M-role2b FAIL 18-3 "mandatory: the same on the task 3 check"
{ head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; s0; start18; reads18; tail18 3; } | rec 18-scorecard.md
t M-role3 FAIL 18-2 "mandatory: the record copies 'allowed' for a role the register refuses, and reads"
ledger; echo '{"read": false, "verdict": null}' > "$J18"
set_register "$e1_pending" "${all5[@]}"
head18 'read now' "$e1_pending" V3 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t D28-f1 FAIL 18-1 "mandatory (D-28): E1 pending and a V arm as candidate"
head18 'read now' "$e1_ok" V3 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t D28-f2 FAIL 18-1 "mandatory (D-28): the record copies an allowed E1 line the register does not end with"
head18 'read now' "$e1_pending" L1 "$prompt_yes" "${all5[@]}" | rec 18-scorecard.md
t D28-t PASS 18-1 "E1 pending: the 'E1 pending' line (an L arm) is the candidate"
mk18 none
t C1-t1 PASS 18-1 "no candidate, no read, no_gain"
t C1-t1b PASS 18-2 "task 2: no read with its state"
t C1-t1c PASS 18-3 "task 3: no read with its state"

# ---- task 2: S-0 and the read
set_register "$e1_ok" "${all5[@]}"; ledger; src18
h18 | rec 18-scorecard.md
a C3-t1 PASS "'ledger before' in the action: no line of this registration" ledger before "$L/18-scorecard.md"
ledger "$(ledger_line v3-candidate r-old)"
a C3-f1 FAIL "'ledger before' with a line of this registration already in the ledger" ledger before "$L/18-scorecard.md"
ledger
echo '{"read": false, "verdict": null}' > "$J18"
t M-rf1 FAIL 18-2 "mandatory: read false after 'read now' with a fixed candidate and every role allowed (no read line)"
t M-rf1b FAIL 18-3 "mandatory: the same on the task 3 check"
{ h18; s0; start18; reads18; tail18 3; } | rec 18-scorecard.md
ledger "${l_k1[@]}"
t M-rf2 FAIL 18-2 "mandatory: read false in the number file although the reads are on the record"
t M-rf2b FAIL 18-3 "mandatory: the same on the task 3 check"
num18 null 0 true 0.06 "${n_k1[@]}" > "$J18"
t 18.2-t1 PASS 18-2 "S-0, owner start, three probes, three K1 reads, K2 not run (no fit), three ledger lines"
t 18.1-t3 PASS 18-1 "task 1 still holds after the read"
{ h18; s0; reads18; tail18 3; } | rec 18-scorecard.md
t S1-f8 FAIL 18-2 "R0-11: reads with no SCORECARD owner start line"
{ h18; s0; probe CAND; start18; reads18 | sed 1d; tail18 3; } | rec 18-scorecard.md
t S1-f8b FAIL 18-2 "R0-11: a probe line above the SCORECARD owner start line"
{ h18; s0 | grep -v '^S-0: pass'; start18; echo 'S-0: pass'; reads18; tail18 3; } | rec 18-scorecard.md
t M-s0 FAIL 18-2 "mandatory: 'S-0: pass' below the owner start"
t M-s0b FAIL 18-3 "mandatory: the same on the task 3 check"
{ h18; s0 | grep -v '^S-0 reserve'; start18; reads18; tail18 3; } | rec 18-scorecard.md
t S0-f2 FAIL 18-2 "a line of S-0 missing"
{ h18; s0; start18 | grep -v '^deployment values'; reads18; tail18 3; } | rec 18-scorecard.md
t S0-f3 FAIL 18-2 "no deployment-values line"
{ h18; s0; start18; reads18 | grep -v ' probe: '; tail18 3; } | rec 18-scorecard.md
t E5-18f1 FAIL 18-2 "E5: the reads with no probe line"
{ h18; s0; start18; reads18 | grep -v '^REF-B probe: '; tail18 3; } | rec 18-scorecard.md
t E5-18f2 FAIL 18-2 "E5: reference (b) read below the candidate's probe line, with none of its own"
t E5-18f2b FAIL 18-3 "E5: the same on the task 3 check"
{ h18; s0; start18; probe CAND; probe REF-B; probe REF-A; reads18 | grep -v ' probe: '; tail18 3; } | rec 18-scorecard.md
t E5-18f3 FAIL 18-2 "E5: three probe lines first, then every read below the last one"
{ h18; s0; start18; GATED=099 reads18; tail18 3; } | rec 18-scorecard.md
t G-f1 FAIL 18-2 "a gated count of 99 written with three digits"
{ h18; s0; start18; GATED=150 reads18; tail18 3; } | rec 18-scorecard.md
t G-f2 FAIL 18-2 "a gated count above the items of the run line"
{ h18; s0; start18; reads18 | grep -v '^REF-A.K1 gate_population'; tail18 3; } | rec 18-scorecard.md
t G-f3 FAIL 18-2 "a valid K1 read without its real-population line"
{ h18; s0; start18; reads18; tail18 3; } | rec 18-scorecard.md
ledger "$ledger_other" "$(ledger_line v3-candidate r-x1 "$other_plan")" "$(ledger_line ref-b r-x2 "$other_plan")" "$(ledger_line ref-a r-x3 "$other_plan")"
t M-led1 FAIL 18-2 "mandatory: the only new ledger lines belong to another registration"
ledger "${l_k1[@]}" "$(ledger_line v3-candidate r-x1 "$other_plan")"
t M-led0 PASS 18-2 "a line of another registration next to the three of this one does not count"
ledger "${l_k1[@]}" "$(ledger_line v3-candidate r-extra)"
t M-led2 FAIL 18-2 "mandatory: a fourth ledger line of this registration with a run id no read has"
t M-led2b FAIL 18-3 "mandatory: the same on the task 3 check"
ledger "${l_k1[0]}" "${l_k1[1]}" "$(ledger_line ref-a r-REF-A.K1 | sed 's/"golden_set": "private"/"golden_set": "public"/')"
t M-led3 FAIL 18-2 "mandatory: a ledger line of this registration that is not private"
ledger "${l_k1[@]}"
{ h18; s0; start18; reads18; tail18 6; } | rec 18-scorecard.md
t C2-f3 FAIL 18-2 "the appended count differs from the ledger"
{ h18; s0; start18; reads18 | grep -v '^REF-B.K2'; tail18 3; } | rec 18-scorecard.md
t C5-f1 FAIL 18-2 "a compared read with neither a run nor a not-run line"
{ h18; s0 | sed 's/^SCORECARD cap approved: \$10\.00/SCORECARD cap approved: $20.00/'; start18; reads18; tail18 3; } | rec 18-scorecard.md
t R5-f1 FAIL 18-2 "the cap line is not the decisions record line"
{ h18; s0; start18; reads18; tail18 3 | sed 's/^SCORECARD spend: .*/SCORECARD spend: $12.00/'; } | rec 18-scorecard.md
t R5-f2 FAIL 18-2 "the spend is above the cap"
{ h18; s0 | e1_refused; start18; reads18; tail18 3; } | rec 18-scorecard.md
t R4-18f FAIL 18-2 "R0-4: the record copies a refused evaluation-use line of E1 and reads"
{ h18; s0; start18; reads18 yes ran; tail18 6; } | sed 's/^S-0 benchmark file: .*/S-0 benchmark file: sha256 matches/' | rec 18-scorecard.md
num18 null 0 true 0.06 "${n_k1[@]}" "${n_k2[@]}" > "$J18"; ledger "${l_k1[@]}" "${l_k2[@]}"
t C5-t PASS 18-2 "six reads, each below its arm's probe line, each with its ledger line"
{ h18; s0; start18; reads18 yes ran | grep -v '^REF-B.K2 injection'; tail18 6; } | rec 18-scorecard.md
t 18.2-f1 FAIL 18-2 "a read of reference (b) without its injection count line"
{ h18; s0; start18; reads18 yes ran | sed "s/^\(REF-A.K2 run: .*golden_sha256=\)$hb/\1$hv/"; tail18 6; } | rec 18-scorecard.md
t S1-18f FAIL 18-2 "manifest_mismatch: a K2 read with another golden hash"

# ---- task 3: the rules and the verdict
mk18 better
t C4-t1 PASS 18-3 "every rule passes, K2 not applicable, better"
t 18.2-t2 PASS 18-2 "task 2 still holds after task 3"
t 18.1-t4 PASS 18-1 "task 1 still holds after task 3"
cp "$repo/$L/18-scorecard.md" "$work/18-better.md"; cp "$J18" "$work/18-better.json"
for rule in S-1 S-2 S-2s S-3 S-4 S-5 S-6 K2 K3; do
  sed "s/^$rule: .*/$rule: fail/" "$work/18-better.md" | rec 18-scorecard.md
  t "M-b-$rule" FAIL 18-3 "mandatory: 'better' next to '$rule: fail'"
  grep -v "^$rule: " "$work/18-better.md" | rec 18-scorecard.md
  t "M-m-$rule" FAIL 18-3 "mandatory: 'better' with no line of $rule"
done
sed 's/^S-4: pass$/S-4: fail (false answers 0.09)/' "$work/18-better.md" | rec 18-scorecard.md
t C4-f4 FAIL 18-3 "'better' next to 'S-4: fail (...)'"
cp "$work/18-better.md" "$repo/$L/18-scorecard.md"; num18 '"better"' 1 false 0.06 "${n_k1[@]}" > "$J18"
t M-ship FAIL 18-3 "mandatory: the record says exit 0, the number file exit 1"
num18 '"better"' 0 false 0.06 "${n_k1[@]}" > "$J18"
t M-ship2 FAIL 18-3 "mandatory: exit 0 on the record, passed false in the number file"
cp "$work/18-better.json" "$J18"
sed 's/^ship_check vs REF-B: exit 0$/ship_check vs REF-B: exit 1/' "$work/18-better.md" | rec 18-scorecard.md
t M-ship3 FAIL 18-3 "mandatory: 'S-2: pass' next to a ship check that exited 1"
sed 's/^scorecard verdict: better$/scorecard verdict: no_gain/' "$work/18-better.md" | rec 18-scorecard.md
num18 '"no_gain"' 0 true 0.06 "${n_k1[@]}" > "$J18"
t M-ng1 FAIL 18-3 "mandatory: no_gain although every rule passes"
{ sed 's/^scorecard verdict: better$/scorecard verdict: no_gain/' "$work/18-better.md"; echo 'failing rules: S-2'; } | rec 18-scorecard.md
t M-ng2 FAIL 18-3 "mandatory: no_gain with a failing-rules line although every rule passes"
cp "$work/18-better.md" "$repo/$L/18-scorecard.md"; num18 '"no_gain"' 0 true 0.06 "${n_k1[@]}" > "$J18"
t M-ng3 FAIL 18-3 "the number file's verdict differs from the record's"
cp "$work/18-better.json" "$J18"
{ h18; s0; start18; reads18 no; tail18 3; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
num18 '"better"' 0 true 0.06 "$(n18 CAND.K1 false)" "${n_k1[1]}" "${n_k1[2]}" > "$J18"
t M-k1 FAIL 18-3 "mandatory: 'better' resting on a K1 read with valid=no"
{ h18; s0; start18; reads18 no; tail18 3; rules18 'not run (invalid read)' 'fail (not read)' fail "$na" 'fail (not read)' 'fail (not read)' 'fail (not read)' pass "$nofit" 'fail (not read)'; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
t M-k1b FAIL 18-3 "mandatory: 'better' with an invalid K1 read and failing rule lines"
{ h18; s0; start18; reads18 no; tail18 3; rules18 'not run (invalid read)' 'fail (not read)' fail "$na" 'fail (not read)' 'fail (not read)' 'fail (not read)' pass "$nofit" 'fail (not read)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: R0-7, S-1, S-2, S-3, S-4, S-5, K3'; } | rec 18-scorecard.md
num18 '"no_gain"' 1 false 0.0 "$(n18 CAND.K1 false)" "${n_k1[1]}" "${n_k1[2]}" > "$J18"
t C3-t2 PASS 18-3 "an invalid K1 read, no ship check, no_gain with R0-7 first"
t 18.2-t3 PASS 18-2 "task 2 accepts the invalid read with its invalid-run line and ledger line"
{ h18; s0; start18; reads18 no; tail18 3; rules18 'not run (invalid read)' pass fail "$na" 'fail (not read)' 'fail (not read)' 'fail (not read)' pass "$nofit" 'fail (not read)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: R0-7, S-2, S-3, S-4, S-5, K3'; } | rec 18-scorecard.md
t S1-18f2 FAIL 18-3 "'S-1: pass' although the candidate's K1 read has no real-population line"
{ h18; s0; start18; reads18 | sed 's/^REF-A.K1 gate_population=real gated=120/REF-A.K1 gate_population=real gated=118/'; tail18 3; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
cp "$work/18-better.json" "$J18"
t S1-18f3 FAIL 18-3 "'S-1: pass' although the three gated counts differ"
stopped() { probe CAND; rd CAND.K1 no; echo 'CAND.K1 invalid: incomplete run'; echo 'CAND.K2: not run (precondition)'; echo 'REF-B.K1: not run (owner decision)'; echo 'REF-A.K1: not run (owner decision)'; echo 'REF-B.K2: not run (precondition)'; echo 'REF-A.K2: not run (precondition)'; }
{ h18; s0; start18; stopped; tail18 1; rules18 'not run (invalid read)' 'fail (not read)' fail "$na" 'fail (not read)' 'fail (not read)' 'fail (not read)' pass "$nofit" 'fail (not read)'; echo 'scorecard verdict: no_gain'; echo 'failing rules: R0-7, S-1, S-2, S-3, S-4, S-5, K3'; } | rec 18-scorecard.md
num18 '"no_gain"' 1 false 0.0 "$(n18 CAND.K1 false)" > "$J18"; ledger "${l_k1[0]}"
t 18.2-t4 PASS 18-2 "the candidate's read invalid, the owner starts no further read"
t 18.3-t4 PASS 18-3 "the same record, no_gain with R0-7 first"
mk18 ng
t C4-t3 PASS 18-3 "no_gain with the failing rule named"
grep -v '^failing rules' "$repo/$L/18-scorecard.md" > "$work/18-x.md"; cp "$work/18-x.md" "$repo/$L/18-scorecard.md"
t C4-f7 FAIL 18-3 "no_gain without its 'failing rules:' line"
{ grep -v '^failing rules' "$work/18-x.md"; echo 'failing rules: S-2, S-3'; } | rec 18-scorecard.md
t C4-f8 FAIL 18-3 "a failing-rules line that names a rule that passes"
mk18 better; k18
{ h18; s0 'sha256 matches'; start18; reads18 yes ran; tail18 6; rules18 'exit 0' pass pass "$na" pass pass pass pass 'fail (recall_at_10)' pass 'recall_at_10 CAND 0.70 REF-B 0.75 (possibly in model training data)'; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
num18 '"better"' 0 true 0.06 "${n_k1[@]}" "${n_k2[@]}" > "$J18"; ledger "${l_k1[@]}" "${l_k2[@]}"
t C4-f1 FAIL 18-3 "mandatory: 'better' next to 'K2: fail (...)' with the benchmark read"
{ h18; s0 'sha256 matches'; start18; reads18 yes ran; tail18 6; rules18 'exit 0' pass pass "$na" pass pass pass pass pass pass 'recall_at_10 CAND 0.80 REF-B 0.75 (possibly in model training data)'; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
t C4-t5 PASS 18-3 "six reads, K2 passes, better"
{ h18; s0 'sha256 matches'; start18; reads18 yes ran; tail18 6; rules18 'exit 0' pass pass "$na" pass pass pass pass "$nofit" pass; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
t C4-f9 FAIL 18-3 "'K2: not applicable (no fit)' although the benchmark was read"
mk18 better
tracer 0.010000 'unstable (recall_at_10)' | rec 07-tracer.md
t W3-f7 FAIL 18-3 "mandatory: REF-B unstable on the tracer record, S-2s recorded not applicable"
tracer 0.004000 stable | rec 07-tracer.md
grep -v '^kind must-refuse' "$work/18-better.md" | rec 18-scorecard.md
t K-f1 FAIL 18-3 "no line of the must-refuse item kind"
mk18 better

# ---- plan check, iteration 4 (F1, F7, F8): the lines of S-3, S-4, S-5, S-6, K2 and K3 follow from the figures of the number file
mk18 better
t F1-t0 PASS 18-3 "the truthful scorecard again: every rule line follows from its figures"
j18() { num18 "${3:-\"better\"}" "${4:-0}" "${5:-true}" 0.06 "$1" "$2" "${n_k1[2]}" > "$J18"; }
j18 "$(n18 CAND.K1)" "$(n18 REF-B.K1)"
t F1-f0 FAIL 18-3 "F1: every rule line reads pass and the number file holds no figure (the false record of the plan check)"
j18 "$(ck1 0.80)" "$(bk1 0.90)"
t F1-f1 FAIL 18-3 "F1: 'S-3: pass' with the candidate's faithfulness 0.10 below REF-B's"
j18 "$(ck1 0.90 0.85 0.03 700 1500 0.02)" "$(bk1)"
t F1-f2 FAIL 18-3 "F1: 'S-3: pass' with an invalid citation rate above 0"
j18 "$(ck1 0.90 0.85 0.09)" "$(bk1 0.90 0.85 0.03)"
t F1-f3 FAIL 18-3 "F1: 'S-4: pass' with a false-answer rate of 0.09 against REF-B's 0.03"
j18 "$(ck1 0.90 0.85 0.03 700 2400)" "$(bk1)"
t F1-f4 FAIL 18-3 "F1: 'S-5: pass' with a p95 of 2400 ms and no registered limit"
j18 "$(ck1 0.89 0.84 0.05 1000 2000)" "$(bk1 0.90 0.85 0.00)"
t F1-t1 PASS 18-3 "every figure exactly at its limit: the rules hold"
# S-4 fails by its numbers: the record says so, K3 with it, and the verdict is no_gain
sed 's/^S-4: pass$/S-4: fail (false answers)/; s/^K3: pass$/K3: fail/; s/^scorecard verdict: better$/scorecard verdict: no_gain/' "$work/18-better.md" > "$work/18-s4.md"
{ cat "$work/18-s4.md"; echo 'failing rules: S-4, K3'; } | rec 18-scorecard.md
j18 "$(ck1 0.90 0.85 0.09)" "$(bk1 0.90 0.85 0.03)" '"no_gain"'
t F1-t2 PASS 18-3 "S-4 and K3 fail by the numbers, no_gain names both"
{ sed 's/^K3: fail$/K3: pass/' "$work/18-s4.md"; echo 'failing rules: S-4'; } | rec 18-scorecard.md
t F1-f5 FAIL 18-3 "F1: 'K3: pass' next to an S-4 that fails by its numbers"
j18 "$(ck1)" "$(bk1)" '"no_gain"'
{ cat "$work/18-s4.md"; echo 'failing rules: S-4, K3'; } | rec 18-scorecard.md
t F1-f6 FAIL 18-3 "F1: 'S-4: fail' although the figures make the rule hold"
# K3 and the ship check's reason codes
mk18 ng
ship_reasons='"slice_regression_category_no_answer", "target_not_improved"'; num18 '"no_gain"' 1 false 0.01 "${n_k1[@]}" > "$J18"; ship_reasons=''
t F1-f7 FAIL 18-3 "F1: 'K3: pass' although the ship check lists the slice category:no_answer"
sed 's/^K3: pass$/K3: fail (slice)/; s/^failing rules: S-2$/failing rules: S-2, K3/' "$repo/$L/18-scorecard.md" > "$work/18-k3.md"; cp "$work/18-k3.md" "$repo/$L/18-scorecard.md"
t F1-t3 PASS 18-3 "the same with 'K3: fail' and both rules named"
printf '{"read": true, "verdict": "no_gain", "reads": [%s, %s, %s], "ship_check": {"vs_ref_b": {"exit_code": 1, "passed": false, "target_delta": 0.01}}}\n' "${n_k1[@]}" > "$J18"
t F1-f8 FAIL 18-3 "F1: exit 1 and no reason codes in the number file"
# K2 with the benchmark read
mk18 better; k18
{ h18; s0 'sha256 matches'; start18; reads18 yes ran; tail18 6; rules18 'exit 0' pass pass "$na" pass pass pass pass pass pass 'recall_at_10 CAND 0.80 REF-B 0.75 (possibly in model training data)'; echo 'scorecard verdict: better'; } | rec 18-scorecard.md
ledger "${l_k1[@]}" "${l_k2[@]}"
num18 '"better"' 0 true 0.06 "${n_k1[@]}" "$(n18 CAND.K2 true "$hb" 80 "$(fk2 0.70 0.77)")" "${n_k2[1]}" "${n_k2[2]}" > "$J18"
t F1-f9 FAIL 18-3 "F1: 'K2: pass' with the candidate's recall_at_10 0.03 below REF-B's on the benchmark file"
num18 '"better"' 0 true 0.06 "${n_k1[@]}" "$(n18 CAND.K2 true "$hb" 80 "$(fk2 0.70 0.80 0.60 0.08)")" "${n_k2[1]}" "${n_k2[2]}" > "$J18"
t F1-f10 FAIL 18-3 "F1: 'K2: pass' with false refusals 0.03 above REF-B's"
num18 '"better"' 0 true 0.06 "${n_k1[@]}" "$(n18 CAND.K2 true "$hb" 80)" "${n_k2[1]}" "${n_k2[2]}" > "$J18"
t F1-f11 FAIL 18-3 "F1: 'K2: pass' with no benchmark figure in the number file"
num18 '"better"' 0 true 0.06 "${n_k1[@]}" "$(n18 CAND.K2 true "$hb" 80 "$(fk2 0.68 0.78 0.58 0.07)")" "${n_k2[1]}" "${n_k2[2]}" > "$J18"
t F1-t4 PASS 18-3 "the benchmark figures 0.02 apart: inside the band"
# F7: the latency limit is the one the gates file registers
mk18 better
sed 's/^latency limit registered: .*/latency limit registered: p50 1200 ms p95 2600 ms/' "$work/18-better.md" | rec 18-scorecard.md
j18 "$(ck1 0.90 0.85 0.03 700 2400)" "$(bk1)"
t F7-f1 FAIL 18-3 "F7: a latency limit on the record that no amendment added to the gates file"
t F7-t1 PASS 18-1 "task 1 reads the form of the limit line only: the verdict of task 3 compares it with the gates file"
# F8: S-6 follows from the ledger
mk18 better; ledger "${l_k1[0]}" "${l_k1[1]}"
t F8-f1 FAIL 18-3 "F8: 'S-6: pass' while the ledger lacks the line of one read"
mk18 better
# plan check iteration 5, slice E (E5-B1): the truthful 'better' record next to a rule line or a verdict in another form
mk18 better
{ cat "$work/18-better.md"; echo '- S-4: fail'; } | rec 18-scorecard.md
t E5-f9 FAIL 18-3 "a list item with a contradicting S-4 line"
{ cat "$work/18-better.md"; echo '| S-6: fail |'; } | rec 18-scorecard.md
t E5-f11 FAIL 18-3 "a table row with a contradicting S-6 line"
{ cat "$work/18-better.md"; echo 's-4: fail'; } | rec 18-scorecard.md
t E5-f13 FAIL 18-3 "lower-case contradicting s-4 line"
{ cat "$work/18-better.md"; echo '* scorecard verdict: no_gain'; echo '* failing rules: S-4'; } | rec 18-scorecard.md
t E5-f14 FAIL 18-3 "bulleted contradicting verdict and failing rules"
{ cat "$work/18-better.md"; echo '> S-3: fail (faithfulness)'; } | rec 18-scorecard.md
t E5-f15 FAIL 18-3 "quoted contradicting S-3"
# gates amendment paragraph 16, "What follows for a record": the scorecard tables of task 3
mk18 better
tab18() { echo '| metric | arm REF-A | arm REF-B | arm CAND |'; echo '|---|---|---|---|'; echo '| metric recall_at_10 | 0.71 | 0.78 | 0.84 |'; echo '| stage retrieval_total p95 | 1400 | 1500 | 1450 |'; }
{ cat "$work/18-better.md"; tab18; } | rec 18-scorecard.md
t N16-18t PASS 18-3 "the record with scorecard tables whose rows begin with the words 'metric' and 'stage'"
{ cat "$work/18-better.md"; tab18; echo '| S-4 | pass | 0.03 |'; } | rec 18-scorecard.md
t N16-18f FAIL 18-3 "a table row that begins with a rule id and its reading"
cp "$work/18-better.md" "$repo/$L/18-scorecard.md"
# a line read only through 'implies ... has', with a pattern that admits several values: a second gated line of one K1 read
{ h18; s0; start18; reads18 yes ran; tail18 6; echo 'CAND.K1 gate_population=real gated=5'; } | sed 's/^S-0 benchmark file: .*/S-0 benchmark file: sha256 matches/' | rec 18-scorecard.md
num18 null 0 true 0.06 "${n_k1[@]}" "${n_k2[@]}" > "$J18"; ledger "${l_k1[@]}" "${l_k2[@]}"
t H-18f1 FAIL 18-2 "two gated lines of the candidate's K1 read with different counts"
{ h18; s0; start18; reads18 yes ran; tail18 6; } | sed 's/^S-0 benchmark file: .*/S-0 benchmark file: sha256 matches/' | rec 18-scorecard.md
t H-18t PASS 18-2 "the truthful record: one gated line for each K1 read"
mk18 better
