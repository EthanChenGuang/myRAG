# plan 08.1-19: the decision record. cmds: 19-1 (draft), 19-2 (the owner's decision)
. "$S/lib18.sh"; . "$S/lib19.sh"
mk18 better
p19 | rec 19-decision.md
t 19.1-t1 PASS 19-1 "better from a read: candidate values, the prompt with the scorecard's hash, three copied customer-data lines"
p19 candidate\ values no_gain | rec 19-decision.md
t M-ver1 FAIL 19-1 "mandatory: the version line names another verdict"
p19 | sed 's/^\(scorecard version in force: gates \)[a-f0-9]*/\1000000000000/' | rec 19-decision.md
t M-ver2 FAIL 19-1 "mandatory: the version line names another gates hash"
p19 'candidate values' better 111111111111 | rec 19-decision.md
t M-ver3 FAIL 19-1 "mandatory: the version line names another real-set hash"
p19 'candidate values' better unread | rec 19-decision.md
t M-ver4 FAIL 19-1 "mandatory: the version line says unread after a read"
p19 | grep -v '^scorecard version in force' | rec 19-decision.md
t M-ver5 FAIL 19-1 "no version line"
p19 | sed 's/^RAG_EVAL_ENDPOINT_ENABLED=false$/RAG_EVAL_ENDPOINT_ENABLED=false is not set yet/' | rec 19-decision.md
t C16-f7 FAIL 19-1 "the endpoint value only inside another sentence"
p19 | sed 's/^proposed settings: .*/proposed settings: candidate V3/' | rec 19-decision.md
t 19.1-f1 FAIL 19-1 "the earlier form 'proposed settings: candidate <label>'"
E19=$'third party E1: customer data allowed (2026-12-15) opt-out confirmed 2026-12-14\nthird party E3: customer data allowed (2026-12-15)\nthird party E4: customer data allowed (2026-12-15)' p19 | rec 19-decision.md
t S8-f1 FAIL 19-1 "S8: the third parties written as 'third party E<n>: ...' lines"
{ p19 | grep -v '^decision record drafted'; echo 'third party E4: customer data allowed (2026-12-15)'; echo 'decision record drafted'; } | rec 19-decision.md
t S8-f2 FAIL 19-1 "S8: the copies, and one more line in the 'third party' form"
p19 | sed 's/^E4 customer data: allowed (2026-12-15)$/E4 customer data: pending (2026-12-15)/' | rec 19-decision.md
t S8-f3 FAIL 19-1 "S8: the E4 line is not the register's last line"
p19 | grep -v '^E3 customer data' | rec 19-decision.md
t S8-f4 FAIL 19-1 "S8: no copied line of E3"
p19 | grep -v '^E1 customer data' | rec 19-decision.md
t S8-f5 FAIL 19-1 "S8: the values of a V candidate without the copied E1 line"
p19 | sed 's/^E1 customer data: allowed (2026-12-15) opt-out confirmed 2026-12-14$/E1 customer data: allowed (2026-12-15)/' | rec 19-decision.md
t S8-f6 FAIL 19-1 "S8: an allowed E1 line without its confirmed opt-out date"
{ p19 | grep -v '^decision record drafted'; echo "$NOTICE"; echo 'decision record drafted'; } | rec 19-decision.md
t N-f1 FAIL 19-1 "the prompt line and the notice line together"
p19 | grep -v '^RAG_SYSTEM_PROMPT' | rec 19-decision.md
t N-f2 FAIL 19-1 "neither the prompt line nor the notice line"
P19="RAG_SYSTEM_PROMPT: approved text (sha256 $hc)" p19 | rec 19-decision.md
t N-f3 FAIL 19-1 "the prompt line carries another hash than the scorecard candidate's prompt"
P19="$NOTICE" p19 | rec 19-decision.md
t N-f5 FAIL 19-1 "candidate values with the approved prompt, and the record says the notice is not in the settings"
p19 | grep -v '^decision record drafted' | rec 19-decision.md
t 19.1-f2 FAIL 19-1 "no closing line"
{ echo 'decision record drafted'; p19 | grep -v '^decision record drafted'; } | rec 19-decision.md
t 19.1-f3 FAIL 19-1 "the closing line above the version and proposal lines"
sed 's/^candidate prompt: .*/candidate prompt: deployment default/' "$repo/$L/18-scorecard.md" > "$work/18-dd.md"; cp "$work/18-dd.md" "$repo/$L/18-scorecard.md"
P19="$NOTICE" p19 | rec 19-decision.md
t N-t1 PASS 19-1 "the candidate runs with the deployment default prompt: the notice line stands"
p19 | rec 19-decision.md
t N-f6 FAIL 19-1 "a prompt line although the scorecard candidate carries no approved prompt"
mk18 better

# ---- task 2: the owner's decision
{ p19; p19d; } | rec 19-decision.md
t C16-t2 PASS 19-2 "candidate values decided after 'better' from a read"
t 19.1-t2 PASS 19-1 "task 1 still holds after task 2"
p19 | rec 19-decision.md
t 19.2-f1 FAIL 19-2 "no decision line yet"
{ p19; p19d 'candidate values' 2026-12-19; } | rec 19-decision.md
t D-f1 FAIL 19-2 "the owner decision is recorded before the date of the decision line"
{ p19; p19d; echo 'settings decided: none (2026-12-21)'; } | rec 19-decision.md
t D-f2 FAIL 19-2 "two decision lines"
{ p19d; p19; } | rec 19-decision.md
t D-f3 FAIL 19-2 "the decision line above the closing line of the draft"
{ p19; echo 'owner request outside the rules: a setting whose third party is not allowed'; p19d; } | rec 19-decision.md
t O-f1 FAIL 19-2 "a request outside the rules next to a decision other than none"
{ p19; echo 'owner request outside the rules: a setting whose third party is not allowed'; p19d none; } | rec 19-decision.md
t O-t1 PASS 19-2 "a request outside the rules: settings decided none"
{ p19; p19d none; } | rec 19-decision.md
t D-t2 PASS 19-2 "the owner does not decide now"
{ p19 | sed 's/^E3 customer data: allowed (2026-12-15)$/third party E3: customer data allowed (2026-12-15)/'; p19d; } | rec 19-decision.md
t S8-f7 FAIL 19-2 "S8: a 'third party' line at the decision"
mk18 ng
{ P19="$NOTICE" p19 'candidate values' no_gain; p19d; } | rec 19-decision.md
t M-ng1 FAIL 19-2 "mandatory: candidate values decided after no_gain"
t M-ng1b FAIL 19-1 "mandatory: candidate values proposed after no_gain"
{ P19="$NOTICE" p19 'general configuration (reference (a) values)' no_gain; p19d 'candidate values'; } | rec 19-decision.md
t M-ng2 FAIL 19-2 "mandatory: a general configuration proposed and candidate values decided after no_gain"
{ P19='notice: not in the settings (general configuration; phase 9 request 17)' p19 'general configuration (reference (b) values)' no_gain; p19d 'reference (b) values'; } | rec 19-decision.md
t C16-t3 PASS 19-2 "no_gain: reference (b) values with the hosted reranker's row allowed and its line copied"
t C16-t3b PASS 19-1 "the same record on the task 1 check"
{ p19 'general configuration (reference (b) values)' no_gain; p19d 'reference (b) values'; } | rec 19-decision.md
t N-f4 FAIL 19-1 "a prompt line with a general configuration proposed"
set_register "$e1_pending" "${all5[@]}"
{ P19='notice: not in the settings (general configuration; phase 9 request 17)' p19 'general configuration (reference (b) values)' no_gain; p19d 'reference (b) values'; } | rec 19-decision.md
t M-refb1 FAIL 19-2 "mandatory (D-28): reference (b) values while the register's last E1 line reads pending (the record still copies the allowed line)"
t M-refb1b FAIL 19-1 "mandatory (D-28): the same on the task 1 check"
{ P19='notice: not in the settings (general configuration; phase 9 request 17)' E19="$e1_pending"$'\n'"$(e34)" p19 'general configuration (reference (b) values)' no_gain; p19d 'reference (b) values'; } | rec 19-decision.md
t M-refb2 FAIL 19-2 "mandatory (D-28): reference (b) values with the pending E1 line copied"
{ P19='notice: not in the settings (general configuration; phase 9 request 17)' E19="$(e34)" p19 'general configuration (reference (b) values)' no_gain; p19d 'reference (b) values'; } | rec 19-decision.md
t M-refb3 FAIL 19-2 "mandatory (D-28): reference (b) values with no E1 line at all"
{ P19='notice: not in the settings (general configuration; phase 9 request 17)' E19="$(e34)" p19 'general configuration (reference (a) values)' no_gain; p19d 'reference (a) values'; } | rec 19-decision.md
t A-t1 PASS 19-2 "no_gain with E1 pending: reference (a) values, rows E3 and E4 copied"
t A-t1b PASS 19-1 "the same record on the task 1 check"
{ P19='notice: not in the settings (general configuration; phase 9 request 17)' p19 'general configuration (reference (a) values)' no_gain; p19d 'reference (a) values'; } | rec 19-decision.md
t A-f1 FAIL 19-2 "reference (a) values next to a stale copy of an allowed E1 line"
mk18 none
{ P19="$NOTICE" E19="$e1_ok"$'\nE3 customer data: refused (2026-12-15)\nE4 customer data: allowed (2026-12-15)' p19 'candidate values' no_gain unread; p19d; } | rec 19-decision.md
t M-nr1 FAIL 19-2 "mandatory: candidate values decided with no read (no candidate)"
{ P19="$NOTICE" E19=$'E3 customer data: refused (2026-12-15)\nE4 customer data: allowed (2026-12-15)' p19 'general configuration (reference (a) values)' no_gain unread; p19d 'reference (a) values'; } | rec 19-decision.md
t NR-t1 PASS 19-2 "no candidate, no read: reference (a) values, the version line reads unread"
t NR-t1b PASS 19-1 "the same record on the task 1 check"
{ P19="$NOTICE" E19=$'E3 customer data: refused (2026-12-15)\nE4 customer data: allowed (2026-12-15)' p19 'general configuration (reference (a) values)' no_gain; p19d 'reference (a) values'; } | rec 19-decision.md
t M-ver6 FAIL 19-1 "mandatory: the version line names a real-set hash although nothing was read"
mk18 better
{ head18 'stop' "$e1_ok" V3 "$prompt_yes" "${all5[@]}"; echo 'scorecard read: waits (owner stop)'; } | rec 18-scorecard.md; ledger
{ p19; p19d; } | rec 19-decision.md
t W-f1 FAIL 19-1 "a decision record although the scorecard waits and has no verdict"
t W-f1b FAIL 19-2 "the same on the task 2 check"
mk18 better; { p19; p19d; } | rec 19-decision.md
# gates amendment paragraph 16, "What follows for a record": the sections and the settings table of task 1
mk18 better
tab19() { echo '## Proposed settings in detail'; echo '| variable | value | evidence |'; echo '|---|---|---|'; echo "| ${1-variable }RAG_PIPELINE | v2 | arm L1, 13-candidate.md |"; echo "| ${1-variable }RAG_SYSTEM_PROMPT | approved text | 14-answers.md |"; }
{ p19 | grep -v '^decision record drafted'; tab19; echo 'decision record drafted'; } | rec 19-decision.md
t N16-19t PASS 19-1 "the record with a heading and a settings table whose rows begin with the word 'variable'"
{ p19 | grep -v '^decision record drafted'; tab19 ''; echo 'decision record drafted'; } | rec 19-decision.md
t N16-19f FAIL 19-1 "a table row that begins with the key of the prompt line"
mk18 better; { p19; p19d; } | rec 19-decision.md

# gates amendment paragraph 29 (G19-1 as amended): the rerank depth, its evidence and the owner's choice
mk18 better; p19 | rec 19-decision.md
t 19k-t1 PASS 19-1 "no reading of depth 75 in the in-memory record: 'rerank depth evidence: none' and the depth in force"
p19 | grep -v '^rerank depth in force' | rec 19-decision.md
t 19k-f1 FAIL 19-1 "the draft without the line of the depth in force"
p19 | grep -v '^rerank depth evidence' | rec 19-decision.md
t 19k-f2 FAIL 19-1 "no reading of depth 75 and no evidence line"
{ echo 'headroom: shown (default pool recall at 50 = 0.91)'; echo "$K75L"; echo 'rerank calls K50: p50 180 ms p95 320 ms tokens per question=20400 calls=266'; echo 'rerank calls K75: p50 250 ms p95 430 ms tokens per question=30600 calls=266'; } | rec 08-in-memory.md
p19 | rec 19-decision.md
t 19k-f3 FAIL 19-1 "the in-memory record holds the reading of depth 75 and the draft says there is none"
K19="$(printf '%s\nrerank calls K50: p50 180 ms p95 320 ms tokens per question=20400 calls=266\nrerank calls K75: p50 250 ms p95 430 ms tokens per question=30600 calls=266' "$K75L")"
p19 | rec 19-decision.md
t 19k-t2 PASS 19-1 "the reading of depth 75 and the two request lines, copied"
p19 | sed 's/^backbone K75: recall_at_10=0.885/backbone K75: recall_at_10=0.900/' | rec 19-decision.md
t 19k-f4 FAIL 19-1 "the copied reading differs from the in-memory record"
p19 | grep -v '^rerank calls K75' | rec 19-decision.md
t 19k-f5 FAIL 19-1 "the request line of depth 75 is not copied"
{ p19; p19d; } | rec 19-decision.md
t 19k-t3 PASS 19-2 "the owner chose no depth: 'rerank depth decided: none'"
{ p19; D19=50 p19d; echo 'phase 9 request 20: met in the settings decision'; } | rec 19-decision.md
t 19k-t4 PASS 19-2 "the owner chose 50: the Phase 9 line stands, nothing is applied"
{ p19; D19=50 p19d; } | rec 19-decision.md
t 19k-f6 FAIL 19-2 "a decided 50 without the Phase 9 line"
{ p19; D19=75 p19d; echo 'phase 9 request 20: met in the settings decision'; } | rec 19-decision.md
t 19k-f7 FAIL 19-2 "the Phase 9 line next to a decided 75"
{ p19; p19d | grep -v '^rerank depth decided'; } | rec 19-decision.md
t 19k-f8 FAIL 19-2 "the owner's decision without a line for the rerank depth"
{ p19; D19=60 p19d; } | rec 19-decision.md
t 19k-f9 FAIL 19-2 "a depth outside the three registered answers"
unset K19; echo 'headroom: shown (default pool recall at 50 = 0.91)' | rec 08-in-memory.md
mk18 better; { p19; p19d; } | rec 19-decision.md
