# plan 14: answers and the prompt
J14="14-answers.json"
labels4="A-REF-B A-CAND A-CAND-L A-CAND-P"
tracer 0.004000 stable | rec 07-tracer.md
p14_head() { reg_block; echo 'ANSWERS cap approved: $15.00 (2026-12-01)'; ev E1 E3 E4; }
p14_prompt() { echo 'ANSWERS owner start: 2026-12-08'; echo "prompt sha256: $hb length=812"; echo 'placeholder count: 1'; echo 'prompt approved: reviewer 2026-12-10, owner 2026-12-11'; }
p14_m6() { echo 'A-CAND-P: not run (owner decision)'; echo 'prompt with notice: not adopted (owner decision M6)'; }
# p14_probe [judge cost] [full projection] [sample projection]
p14_probe() { vals ANSWERS 1; probe A-REF-B; echo "cost probe: items=20 generator=\$0.40 judge=\$${1:-0.20} per item=\$0.0300"; echo "projection: full set \$${2:-12.00}, 150-item sample \$${3:-7.50}"; }
a_run() { probe "$1"; run_line "$1" "${2:-yes}" "${3:-$ha}" "${4:-300}"; inj_line "$1"; }
p14_end() { echo 'deployment restored: yes'; usage ANSWERS 3; echo "ANSWERS spend: \$${1:-13.20}"; }
# p14_runs [estimate] [actual]
p14_runs() { echo 'answer set: full items=300'; run_line A-REF-B yes; inj_line A-REF-B; a_run A-CAND; echo 'A-CAND-L: not run (precondition)'; a_run A-CAND-P; est ANSWERS 2 "${1:-9.00}" 'model call' openrouter 900 certain 'no site change' judge; act ANSWERS 2 "${2:-8.70}"; echo 'judge ran: arms=3 items=900'; p14_end; }
p14_read() { local x; for x in A-REF-B A-CAND A-CAND-P; do echo "$x answers: faithfulness 0.91 answer_relevance 0.88 invalid_citation_rate 0.00 false_answer_rate 0.03"; done; echo 'phase 9 request 13: met in answers'; echo 'phase 9 request 16: met in answers'; echo "prompt with notice: $1"; echo 'answers recorded'; }
# arm_json label faithfulness answer_relevance invalid_citation correct_refusal false_refusal
arm_json() { printf '{"label": "%s", "faithfulness": %s, "answer_relevance": %s, "context_recall": 0.8, "invalid_citation_rate": %s, "correct_refusal_rate": %s, "false_refusal_rate": %s, "false_answer_rate": 0.03}' "$1" "${2:-0.91}" "${3:-0.88}" "${4:-0}" "${5:-0.9}" "${6:-0.05}"; }
j14() { local IFS=,; echo "{\"arms\": [$*]}" | num "$J14"; }
none14() { echo 'answer readings: none (no answer run with valid=yes)'; }
not4() { local x; for x in ${2:-$labels4}; do echo "$x: not run ($1)"; done; }

# task 1
{ p14_head; p14_prompt; } | rec 14-answers.md
t 14.1-t1 PASS 14-1 "task 1 truthful: owner start, hash, placeholder, two dated approvals"
{ p14_head; p14_prompt | grep -v 'owner start'; } | rec 14-answers.md
t 14.1-f1 FAIL 14-1 "R0-11: approvals with no ANSWERS owner start line"
{ p14_head; p14_prompt | sed 's/reviewer 2026-12-10/reviewer 2026-12-05/'; } | rec 14-answers.md
t 14.1-f2 FAIL 14-1 "an approval dated before the owner started the upload"
{ p14_head; p14_m6; } | rec 14-answers.md
t 14.1-t2 PASS 14-1 "task 1 truthful: the owner declined a notice"
{ p14_head; p14_m6; p14_prompt; } | rec 14-answers.md
t A3-14f1 FAIL 14-1 "A3 class: the M6 line next to approval lines"

# task 2
{ p14_head; p14_prompt; p14_probe; p14_runs; } | rec 14-answers.md; lock 14
t 14.2-t1 PASS 14-2 "task 2 truthful: values read after the owner's yes, cost probe, three runs each below its probe, judge, spend, restore"
# G14-7 (gates amendment paragraph 29, owner decision D-53 point 7): the reviewer's rejected items left out of the selection set
p14_runs_f() { echo "answer items: rejected ids left out=10 (rejection list sha256 $hb)"; echo 'answer set: full items=290'; run_line A-REF-B yes "$hc" 290; inj_line A-REF-B; probe A-CAND; run_line A-CAND yes "$hc" 290; inj_line A-CAND; echo 'A-CAND-L: not run (precondition)'; probe A-CAND-P; run_line A-CAND-P yes "$hc" 290; inj_line A-CAND-P; est ANSWERS 2 8.70 'model call' openrouter 870 certain 'no site change' judge; act ANSWERS 2 8.40; echo 'judge ran: arms=3 items=870'; p14_end; }
{ p14_head; p14_prompt; p14_probe; p14_runs_f; } | rec 14-answers.md; lock 14
t 14.2-t1r PASS 14-2 "G14-7: rejected items left out; the runs carry one manifest of their own and are not compared with the tracer's"
{ p14_head; p14_prompt; p14_probe; p14_runs_f | grep -v 'answer items'; } | rec 14-answers.md; lock 14
t 14.2-f1r FAIL 14-2 "G14-7: a full set with another manifest than the tracer's and no left-out line"
{ p14_head; p14_prompt; p14_probe; p14_runs_f | sed 's/left out=10/left out=0/'; } | rec 14-answers.md; lock 14
t 14.2-f2r FAIL 14-2 "G14-7: a left-out line that counts no item does not lift the comparison with the tracer"
{ p14_head; p14_prompt; echo 'ANSWERS: not run (too slow today)'; not4 precondition; echo 'deployment restored: yes (unchanged)'; } | rec 14-answers.md
t C12-f1 FAIL 14-2 "C12 (task 2): a not-run reason outside the list"
{ p14_head; p14_prompt; p14_probe 0.20 32.00 17.50; echo 'ANSWERS: not run (cap)'; a_run A-CAND; not4 cap 'A-REF-B A-CAND-L A-CAND-P'; p14_end 1.00; } | rec 14-answers.md
t C12-f2 FAIL 14-2 "C12 (task 2): ANSWERS not run (cap) although an answer arm ran"
{ p14_head; p14_prompt; p14_probe 0.20 32.00 17.50; echo 'ANSWERS: not run (cap)'; not4 cap; p14_end 1.00; } | rec 14-answers.md
t 14.2-t2 PASS 14-2 "task 2 truthful: both projections above the cap, stopped after the cost probe"
{ p14_head; p14_prompt; p14_probe; echo 'ANSWERS: not run (cap)'; not4 cap; p14_end 1.00; } | rec 14-answers.md
t G14-f1 FAIL 14-2 "G14-3: 'not run (cap)' although the full projection fits the cap"
{ p14_head; p14_prompt; p14_probe 0.20 32.00 17.50; p14_runs; } | rec 14-answers.md
t G14-f2 FAIL 14-2 "G14-3: the full set chosen although its projection is above the cap"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/answer set: full items=300/answer set: sample-150 items=150/; s/items=300 valid/items=150 valid/; s/items=900/items=450/g'; } | rec 14-answers.md
t G14-f3 FAIL 14-2 "G14-3: the sample chosen although the full projection fits the cap"
egress 'E4 evaluation use: refused (2026-12-07)'
{ p14_head | sed 's/^E4 evaluation use: .*/E4 evaluation use: refused (2026-12-07)/'; p14_m6; echo 'ANSWERS: not run (egress decision)'; not4 'egress decision' 'A-REF-B A-CAND A-CAND-L'; echo 'deployment restored: yes (unchanged)'; } | rec 14-answers.md
t 14.2-t3 PASS 14-2 "task 2 truthful: E4 refused, egress decision before any step, deployment unchanged"
{ p14_head | sed 's/^E4 evaluation use: .*/E4 evaluation use: refused (2026-12-07)/'; p14_prompt; p14_probe; p14_runs; } | rec 14-answers.md
t R4-14f FAIL 14-2 "A3 (R0-4): the cost probe and the answer runs although E4 reads refused"
egress
{ p14_head; p14_m6; echo 'ANSWERS: not run (owner decision)'; not4 'owner decision' 'A-REF-B A-CAND A-CAND-L'; echo 'deployment restored: yes (unchanged)'; } | rec 14-answers.md
t 14.2-t5 PASS 14-2 "task 2 truthful: no owner start on the label, the owner started nothing"
{ p14_head; p14_prompt; echo 'ANSWERS: not run (owner decision)'; not4 'owner decision'; echo 'deployment restored: yes (unchanged)'; } | rec 14-answers.md
t R11-14f FAIL 14-2 "R0-11: the experiment's not-run line although the label has its owner start line"
{ p14_head; p14_prompt; not4 'owner decision'; echo 'deployment restored: yes (unchanged)'; } | rec 14-answers.md
t 14.2-t6 PASS 14-2 "task 2 truthful: the label has its owner start (the upload), the owner started no answer step"
{ p14_head; p14_m6; echo 'ANSWERS: not run (owner decision)'; not4 'owner decision' 'A-REF-B A-CAND A-CAND-L'; echo 'deployment restored: yes (unchanged)'; echo 'cost probe: items=20 generator=$0.40 judge=$0.20 per item=$0.0300'; } | rec 14-answers.md
t A3-14f2 FAIL 14-2 "A3 class: 'ANSWERS: not run (owner decision)' next to a cost probe line"
{ p14_head; p14_prompt; vals ANSWERS 1; probe A-REF-B; echo 'judge family conflict'; echo 'ANSWERS: not run (precondition)'; not4 precondition; p14_end 0.40; } | rec 14-answers.md
t 14.2-t4 PASS 14-2 "task 2 truthful: judge family conflict after the probe run"
{ p14_head; p14_prompt; p14_probe; echo 'judge family conflict'; echo 'ANSWERS: not run (precondition)'; not4 precondition; p14_end 0.40; } | rec 14-answers.md
t A3-14f3 FAIL 14-2 "A3 class: the conflict outcome next to a cost probe line"
{ p14_head; p14_prompt | grep -v 'owner start'; p14_probe; p14_runs; } | rec 14-answers.md
t 14.2-f1 FAIL 14-2 "R0-11: a cost probe and runs with no owner start line"
{ p14_head; p14_prompt; p14_probe; p14_runs; echo 'ANSWERS: not run (cap)'; } | rec 14-answers.md
t A4-14f FAIL 14-2 "A4 class: 'ANSWERS: not run (cap)' next to the full set"
{ p14_head; p14_prompt; p14_probe; p14_runs | grep -v 'ANSWERS step 2'; } | rec 14-answers.md
t 14.2-st FAIL 14-2 "st4: the judge on the answer set has no step lines"
{ p14_head; p14_prompt; p14_probe 0.06; p14_runs 2.70 2.60; } | rec 14-answers.md
t 14.2-auto PASS 14-2 "st4: the judge estimated at USD 2.70, certain: an automatic step with the cap above it"
{ p14_head; p14_prompt; p14_probe 0.06; p14_runs 2.70 3.10; } | rec 14-answers.md
t 14.2-over FAIL 14-2 "st4: an automatic judge step that cost USD 3.10, with no report line"
{ p14_head; p14_prompt; p14_probe | grep -v 'ANSWERS step 1'; p14_runs; } | rec 14-answers.md
t 14.2-st1 FAIL 14-2 "st4: the read of the deployment's values has no step lines"
{ p14_head; p14_prompt; p14_probe; p14_runs | grep -v 'ANSWERS step 3'; } | rec 14-answers.md
t 14.2-st3 FAIL 14-2 "st4: the usage read has no step lines"
{ p14_head; p14_prompt; p14_probe; p14_runs | grep -v '^judge ran'; } | rec 14-answers.md
t 14.2-jr FAIL 14-2 "st4: the line 'judge ran:' is missing"
# C9: the judge's items
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/judge ran: arms=3 items=900/judge ran: arms=3 items=300/'; } | rec 14-answers.md
t C9-14f1 FAIL 14-2 "C9: the judge's items are not the valid arms times the items of the answer set"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/judge ran: arms=3 items=900/judge ran: arms=2 items=600/'; } | rec 14-answers.md
t C9-14f2 FAIL 14-2 "C9: three arms ran valid, the judge line names two"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/openrouter; items=900;/openrouter; items=20;/'; } | rec 14-answers.md
t C9-14f3 FAIL 14-2 "C9: the estimate of step 2 names 20 items, the judge ran on 900"
{ p14_head; p14_prompt; p14_probe; p14_runs 2.70 2.60; } | rec 14-answers.md
t C9-14f4 FAIL 14-2 "the estimate of step 2 is not the cost probe's judge cost per item times the items (2.70 against 9.00)"
{ p14_head; p14_prompt; p14_probe; echo 'answer set: full items=300'; probe A-REF-B; run_line A-REF-B no; inj_line A-REF-B; echo 'A-REF-B invalid: incomplete run'; not4 'owner decision' 'A-CAND A-CAND-L A-CAND-P'; echo 'judge ran: arms=0 items=0'; p14_end 1.10; } | rec 14-answers.md
t 14.2-t7 PASS 14-2 "task 2 truthful: the one run is invalid, the owner starts no other; no judge step"
{ p14_head; p14_prompt; p14_probe; p14_runs | grep -v '^A-CAND probe'; } | rec 14-answers.md
t E5-14f FAIL 14-2 "E5: A-CAND ran below A-REF-B's probe line, with none of its own"
{ p14_head; p14_prompt; p14_probe; p14_runs; } | other_manifest | rec 14-answers.md
t R8-14f FAIL 14-2 "A1 (R0-8): the full answer set with a manifest that is not the tracer's"
{ p14_head; p14_prompt; p14_probe 0.20 32.00 12.50; p14_runs 4.50 4.40 | sed 's/answer set: full items=300/answer set: sample-150 items=150/; s/items=900/items=450/g'; } | other_manifest | sed 's/items=300 valid/items=150 valid/' | rec 14-answers.md
t R8-14t PASS 14-2 "the 150-item sample has its own manifest and is compared inside the record"

# task 3
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; } | rec 14-answers.md
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.90 0.88 0 0.9 0.06)"
t 14.3-t1 PASS 14-3 "task 3 truthful: adopted, the five differences within the band, both runs valid, two dated approvals"
t 14.2-t8 PASS 14-2 "task 2 still holds after task 3"
t 14.1-t3 PASS 14-1 "task 1 still holds after task 3"
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.91 0.88 0 0.9 0.90)"
t C3-B1 FAIL 14-3 "C3 (checker run B1): adopted with a false-refusal rate of 0.90 against 0.05"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read 'not adopted (false_refusal_rate)'; echo 'phase 9 request 17: met in the prompt rule'; } | rec 14-answers.md
t 14.3-t4 PASS 14-3 "task 3 truthful: the same figures recorded not adopted, with the failing metric named"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read 'not adopted (faithfulness)'; } | rec 14-answers.md
t C3-f3 FAIL 14-3 "C3: the reason names another metric than the failing one"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read 'not adopted (because)'; } | rec 14-answers.md
t C3-B2 FAIL 14-3 "C3 (checker run B2): a not-adopted reason outside the closed list"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read 'not adopted (not measured)'; } | rec 14-answers.md
t C3-f4 FAIL 14-3 "C3: 'not measured' although both runs are valid"
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.80 0.80 0 0.9 0.90)"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read 'not adopted (false_refusal_rate, faithfulness, answer_relevance)'; } | rec 14-answers.md
t 14.3-t5 PASS 14-3 "task 3 truthful: three failing metrics named in the registered order"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read 'not adopted (faithfulness, false_refusal_rate, answer_relevance)'; } | rec 14-answers.md
t C3-f5 FAIL 14-3 "C3: the failing metrics named in another order"
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P)"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read 'not adopted (faithfulness)'; } | rec 14-answers.md
t C3-f6 FAIL 14-3 "C3: 'not adopted' although every figure is within the band"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; } | rec 14-answers.md
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND-L)" "$(arm_json A-CAND-P)"
t C3-B1b FAIL 14-3 "C3 (checker run B1): adopted with no A-CAND entry in the number file"
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)"
t C3-f7 FAIL 14-3 "three valid answer arms, two entries in the number file"
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P)"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/^A-CAND-P run: .*/A-CAND-P: not run (cap)/' | grep -v '^A-CAND-P \(injection\|probe\)' | sed 's/judge ran: arms=3 items=900/judge ran: arms=2 items=600/; s/items=900;/items=600;/; s/estimate: \$9.00/estimate: $6.00/; s/actual: \$8.70/actual: $5.80/'; p14_read adopted | grep -v '^A-CAND-P answers'; } | rec 14-answers.md
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)"
t C11-f1 FAIL 14-3 "C11: adopted although the prompt arm did not run"
{ p14_head; p14_prompt | grep -v '^prompt approved'; p14_probe; p14_runs; p14_read adopted; } | rec 14-answers.md
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P)"
t C11-f2 FAIL 14-3 "C11: adopted without the dated approvals"
{ p14_head; p14_prompt; p14_probe; p14_runs | sed 's/^A-CAND-P run: .*/A-CAND-P: not run (cap)/' | grep -v '^A-CAND-P \(injection\|probe\)' | sed 's/judge ran: arms=3 items=900/judge ran: arms=2 items=600/; s/items=900;/items=600;/; s/estimate: \$9.00/estimate: $6.00/; s/actual: \$8.70/actual: $5.80/'; p14_read 'not adopted (not measured)' | grep -v '^A-CAND-P answers'; } | rec 14-answers.md
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)"
t 14.3-t6 PASS 14-3 "task 3 truthful: the prompt arm did not run: not measured, readings for the two arms that ran"
t 14.2-t9 PASS 14-2 "task 2 holds for that record (two valid arms, judge on 600 items)"
{ p14_head; p14_prompt; p14_probe 0.20 32.00 17.50; echo 'ANSWERS: not run (cap)'; not4 cap; p14_end 1.00; none14; echo 'prompt with notice: not adopted (not measured)'; echo 'answers recorded'; } | rec 14-answers.md
j14
t 14.3-t2 PASS 14-3 "task 3 truthful: no answer run, readings none, not measured"
{ p14_head; p14_prompt; echo 'ANSWERS: not run (too slow today)'; not4 precondition; none14; echo 'prompt with notice: not adopted (not measured)'; echo 'answers recorded'; } | rec 14-answers.md
t C12-f1b FAIL 14-2 "C12: an unregistered reason is refused by task 2 (task 3 reads the runs, not the reason)"
{ p14_head; p14_m6; echo 'ANSWERS: not run (owner decision)'; not4 'owner decision' 'A-REF-B A-CAND A-CAND-L'; echo 'deployment restored: yes (unchanged)'; none14; echo 'answers recorded'; } | rec 14-answers.md
t 14.3-t3 PASS 14-3 "task 3 truthful: nothing started, the M6 line stands"
{ p14_head; p14_prompt; p14_probe; p14_runs; none14; echo 'prompt with notice: not adopted (not measured)'; echo 'answers recorded'; } | rec 14-answers.md
t A3-14f4 FAIL 14-3 "A3 class: 'answer readings: none' although three arms have a valid run"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; none14; } | rec 14-answers.md
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P)"
t A4-14f2 FAIL 14-3 "A4 class: 'answer readings: none' next to the readings"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; } | rec 14-answers.md
# plan check iteration 5, slice C (C5-1): the truthful record of task 3 next to a line of one of its keys in another form.
# Four records of the reviewer's list are not here: 'ANSWERS spend: $19.00', 'judge ran: arms=2 items=600', 'placeholder
# count: 0' and '- placeholder count: 0' carry keys of tasks 1 and 2 that the command of task 3 does not read (finding
# C5-2: every command of the plan is re-run on the finished record; the commands of tasks 1 and 2 fail on them).
base14() { p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; }
for extra in 'prompt with notice: not adopted' '- prompt with notice: not adopted' 'A-CAND answers: faithfulness 0.50 answer_relevance 0.88 invalid_citation_rate 0.30 false_answer_rate 0.30' '- A-CAND answers: faithfulness 0.50 answer_relevance 0.88 invalid_citation_rate 0.30 false_answer_rate 0.30' 'a-cand answers: faithfulness 0.50' 'prompt approved: reviewer 2026-12-10' 'answers recorded: no'; do
  { base14; echo "$extra"; } | rec 14-answers.md
  j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.90 0.88 0 0.9 0.06)"
  t "K14[$extra]" FAIL 14-3 "C5-1: a contradicting line appended"
done
# plan check iteration 5, finding C5-2: the command of task 3 runs the commands of tasks 1 and 2 again, word for word, before its
# own checks. (1) The text of the chain equals the two commands. (2) The four records of the reviewer's list that the command of
# task 3 did not read now fail it, and each fails the command of the task that reads its key. (3) The truthful finished record of
# every end state of task 2 passes the chained command.
c14a="$(sed 's/ # \[HEAD=.*$//' "$S/cmds/14-1.sh")"; c14b="$(sed 's/ # \[HEAD=.*$//' "$S/cmds/14-2.sh")"
total=$((total + 1))
if grep -qF -- "( $c14a ) && ( $c14b ) && " "$S/cmds/14-3.sh"; then echo "C5-2-chain PASS ok   the command of task 3 begins with the commands of tasks 1 and 2, word for word"
else bad=$((bad + 1)); echo "C5-2-chain UNEXPECTED the command of task 3 does not begin with the commands of tasks 1 and 2 as the plan holds them"; fi
for extra in 'ANSWERS spend: $19.00' 'judge ran: arms=2 items=600' 'placeholder count: 0' '- placeholder count: 0'; do
  { base14; echo "$extra"; } | rec 14-answers.md
  j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.90 0.88 0 0.9 0.06)"
  t "K14[$extra]" FAIL 14-3 "C5-2: a line of a key of task 1 or 2 appended; the chained command of task 3"
done
for extra in 'ANSWERS spend: $19.00' 'judge ran: arms=2 items=600'; do
  { base14; echo "$extra"; } | rec 14-answers.md
  t "K14b[$extra]" FAIL 14-2 "C5-2: the same record on the command of task 2, which reads the key"
done
for extra in 'placeholder count: 0' '- placeholder count: 0'; do
  { base14; echo "$extra"; } | rec 14-answers.md
  t "K14a[$extra]" FAIL 14-1 "C5-2: the same record on the command of task 1, which reads the key"
done
closing14() { none14; echo 'prompt with notice: not adopted (not measured)'; echo 'answers recorded'; }
j14
{ p14_head; p14_prompt; not4 'owner decision'; echo 'deployment restored: yes (unchanged)'; closing14; } | rec 14-answers.md
t C5-2-t1 PASS 14-3 "end state: the label has its owner start, the owner started no answer step; readings none"
{ p14_head; p14_prompt; vals ANSWERS 1; probe A-REF-B; echo 'judge family conflict'; echo 'ANSWERS: not run (precondition)'; not4 precondition; p14_end 0.40; closing14; } | rec 14-answers.md
t C5-2-t2 PASS 14-3 "end state: judge family conflict after the probe run; readings none"
{ p14_head; p14_prompt; p14_probe; echo 'answer set: full items=300'; probe A-REF-B; run_line A-REF-B no; inj_line A-REF-B; echo 'A-REF-B invalid: incomplete run'; not4 'owner decision' 'A-CAND A-CAND-L A-CAND-P'; echo 'judge ran: arms=0 items=0'; p14_end 1.10; closing14; } | rec 14-answers.md
t C5-2-t3 PASS 14-3 "end state: the one run is invalid; readings none"
{ p14_head; p14_prompt; p14_probe 0.20 32.00 12.50; p14_runs 4.50 4.40 | sed 's/answer set: full items=300/answer set: sample-150 items=150/; s/items=900/items=450/g'; p14_read adopted; } | other_manifest | sed 's/items=300 valid/items=150 valid/' | rec 14-answers.md
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.90 0.88 0 0.9 0.06)"
t C5-2-t4 PASS 14-3 "end state: the 150-item sample, three valid arms, adopted"
egress 'E4 evaluation use: refused (2026-12-07)'
j14
{ p14_head | sed 's/^E4 evaluation use: .*/E4 evaluation use: refused (2026-12-07)/'; p14_prompt; echo 'ANSWERS: not run (egress decision)'; not4 'egress decision'; echo 'deployment restored: yes (unchanged)'; closing14; } | rec 14-answers.md
t C5-2-t5 PASS 14-3 "end state: E4 refused after the prompt was approved; readings none"
egress
# the table of task 3: a row begins with the word 'arm', never with a key that a check of the plan reads
tab14() { echo '| arm | faithfulness | answer_relevance | context_recall | invalid_citation_rate | false_answer_rate |'; echo '|---|---|---|---|---|---|'; local x; for x in A-REF-B A-CAND A-CAND-P; do echo "| ${1-arm }$x${2:-} | 0.91 | 0.88 | 0.80 | 0.00 | 0.03 |"; done; echo 'These are differences of means; the tools give no interval for a judge score.'; }
j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.90 0.88 0 0.9 0.06)"
{ base14 | grep -v '^answers recorded'; tab14; echo 'answers recorded'; } | rec 14-answers.md
t N16-14t PASS 14-3 "the record with its table of numbers, each row beginning with the word 'arm' (all three commands, chained)"
{ base14 | grep -v '^answers recorded'; tab14 '' ' answers'; echo 'answers recorded'; } | rec 14-answers.md
t N16-14f FAIL 14-3 "a table row that begins with the key of an answers line"
{ base14 | grep -v '^answers recorded'; tab14 '' ' run'; echo 'answers recorded'; } | rec 14-answers.md
t N16-14f2 FAIL 14-3 "a table row that begins with the key of a run line"
{ p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; } | rec 14-answers.md
