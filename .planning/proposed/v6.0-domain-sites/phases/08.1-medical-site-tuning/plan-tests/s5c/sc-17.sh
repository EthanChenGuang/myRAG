# plan 08.1-17: the candidate record. cmds: 17-1 (arm table, class lines, copies, spend), 17-2 (sensitivity read)
H17='headroom: shown (default pool recall at 50 = 0.91)'; H17N='headroom: not shown (default pool recall at 50 = 0.97)'
NLC='fine-tune arm: not run (no licensed training corpus)'
POP17='verdict population: items=168 general=56 colloquial=56 no_answer=56'; KN17='benchmark kind: no fit (owner decision)'
PN17='prompt with notice: not adopted (owner decision M6)'
CAL17=('calibration subject: V3 (candidate)' 'similarity floor fit status: calibrated' 'calibration applied: no' 'calibration cells: 2')
# the source records of the earlier plans, as far as this plan reads them
src17() {
  echo 'READINESS spend: $1.20' | rec 04-readiness.md
  { echo 'review path: works'; echo 'REVIEW spend: $0.00'; } | rec 05-review-setup.md
  { echo "$MAN"; echo "$KN17"; } | rec 06-benchmark.md
  { tracer 0.004000 stable; echo 'TRACER spend: $2.10'; } | rec 07-tracer.md
  { echo "$H17"; echo 'MEMORY spend: $0.80'; } | rec 08-in-memory.md
  echo 'QUERY spend: $1.05' | rec 09-query-arms.md
  { echo 'import recorded'; echo 'STRUCT-DATA spend: $0.00'; } | rec 10-structure-data.md
  { run_line V2 yes; echo 'STRUCT spend: $3.40'; } | rec 11-structure-arm.md
  echo 'TERMS: not run (owner decision)' | rec 12-dictionary-arm.md
  { echo 'candidate if E1 confirmed: V3'; echo 'candidate if E1 pending: L1'; printf '%s\n' "${CAL17[@]}"; echo 'calibration cell it|quality: fit fitted cell calibrated'; echo 'calibration cell it|fast: fit cap_not_met cell uncalibrated'; echo 'COMBINED spend: $0.90'; } | rec 13-candidate.md
  echo "$PN17" | rec 14-answers.md
  { reg_block; echo 'leakage check: training documents=4200 in VERDICT=0 in SELECT=0 evidence documents of the selection population=0'; echo 'leakage: none found'; echo 'CLOSING: not run (cap)'; } | rec 22-closing.md  # plan 08.1-22 (gates amendment paragraph 29): here it ended without a cap; the leakage lines stand in every outcome
  { reg_block; echo "$H17"; echo 'C1: use: yes with condition (2026-11-28)'; echo "$NLC"; } | rec 15-finetune.md
  { reg_block; echo 'golden v1 review no-answer: rejected 4 of 40 [0.040, 0.231]'; echo 'golden v1 review multi-evidence: rejected 6 of 98 [0.028, 0.127]'; echo 'golden v1 review seeded: rejected 3 of 60 [0.017, 0.137]'
    echo "$POP17"; echo 'slices below 51: none'; echo "verdict file sha256: $hb"; echo 'real set v1 frozen: 2026-12-15'; echo "$KN17"; } | rec 16-real-set.md
}
SP17=('READINESS spend: $1.20' 'REVIEW spend: $0.00' 'TRACER spend: $2.10' 'MEMORY spend: $0.80' 'QUERY spend: $1.05' 'STRUCT-DATA spend: $0.00' 'STRUCT spend: $3.40' 'COMBINED spend: $0.90')
# a1 [fine-tune outcome in the class line] [copied fine-tune line] [total]
# the arm table of task 1 (stage 8a): every arm label with its run or not-run line, its reading against REF-B, its selection
# line and its record, in table rows and not on lines of their own; the calibration cell lines of plan 13 stand in the row
# of the subject. No check of plans 17 and 18 reads a run, reading or selection line in this record.
tab17() {
  echo '| Arm | Run or not-run line | Reading against REF-B | Selection | Record | Note |'; echo '|-----|---------------------|-----------------------|-----------|--------|------|'
  echo "| REF-A | $(run_line REF-A.1 yes) | | | 07-tracer.md | |"; echo "| REF-B | $(run_line REF-B.1 yes) | | | 07-tracer.md | |"
  echo "| V0 | $(run_line V0 yes) | V0 vs REF-B recall_at_10: no difference shown | V0 selection: not kept (rule 1) | 07-tracer.md | egress pending confirmation |"
  echo "| V2 | $(run_line V2 yes) | V2 vs REF-B recall_at_10: shown better | V2 selection: kept | 11-structure-arm.md | egress pending confirmation |"
  echo "| V3 | $(run_line V3 yes) | V3 vs REF-B recall_at_10: shown better | V3 selection: kept | 11-structure-arm.md | egress pending confirmation; calibration cell it\\|quality: fit fitted cell calibrated; calibration cell it\\|fast: fit cap_not_met cell uncalibrated |"
  echo '| V5 | V5: not run (owner decision) | | V5 selection: not kept (not run) | 12-dictionary-arm.md | egress pending confirmation |'
  echo "| L1 | $(run_line L1 yes) | L1 vs REF-B recall_at_10: no difference shown | L1 selection: kept | 09-query-arms.md | |"
  echo '| A-CAND-P | A-CAND-P: not run (owner decision) | | | 14-answers.md | |'
}
# the lines of gates amendment paragraph 29 (G17-1, owner decision D-53): the provisional line, the embedder line, the two lines of what
# was not run by the owner's decision, and the copy of what plan 08.1-22 left (here its not-run line)
d53() { echo 'results: provisional (no reviewer)'; echo 'embedder of the candidate lines: default profile (no profile activated)'; echo 'query layer arms: not run (owner decision)'; echo 'Cohere reranker: not run (owner decision)'; echo 'leakage check: training documents=4200 in VERDICT=0 in SELECT=0 evidence documents of the selection population=0'; echo 'leakage: none found'; echo "${D53C:-CLOSING: not run (cap)}"; }
a1() { reg_block; tab17; echo 'class terminologies and classifications: ran'; echo 'class standard documents as corpus: ran'; echo 'class public benchmarks: not run: no fit (owner decision)'
  echo "class domain models: ran (fine-tune arm: ${1:-not run (no licensed training corpus)})"
  echo 'candidate if E1 confirmed: V3'; echo 'candidate if E1 pending: L1'; printf '%s\n' "${CAL17[@]}"; echo "$PN17"; echo "${2:-$NLC}"; echo "$H17"; echo "$MAN"
  echo "$POP17"; echo 'slices below 51: none'; echo "$KN17"; printf '%s\n' "${SP17[@]}"; echo "spend total: \$${3:-9.45}"; echo 'capability requests met: 3, 7'; d53; echo 'arm table built'; }
a2() { echo "sensitivity read: ${1:-same candidate}"; [ "${2:-9}" = - ] || echo "sensitivity read items left out: ${2:-9}"; echo 'the first read binds'; echo 'candidate record built'; }

egress; licence; src17
a1 | rec 17-candidate-record.md
t 17a1 PASS 17-1 'the fine-tune outcome no licensed training corpus, reported in the class line'
a1 | sed 's/^class domain models: .*/class domain models: ran/' | rec 17-candidate-record.md
t 17a2 FAIL 17-1 'the class line of the domain models names no fine-tune outcome'
a1 'not run (owner decision)' | rec 17-candidate-record.md
t 17a3 FAIL 17-1 'the class line names another not-run reason than plan 15'
a1 'within band' | rec 17-candidate-record.md
t 17a4 FAIL 17-1 'the class line names a bundle reading although the arm did not run'
a1 'failed' | rec 17-candidate-record.md
t 17a20 FAIL 17-1 'the class line calls the outcome a failure'
a1 'not run (cap)' 'fine-tune arm: not run (cap)' | rec 17-candidate-record.md
t 17a6 FAIL 17-1 'the copied fine-tune line differs from plan 15'
a1 | grep -v '^fine-tune arm: not run' | rec 17-candidate-record.md
t 17a6b FAIL 17-1 'no copied fine-tune line'
a1 | sed 's/^candidate if E1 confirmed: V3/candidate if E1 confirmed: V4/' | rec 17-candidate-record.md
t 17a7 FAIL 17-1 'a copied candidate line differs from plan 13'
a1 '' '' 9.00 | rec 17-candidate-record.md
t 17a9 FAIL 17-1 'the spend total is not the sum of the copied spend lines'
a1 '' '' 9.05 | sed 's/^STRUCT spend: \$3\.40/STRUCT spend: $3.00/' | rec 17-candidate-record.md
t 17a10 FAIL 17-1 'a copied spend line differs from its record'
{ a1 '' '' 10.45 | grep -v '^arm table built'; echo 'TERMS spend: $1.00'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17a11 FAIL 17-1 'a spend line here without one in the label record'
a1 '' '' 6.05 | grep -v '^STRUCT spend' | rec 17-candidate-record.md
t 17a12 FAIL 17-1 'a label with spend in its record has no line here'
a1 | grep -v '^REVIEW spend' | rec 17-candidate-record.md
t 17a12b FAIL 17-1 'F5: a label whose record holds a spend line of 0.00 has no line here'
a1 | grep -v '^spend total' | rec 17-candidate-record.md
t 17a9b FAIL 17-1 'no spend total'
a1 | sed "s/^$H17\$/$H17N/" | rec 17-candidate-record.md
t 17a13 FAIL 17-1 'the copied headroom line differs from plan 08'
a1 | sed 's/^prompt with notice: .*/prompt with notice: adopted/' | rec 17-candidate-record.md
t 17a14 FAIL 17-1 'the copied prompt line differs from plan 14'
a1 | sed 's/^verdict population: items=168/verdict population: items=170/' | rec 17-candidate-record.md
t 17a16 FAIL 17-1 'the copied verdict population differs from plan 16'
a1 | sed 's/^benchmark kind: .*/benchmark kind: fit (80 items)/' | rec 17-candidate-record.md
t 17a16b FAIL 17-1 'the copied benchmark kind differs from plan 16'
a1 | grep -v '^class public benchmarks' | rec 17-candidate-record.md
t 17a18 FAIL 17-1 'no class line of the public benchmarks'
a1 | sed 's/^gates commit: .*/gates commit: 0000000/' | rec 17-candidate-record.md
t 17a19 FAIL 17-1 'the record names a commit that is not the gates commit'
a1 | grep -v '^capability requests met' | rec 17-candidate-record.md
t 17a22 FAIL 17-1 'no requests line'
{ echo 'candidate if E1 confirmed: V3'; echo 'candidate if E1 pending: V3'; printf '%s\n' "${CAL17[@]}"; echo 'COMBINED spend: $0.90'; } | rec 13-candidate.md
a1 | sed 's/^candidate if E1 pending: L1/candidate if E1 pending: V3/' | rec 17-candidate-record.md
t 17a8 FAIL 17-1 'a V arm on the pending line'
src17
a1 | sed "s/^manifest in force: .*/manifest in force: v2 sha256 $hc files=1010/" | rec 17-candidate-record.md
t 17a15 FAIL 17-1 'the manifest line differs from the tracer record'
MAN="manifest in force: v2 sha256 $hc files=1010"; src17; a1 | rec 17-candidate-record.md
t 17a15b PASS 17-1 'the tracer record carries version 2: its line, copied'
MAN="manifest in force: v1 sha256 $hb files=985"; src17
echo 'MEMORY: not run (owner decision)' | rec 08-in-memory.md
{ reg_block; echo 'fine-tune arm: not run (owner decision)'; } | rec 15-finetune.md
a1 'not run (owner decision)' 'fine-tune arm: not run (owner decision)' 8.65 | grep -v -E '^(headroom: |MEMORY spend)' | rec 17-candidate-record.md
t 17a23 PASS 17-1 'plan 08 wrote no headroom line: none is written here'
a1 'not run (owner decision)' 'fine-tune arm: not run (owner decision)' 8.65 | grep -v '^MEMORY spend' | rec 17-candidate-record.md
t 17a23b FAIL 17-1 'a headroom line here although plan 08 wrote none'
src17
{ reg_block; echo "$H17"; echo 'fine-tune bundle reading: better beyond band'; echo 'FT-DATA spend: $3.60'; echo 'FT-TRAIN spend: $7.80'; } | rec 15-finetune.md
{ a1 'better beyond band' 'fine-tune bundle reading: better beyond band' 20.85 | grep -v '^arm table built'; echo 'FT-DATA spend: $3.60'; echo 'FT-TRAIN spend: $7.80'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17a5 PASS 17-1 'a fine-tune arm that ran: its bundle reading in the class line, both spends copied'
{ a1 'not run (no licensed training corpus)' 'fine-tune bundle reading: better beyond band' 20.85 | grep -v '^arm table built'; echo 'FT-DATA spend: $3.60'; echo 'FT-TRAIN spend: $7.80'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17a5b FAIL 17-1 'the arm ran and the class line says it did not'
{ echo "$H17N"; echo 'MEMORY spend: $0.80'; } | rec 08-in-memory.md
{ reg_block; echo "$H17N"; echo 'fine-tune arm: not run (no headroom)'; } | rec 15-finetune.md
a1 'not run (no headroom)' 'fine-tune arm: not run (no headroom)' | sed "s/^$H17\$/$H17N/" | rec 17-candidate-record.md
t 17a21 PASS 17-1 'no headroom: the class ran by its readings, the fine-tune outcome is reported next to it'
a1 'not run (no headroom)' 'fine-tune arm: not run (no headroom)' | sed "s/^$H17\$/$H17N/; s/^class domain models: ran /class domain models: not run: no experiment of the class ran /" | rec 17-candidate-record.md
t 17a21b FAIL 17-1 'F3: the class of the domain models recorded not run although the tracer and the in-memory record hold readings'
src17
echo 'G16: not met: no reviewer' | rec 16-real-set.md
a1 | rec 17-candidate-record.md
t 17a17 FAIL 17-1 'real-set lines here although plan 16 froze nothing'
a1 | grep -v -E '^(verdict population|slices below 51|benchmark kind)' | rec 17-candidate-record.md
t 17a17c FAIL 17-1 'F3: plan 16 froze nothing, and the class line still names a no-fit reason'
NF17='s/^class public benchmarks: .*/class public benchmarks: not run: real set not frozen/'
a1 | grep -v -E '^(verdict population|slices below 51|benchmark kind)' | sed "$NF17" | rec 17-candidate-record.md
t 17a17b PASS 17-1 'plan 16 froze nothing: no real-set line here, the class line says so'

# ---- task 2: the sensitivity read
src17
{ a1; a2; } | rec 17-candidate-record.md
t 17b1 PASS 17-2 'same candidate, 9 items left out of 13 rejected'
t 17b1a PASS 17-1 'the finished record on the task 1 check'
{ a1; a2 'same candidate' 20; } | rec 17-candidate-record.md
t 17b2 FAIL 17-2 'more items left out than the reviewer rejected'
{ a1; a2 'same candidate' -; } | rec 17-candidate-record.md
t 17b3 FAIL 17-2 'a read without its items line'
{ a1; a2 'different candidate (confirmed V1, pending L1)'; } | rec 17-candidate-record.md
t 17b4 PASS 17-2 'a different candidate, named'
{ a1; a2 'different candidate (confirmed V3, pending L1)'; } | rec 17-candidate-record.md
t 17b5 FAIL 17-2 'different candidate that names the copied pair'
{ a1; a2 'not available (no rejection list)' -; } | rec 17-candidate-record.md
t 17b6 FAIL 17-2 'no rejection list although plan 16 holds the review lines'
{ a1; a2 'not available (scorer refuses a filtered set)' -; } | rec 17-candidate-record.md
t 17b8 PASS 17-2 'the scorer refused a filtered set'
{ a1; a2 'not available (scorer refuses a filtered set)' 9; } | rec 17-candidate-record.md
t 17b8b FAIL 17-2 'not available, and an items line'
{ a1; a2 | grep -v '^the first read binds'; } | rec 17-candidate-record.md
t 17b10 FAIL 17-2 'no binding line'
{ a1 | sed 's/^candidate if E1 pending: L1/candidate if E1 pending: L2/'; a2; } | rec 17-candidate-record.md
t 17b11 FAIL 17-2 'a candidate line changed after the copy'
{ a1; a2; echo 'sensitivity read: different candidate (confirmed V1, pending L1)'; } | rec 17-candidate-record.md
t 17b12 FAIL 17-2 'two sensitivity lines'
{ a1 | grep -v '^arm table built'; echo 'sensitivity read: same candidate'; echo 'arm table built'; a2 | grep -v '^sensitivity read: '; } | rec 17-candidate-record.md
t 17b13 FAIL 17-2 'the sensitivity line lies above the closing line of task 1'
{ a1; a2 | grep -v '^candidate record built'; } | rec 17-candidate-record.md
t 17b14 FAIL 17-2 'no closing line'
echo 'G16: not met: no reviewer' | rec 16-real-set.md
{ a1 | grep -v -E '^(verdict population|slices below 51|benchmark kind)' | sed "$NF17"; a2 'not available (no rejection list)' -; } | rec 17-candidate-record.md
t 17b7 PASS 17-2 'no reviewer: no rejection list'
{ a1 | grep -v -E '^(verdict population|slices below 51|benchmark kind)'; a2 'not available (scorer refuses a filtered set)' -; } | rec 17-candidate-record.md
t 17b9 FAIL 17-2 'scorer refuses although no rejection list can exist'
{ a1 | grep -v -E '^(verdict population|slices below 51|benchmark kind)'; a2; } | rec 17-candidate-record.md
t 17b9b FAIL 17-2 'a read although no rejection list can exist'
src17
{ echo "$MAN"; echo 'benchmark kind: no fit (owner decision)'; } | rec 06-benchmark.md; tracer 0.004000 stable | rec 07-tracer.md

# the outcomes registered with amendment paragraph 14, named in the class line as plan 15 has them
src17
{ echo 'MEMORY: not run (owner decision)'; } | rec 08-in-memory.md
{ reg_block; echo 'MEMORY: not run (owner decision)'; echo 'fine-tune arm: not run (headroom not measured)'; } | rec 15-finetune.md
a1 'not run (headroom not measured)' 'fine-tune arm: not run (headroom not measured)' 8.65 | grep -v '^headroom: ' | grep -v '^MEMORY spend' | rec 17-candidate-record.md
t 17e1 PASS 17-1 'plan 08 without a reading: the class line names headroom not measured, no headroom line is copied'
a1 'not run (no headroom)' 'fine-tune arm: not run (headroom not measured)' 8.65 | grep -v '^headroom: ' | grep -v '^MEMORY spend' | rec 17-candidate-record.md
t 17e2 FAIL 17-1 'the class line names no headroom where plan 15 says headroom not measured'
src17
{ reg_block; echo "$H17"; echo 'train-role check: non-train documents in bundle train split = 3'; echo 'fine-tune arm: not run (training guard)'; echo 'FT-DATA spend: $0.00'; } | rec 15-finetune.md
{ a1 'not run (training guard)' 'fine-tune arm: not run (training guard)' | grep -v '^arm table built'; echo 'FT-DATA spend: $0.00'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17e3 PASS 17-1 'the class line names the training guard stop'
{ reg_block; echo "$H17"; echo 'mining audit: above its limit (exit 6)'; echo 'fine-tune arm: not run (mining audit)'; echo 'FT-DATA spend: $3.60'; } | rec 15-finetune.md
{ a1 'not run (mining audit)' 'fine-tune arm: not run (mining audit)' 13.05 | grep -v '^arm table built'; echo 'FT-DATA spend: $3.60'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17e4 PASS 17-1 'the class line names the mining audit stop, with the data spend copied'
a1 'not run (tool refusal)' 'fine-tune arm: not run (mining audit)' | rec 17-candidate-record.md
t 17e5 FAIL 17-1 'a reason outside the eight in the class line'
src17

# ---- plan check, iteration 4 (F3, F4, F5): class lines tied to their sources, copied calibration and slice lines, spend counts
src17; a1 | rec 17-candidate-record.md
t 17f0 PASS 17-1 'the truthful record again'
a1 | sed 's/^class public benchmarks: .*/class public benchmarks: ran/' | rec 17-candidate-record.md
t 17f1 FAIL 17-1 'F3: class public benchmarks ran, next to benchmark kind: no fit in plan 16'
a1 | sed 's/^class public benchmarks: .*/class public benchmarks: not run: no fit (fewer than 51 fitting items)/' | rec 17-candidate-record.md
t 17f2 FAIL 17-1 'F3: the no-fit reason of the class line is not the one of plan 16'
a1 | sed 's/^class public benchmarks: .*/class public benchmarks: not run: the owner said so/' | rec 17-candidate-record.md
t 17f3 FAIL 17-1 'F3: a class line of the public benchmarks outside its forms'
a1 | sed 's/^class standard documents as corpus: ran/class standard documents as corpus: not run: owner decision/' | rec 17-candidate-record.md
t 17f4 FAIL 17-1 'F3: standard documents recorded not run although a structure arm has a valid run'
a1 | sed 's/^class terminologies and classifications: ran/class terminologies and classifications: not run: owner decision/' | rec 17-candidate-record.md
t 17f5 FAIL 17-1 'F3: terminologies recorded not run although the attribute import is recorded'
echo 'STRUCT-DATA spend: $0.00' | rec 10-structure-data.md
t 17f6 PASS 17-1 'no dictionary run and no attribute import: the class did not run, with its reason'
a1 | rec 17-candidate-record.md
t 17f7 FAIL 17-1 'F3: terminologies recorded ran with no valid V5 or L5 run and no import'
src17
echo 'STRUCT spend: $3.40' | rec 11-structure-arm.md; a1 | rec 17-candidate-record.md
t 17f8 FAIL 17-1 'F3: standard documents recorded ran with no valid structure run and manifest version 1'
src17
{ reg_block; echo "$POP17"; echo 'slices below 51: none'; echo "verdict file sha256: $hb"; echo 'real set v1 frozen: 2026-12-15'; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
a1 | sed 's/^class public benchmarks: .*/class public benchmarks: ran/; s/^benchmark kind: .*/benchmark kind: fit (80 items)/' | rec 17-candidate-record.md
t 17f9 PASS 17-1 'the benchmark kind is fit: the class ran'
a1 | sed 's/^benchmark kind: .*/benchmark kind: fit (80 items)/' | rec 17-candidate-record.md
t 17f10 FAIL 17-1 'F3: the benchmark kind is fit and the class line reads not run'
# F4: the calibration lines and the slice lines are copies
src17
a1 | grep -v '^calibration applied' | rec 17-candidate-record.md
t 17f11 FAIL 17-1 'F4: a calibration line of plan 13 is not copied'
a1 | sed 's/^similarity floor fit status: calibrated/similarity floor fit status: uncalibrated/' | rec 17-candidate-record.md
t 17f12 FAIL 17-1 'F4: a copied calibration line differs from plan 13'
a1 | sed 's/^calibration cells: 2/calibration: not applicable (relative scores)/' | rec 17-candidate-record.md
t 17f13 FAIL 17-1 'F4: the cells line replaced by the not-applicable line plan 13 does not hold'
POPL='verdict population: items=140 general=56 colloquial=35 no_answer=49'
{ reg_block; echo "$POPL"; echo 'slice below 51: colloquial n=35'; echo 'slice below 51: no_answer n=49'; echo "verdict file sha256: $hb"; echo 'real set v1 frozen: 2026-12-15'; echo "$KN17"; } | rec 16-real-set.md
SL17="s/^verdict population: .*/$POPL/"
a1 | sed "$SL17" | rec 17-candidate-record.md
t 17f14 FAIL 17-1 'F4: plan 16 holds two slice lines, this record says none'
{ a1 | sed "$SL17" | grep -v -E '^(slices below 51|arm table built)'; echo 'slice below 51: colloquial n=35'; echo 'slice below 51: no_answer n=49'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17f15 PASS 17-1 'both slice lines of plan 16, copied'
{ a1 | sed "$SL17" | grep -v -E '^(slices below 51|arm table built)'; echo 'slice below 51: colloquial n=35'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17f16 FAIL 17-1 'F4: one of the two slice lines is missing'
{ a1 | sed "$SL17" | grep -v -E '^(slices below 51|arm table built)'; echo 'slice below 51: colloquial n=40'; echo 'slice below 51: no_answer n=49'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17f17 FAIL 17-1 'F4: a slice line with another count than plan 16'
{ a1 | sed "$SL17" | grep -v -E '^(slices below 51|arm table built)'; echo 'slice below 51: colloquial n=35'; echo 'slice below 51: no_answer n=49'; echo 'slice below 51: answers n=3'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17f18 FAIL 17-1 'F4: a slice line plan 16 does not hold'
# F5: a spend line stands here exactly when the label record holds one
src17
{ a1 | grep -v '^arm table built'; echo 'TERMS spend: $0.00'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17f19 FAIL 17-1 'F5: a spend line of 0.00 for a label whose record holds none'
src17
# gates amendment paragraph 16, "What follows for a record": the arm table of task 1 (tab17, above) begins each row with the arm's
# label, which no check reads here. A row or a cell that begins with a key the checks of plans 17 and 18 read in this record fails.
src17
{ a1 | grep -v '^arm table built'; echo '| STRUCT spend | $3.40 | 11-structure-arm.md |'; echo 'arm table built'; } | rec 17-candidate-record.md
t N16-17f1 FAIL 17-1 "a table row that begins with the key of a copied spend line"
{ a1 | grep -v '^arm table built'; echo '| class domain models | ran | 07-tracer.md |'; echo 'arm table built'; } | rec 17-candidate-record.md
t N16-17f2 FAIL 17-1 "a table row that begins with the key of a class line"
{ a1 | grep -v '^arm table built'; echo '| V3 | candidate if E1 confirmed: V3 | 13-candidate.md |'; echo 'arm table built'; } | rec 17-candidate-record.md
t N16-17f3 FAIL 17-1 "a table cell that holds a copied candidate line"
a1 | rec 17-candidate-record.md
t N16-17t PASS 17-1 "the truthful record with its arm table (rows begin with the arm's label)"

# ---- gates amendment paragraph 20: the confirmation lines of plan 08.1-21 are copied next to the headroom line, and the
# two new outcomes of the fine-tune arm are reported like the other eight

src17
FH17='formal headroom: not shown (default pool recall at 50 = 0.975)'; OV17='headroom confirmation: overturned (re-measured)'
{ echo "$H17"; echo "$FH17"; echo "$OV17"; echo 'MEMORY spend: $0.80'; } | rec 08-in-memory.md
{ reg_block; echo "$H17"; echo "$OV17"; echo 'fine-tune arm: not run (headroom overturned)'; } | rec 15-finetune.md
{ a1 'not run (headroom overturned)' 'fine-tune arm: not run (headroom overturned)' | grep -v '^arm table built'; echo "$FH17"; echo "$OV17"; echo 'arm table built'; } | rec 17-candidate-record.md
t 17p1 PASS 17-1 'an overturned headroom reading: both lines of plan 08.1-21 copied, the outcome in the class line'
a1 'not run (headroom overturned)' 'fine-tune arm: not run (headroom overturned)' | rec 17-candidate-record.md
t 17p2 FAIL 17-1 'the in-memory record holds a confirmation line and a formal line, and this record copies neither'
{ a1 'not run (headroom overturned)' 'fine-tune arm: not run (headroom overturned)' | grep -v '^arm table built'; echo "$FH17"; echo 'headroom confirmation: confirmed (re-measured)'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17p3 FAIL 17-1 'the copied confirmation line reads confirmed where the in-memory record reads overturned'
src17
{ reg_block; echo "$H17"; echo 'fine-tune arm: not run (subset too small)'; } | rec 15-finetune.md
a1 'not run (subset too small)' 'fine-tune arm: not run (subset too small)' | rec 17-candidate-record.md
t 17p4 PASS 17-1 'subset too small: reported as an outcome of the fine-tune arm'
{ a1 'not run (subset too small)' 'fine-tune arm: not run (subset too small)' | grep -v '^arm table built'; echo 'headroom confirmation: confirmed (same export)'; echo 'arm table built'; } | rec 17-candidate-record.md
t 17p5 FAIL 17-1 'a confirmation line here that the in-memory record does not hold'
src17

# gates amendment paragraph 29 (G17-1 as amended; owner decision D-53): the embedder line, the copies of the screen and of the closing,
# the two not-run lines, the provisional line
src17; a1 | rec 17-candidate-record.md
t 17d1 PASS 17-1 'the closing ended without a cap: its not-run line copied, no screen in the in-memory record'
a1 | grep -v '^embedder of the candidate lines' | rec 17-candidate-record.md
t 17d2 FAIL 17-1 'D-53: no line that says which embedder the candidate lines rest on'
a1 | grep -v '^query layer arms' | rec 17-candidate-record.md
t 17d3 FAIL 17-1 'D-53: the query layer was not run and the record does not say so'
a1 | grep -v '^Cohere reranker' | rec 17-candidate-record.md
t 17d4 FAIL 17-1 'D-53: the Cohere reranker was not run and the record does not say so'
a1 | grep -v '^results: provisional' | rec 17-candidate-record.md
t 17d5 FAIL 17-1 'no reviewer yet, and the candidate record has no provisional line'
a1 | grep -v '^CLOSING: not run' | rec 17-candidate-record.md
t 17d6 FAIL 17-1 'the not-run line of plan 08.1-22 is not copied'
{ a1; echo 'screen challenger: M10'; echo 'screen runner-up: none'; } | rec 17-candidate-record.md
t 17d7 FAIL 17-1 'a challenger line here that the in-memory record does not hold'
{ echo "$H17"; echo 'MEMORY spend: $0.80'; echo 'screen default: recall_at_10=0.880 mrr_at_10=0.790 doc_at_1=0.720 pool recall@50=0.912'; echo 'screen challenger: M10'; echo 'screen runner-up: none'; } | rec 08-in-memory.md
{ reg_block; echo 'leakage check: training documents=4200 in VERDICT=0 in SELECT=0 evidence documents of the selection population=0'; echo 'leakage: none found'; echo 'closing subject: V3'; echo 'final model: M10'; echo 'closing configuration: chunk structure, header'; echo 'removal flag: none'; echo 'fine-tuned entry: not available (no tuned model)'; echo 'CLOSING spend: $8.70'; } | rec 22-closing.md
D53C="$(printf 'screen challenger: M10\nscreen runner-up: none\nclosing subject: V3\nfinal model: M10\nclosing configuration: chunk structure, header\nremoval flag: none\nfine-tuned entry: not available (no tuned model)\nCLOSING spend: $8.70')"
a1 '' '' 18.15 | rec 17-candidate-record.md
t 17d8 PASS 17-1 'the screen named a challenger and the closing ran: the copied lines of the screen and of the closing, the CLOSING spend in the total'
a1 '' '' 18.15 | sed 's/^closing configuration: .*/closing configuration: chunk structure, header, dictionary/' | rec 17-candidate-record.md
t 17d9 FAIL 17-1 'the copied closing configuration differs from the record of plan 08.1-22'
a1 '' '' 18.15 | sed 's/^screen challenger: M10/screen challenger: none/' | rec 17-candidate-record.md
t 17d10 FAIL 17-1 'the copied challenger line differs from the in-memory record'
a1 '' '' 18.15 | grep -v '^final model' | rec 17-candidate-record.md
t 17d11 FAIL 17-1 'the final model of the closing is not copied'
a1 '' '' 9.45 | grep -v '^CLOSING spend' | rec 17-candidate-record.md
t 17d12 FAIL 17-1 'the closing spent and its spend line is not copied'
a1 '' '' 18.15 | grep -v '^leakage check' | rec 17-candidate-record.md
t 17d13 FAIL 17-1 'round 1: the leakage line of plan 08.1-22 is not copied'
a1 '' '' 18.15 | sed 's/^removal flag: none/removal flag: header on M10/' | rec 17-candidate-record.md
t 17d14 FAIL 17-1 'round 1: the copied removal flag differs from the record of plan 08.1-22'
a1 '' '' 18.15 | grep -v '^closing subject' | rec 17-candidate-record.md
t 17d15 FAIL 17-1 'round 1: the subject of the closing is not copied'
{ reg_block; echo 'leakage check: training documents=4200 in VERDICT=0 in SELECT=0 evidence documents of the selection population=0'; echo 'leakage: none found'; echo 'closing subject: V9'; echo 'final model: M10'; echo 'closing configuration: chunk structure, header'; echo 'removal flag: dictionary on M10'; echo 'fine-tuned entry: not available (no tuned model)'; echo 'CLOSING spend: $8.70'; } | rec 22-closing.md
D53C="$(printf 'screen challenger: M10\nscreen runner-up: none\nclosing subject: V9\nfinal model: M10\nclosing configuration: chunk structure, header\nremoval flag: dictionary on M10\nfine-tuned entry: not available (no tuned model)\nCLOSING spend: $8.70')"
a1 '' '' 18.15 | rec 17-candidate-record.md
t 17d16 PASS 17-1 'round 1: a lever of the candidate does not hold on the final model: the flag is copied'
{ reg_block; echo 'leakage check: training documents=4200 in VERDICT=0 in SELECT=0 evidence documents of the selection population=0'; echo 'leakage: none found'; echo 'closing subject: none (no candidate)'; echo 'closing on the candidate: not run (no candidate)'; echo 'fine-tuned entry: not available (no tuned model)'; echo 'CLOSING spend: $8.70'; } | rec 22-closing.md
D53C="$(printf 'screen challenger: M10\nscreen runner-up: none\nclosing subject: none (no candidate)\nclosing on the candidate: not run (no candidate)\nfine-tuned entry: not available (no tuned model)\nCLOSING spend: $8.70')"
a1 '' '' 18.15 | rec 17-candidate-record.md
t 17d17 PASS 17-1 'round 1: plan 08.1-13 named no candidate: the not-run line of the closing on the candidate, no final model'
{ a1 '' '' 18.15; echo 'final model: M10'; } | rec 17-candidate-record.md
t 17d18 FAIL 17-1 'round 1: no candidate, and a final model on the candidate record'
{ reg_block; echo 'leakage check: not made (no bundle)'; echo 'leakage: not checked'; echo 'CLOSING: not run (cap)'; } | rec 22-closing.md
unset D53C; { reg_block; echo "$H17"; echo 'C1: use: yes with condition (2026-11-28)'; echo "$NLC"; echo 'train-role check: non-train documents in bundle train split = 0'; } | rec 15-finetune.md
a1 | sed -e 's/^leakage check: .*/leakage check: not made (no bundle)/' -e 's/^leakage: .*/leakage: not checked/' | rec 17-candidate-record.md
t 17d19 FAIL 17-1 'round 1: a bundle on the fine-tune record and a leakage line that reads no bundle'
unset D53C; src17
