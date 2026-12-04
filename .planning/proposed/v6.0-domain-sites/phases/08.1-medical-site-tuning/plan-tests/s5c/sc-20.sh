# plan 08.1-20: go-live inputs. cmds: 20-1 (preconditions, SITE lines), 20-2 (the owner's go), 20-3 (the two one-way steps)
. "$S/lib18.sh"; . "$S/lib19.sh"
mk18 better; { p19; p19d; } | rec 19-decision.md
site7() { local n; for n in 1 2 3 4 5 6 7; do echo "SITE-0$n: in place"; done; }
inv() { site7 | sed "${1:-s/x/x/}" | rec 02-inventory.md; }
GAP3='s/^SITE-07: in place$/SITE-07: gap: 12 manifest files without a ready document/'
r04() { { echo 'G04-1: pass'; echo 'G04-2: pass'; echo "G04-3: ${1:-pass}"; echo 'G04-4: pass'; echo 'READINESS spend: $1.20'; } | rec 04-readiness.md; }
inv; r04; { echo "$MAN"; echo 'benchmark kind: no fit (owner decision)'; } | rec 06-benchmark.md
p_lines() { local i=0 name; for name in 'corpus licence' 'scorecard verdict on record' 'owner decision recorded' 'third parties' 'notice' 'checklist inputs complete'; do i=$((i + 1)); echo "P$i $name: $(eval "echo \${$i}") (fixture evidence)"; done; }
c1_met='C1 go-live precondition: met (2026-12-18)'; c1_not='C1 go-live precondition: not met (2026-11-28)'
# p20 <six states>: the SITE lines of the inventory (plus the lines of DISP), then the six precondition lines
p20() { cat "$repo/$L/02-inventory.md"; [ -z "${DISP:-}" ] || printf '%s\n' "$DISP"; p_lines "$@"; }
p20_tail() { ver19 "${1:-better}"; echo 'go-live inputs recorded'; }
ok20() { p20 met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; p20_tail; }

# ---- task 1
licence "$c1_not" "$c1_met"
ok20 | rec 20-go-live-inputs.md
t C17-t1 PASS 20-1 "six lines met, the register's last C1 line met, seven SITE lines in place, evidence in records 18 and 19"
names=('corpus licence' 'scorecard verdict on record' 'owner decision recorded' 'third parties' 'notice' 'checklist inputs complete')
for i in 1 2 3 4 5 6; do
  ok20 | sed "s/^P$i \(.*\): met (/P$i \1: not met (/" | rec 20-go-live-inputs.md
  t "M-all-P$i" FAIL 20-1 "mandatory: 'all met' with P$i not met"
done
{ p20 met met 'not met' 'not met' met met; echo "$c1_met"; echo 'go-live preconditions: not met: P3'; p20_tail; } | rec 20-go-live-inputs.md
t C17-f2 FAIL 20-1 "the summary names one of two unmet lines"
ok20 | grep -v '^P5 ' | rec 20-go-live-inputs.md
t C17-f3 FAIL 20-1 "a precondition line missing"
ok20 | grep -v '^go-live inputs recorded' | rec 20-go-live-inputs.md
t 20.1-f3 FAIL 20-1 "no closing line"
ok20 | sed 's/ verdict better$/ verdict no_gain/' | rec 20-go-live-inputs.md
t 20.1-f4 FAIL 20-1 "the version line differs from the decision record's"
licence "$c1_met" "$c1_not"
ok20 | rec 20-go-live-inputs.md
t M-c1 FAIL 20-1 "mandatory (D-26): 'all met' and P1 met although the licence register's last C1 line reads not met"
{ p20 met met met met met met; echo "$c1_not"; echo 'go-live preconditions: all met'; p20_tail; } | rec 20-go-live-inputs.md
t M-c1b FAIL 20-1 "mandatory (D-26): 'all met' next to the copied C1 line that reads not met"
{ p20 'not met' met met met met met; echo "$c1_not"; echo 'go-live preconditions: all met'; p20_tail; } | rec 20-go-live-inputs.md
t M-c1c FAIL 20-1 "mandatory (D-26): 'all met' although P1 reads not met"
{ p20 'not met' met met met met met; echo "$c1_not"; echo 'go-live preconditions: not met: P1'; p20_tail; } | rec 20-go-live-inputs.md
t C17-t3 PASS 20-1 "no permission on record: P1 not met and named"
licence "$c1_not" "$c1_met"
# the SITE lines and their dispositions (P1 of the plan check, P6 of G20-1)
ok20 | grep -v '^SITE-0' | rec 20-go-live-inputs.md
t P1-f1 FAIL 20-1 "P1: no SITE line on the record"
ok20 | grep -v '^SITE-06' | rec 20-go-live-inputs.md
t P1-f1b FAIL 20-1 "P1: six of the seven SITE lines"
inv "$GAP3"
ok20 | sed 's/^SITE-07: gap: .*/SITE-07: in place/' | rec 20-go-live-inputs.md
t P1-f2 FAIL 20-1 "P1: the inventory records a gap and the record copies 'in place'"
ok20 | rec 20-go-live-inputs.md
t P1-f3 FAIL 20-1 "P1: a gap without a disposition, P6 met and 'all met'"
{ p20 met met met met met 'not met'; echo "$c1_met"; echo 'go-live preconditions: not met: P6'; p20_tail; } | rec 20-go-live-inputs.md
t P1-t1 PASS 20-1 "a gap without a disposition: P6 not met and named"
DISP='SITE-07 disposition: closed by G04-3 (04-readiness.md)'
ok20 | rec 20-go-live-inputs.md
t P1-t2 PASS 20-1 "an ingest gap closed by G04-3, which passed in the readiness record"
r04 'fail (1900 of 2000 ready)'
t P1-f4 FAIL 20-1 "P1: closed by G04-3 although the readiness record reads 'G04-3: fail'"
r04
DISP='SITE-07 disposition: closed by G05-2 (05-review-setup.md)'; ok20 | rec 20-go-live-inputs.md
t P1-f5 FAIL 20-1 "P1: closed by a rule that covers no gap of the set-up"
DISP='SITE-07 disposition: closed by G04-3 (07-tracer.md)'; ok20 | rec 20-go-live-inputs.md
t P1-f6 FAIL 20-1 "P1: closed by G04-3 with another record named"
DISP='SITE-07 disposition: closed by G04-4 (04-readiness.md)'; ok20 | rec 20-go-live-inputs.md
t P1-f11 FAIL 20-1 "P1: closed by a rule of G04 outside the three that cover a gap"
DISP='SITE-07 disposition: phase 8 checklist (owner, 2026-12-19)'; ok20 | rec 20-go-live-inputs.md
t P1-t3 PASS 20-1 "the owner sends the gap to the Phase 8 checklist"
DISP='SITE-07 disposition: phase 9 request 21 (owner, 2026-12-19)'; ok20 | rec 20-go-live-inputs.md
t P1-t4 PASS 20-1 "the owner sends the gap to Phase 9"
DISP='SITE-07 disposition: phase 8 checklist'; ok20 | rec 20-go-live-inputs.md
t P1-f7 FAIL 20-1 "P1: a disposition without the owner and the date"
DISP='SITE-07 disposition: accepted as it is (session, 2026-12-19)'; ok20 | rec 20-go-live-inputs.md
t P1-f7b FAIL 20-1 "P1: a disposition a session chose, outside the three forms"
DISP=$'SITE-07 disposition: phase 8 checklist (owner, 2026-12-19)\nSITE-05 disposition: phase 8 checklist (owner, 2026-12-19)'; ok20 | rec 20-go-live-inputs.md
t P1-f8 FAIL 20-1 "P1: a disposition for a line that reads in place"
DISP=$'SITE-07 disposition: phase 8 checklist (owner, 2026-12-19)\nSITE-07 disposition: phase 9 request 21 (owner, 2026-12-19)'; ok20 | rec 20-go-live-inputs.md
t P1-f9 FAIL 20-1 "P1: two dispositions for one gap"
DISP='SITE-07 disposition: closed by G06-4 (06-benchmark.md)'; ok20 | rec 20-go-live-inputs.md
t P1-f10 FAIL 20-1 "P1: closed by G06-4 although no corpus addition is in force"
{ echo "manifest in force: v2 sha256 $hc files=1010"; echo "benchmark file built: 80 items sha256 $hc"; } | rec 06-benchmark.md
t P1-t5 PASS 20-1 "a gap closed by the corpus addition of G06-4, manifest v2 in force"
# W2 of the plan check, iteration 4: a rule closes a gap only of a requirement its subject covers
DISP='SITE-07 disposition: closed by G04-2 (04-readiness.md)'; ok20 | rec 20-go-live-inputs.md
t W2-f1 FAIL 20-1 "W2: an ingest gap (SITE-07) closed by the grants rule"
DISP='SITE-07 disposition: closed by G04-1 (04-readiness.md)'; ok20 | rec 20-go-live-inputs.md
t W2-f2 FAIL 20-1 "W2: an ingest gap closed by the migration rule"
inv 's/^SITE-04: in place$/SITE-04: gap: voice route/'
DISP='SITE-04 disposition: closed by G04-2 (04-readiness.md)'; ok20 | rec 20-go-live-inputs.md
t W2-f3 FAIL 20-1 "W2: 'SITE-04: gap: voice route' closed by G04-2"
DISP='SITE-04 disposition: closed by G06-4 (06-benchmark.md)'; ok20 | rec 20-go-live-inputs.md
t W2-t1 PASS 20-1 "a gap of the corpus requirement closed by the corpus addition, manifest v2 in force"
inv 's/^SITE-02: in place$/SITE-02: gap: grants not checked/'
DISP='SITE-02 disposition: closed by G04-2 (04-readiness.md)'; ok20 | rec 20-go-live-inputs.md
t W2-t2 PASS 20-1 "a gap of the database requirement closed by the grants rule"
DISP='SITE-02 disposition: closed by G04-3 (04-readiness.md)'; ok20 | rec 20-go-live-inputs.md
t W2-f4 FAIL 20-1 "W2: a database gap closed by the ingest rule"
inv 's/^SITE-03: in place$/SITE-03: gap: no signed-in answer/'
DISP='SITE-03 disposition: closed by G04-1 (04-readiness.md)'; ok20 | rec 20-go-live-inputs.md
t W2-f5 FAIL 20-1 "W2: a requirement no rule of the phase covers, closed by a rule"
DISP='SITE-03 disposition: phase 8 checklist (owner, 2026-12-19)'; ok20 | rec 20-go-live-inputs.md
t W2-t3 PASS 20-1 "the same gap sent to the Phase 8 checklist by the owner"
inv "$GAP3"
{ echo "$MAN"; echo 'benchmark kind: no fit (owner decision)'; } | rec 06-benchmark.md
DISP=''; inv
# P2 to P5 against the scorecard and decision records
{ P19="$NOTICE" p19; p19d; } | rec 19-decision.md
ok20 | rec 20-go-live-inputs.md
t 20.1-f1 FAIL 20-1 "P5 met although the decision record says the notice is not in the settings"
{ p20 met met met met 'not met' met; echo "$c1_met"; echo 'go-live preconditions: not met: P5'; p20_tail; } | rec 20-go-live-inputs.md
t P5-t1 PASS 20-1 "the notice is not in the settings: P5 not met and named"
{ p19; p19d 'reference (a) values'; } | rec 19-decision.md
ok20 | rec 20-go-live-inputs.md
t P5-f2 FAIL 20-1 "P5 met although the owner decided reference (a) values, which carry no prompt"
{ p19; p19d; } | rec 19-decision.md
{ p20 met met met met 'not met' met; echo "$c1_met"; echo 'go-live preconditions: not met: P5'; p20_tail; } | rec 20-go-live-inputs.md
t P5-f3 FAIL 20-1 "P5 not met although the approved prompt is part of the decided settings"
{ p20 met 'not met' met met met met; echo "$c1_met"; echo 'go-live preconditions: not met: P2'; p20_tail; } | rec 20-go-live-inputs.md
t P2-f1 FAIL 20-1 "P2 not met although the scorecard record holds a verdict"
{ p19; p19d none; } | rec 19-decision.md
ok20 | rec 20-go-live-inputs.md
t P3-f1 FAIL 20-1 "P3 met although the owner decided none"
{ p19; p19d; } | rec 19-decision.md
egress "$e1_ok" 'E3 customer data: allowed (2026-12-15)' 'E4 customer data: pending (2026-12-16)' "$(roles "${all5[@]}")"
{ E19="$e1_ok"$'\nE3 customer data: allowed (2026-12-15)\nE4 customer data: pending (2026-12-16)' p19; p19d; } | rec 19-decision.md
ok20 | rec 20-go-live-inputs.md
t 20.1-f2 FAIL 20-1 "P4 met although a copied customer-data line of the decision record reads pending"
{ p20 met met met 'not met' met met; echo "$c1_met"; echo 'go-live preconditions: not met: P4'; p20_tail; } | rec 20-go-live-inputs.md
t P4-t1 PASS 20-1 "a third party is pending: P4 not met and named"
{ p19; p19d; } | rec 19-decision.md
ok20 | rec 20-go-live-inputs.md
t P4-f2 FAIL 20-1 "P4 met on a copy the egress register no longer ends with"
set_register "$e1_ok" "${all5[@]}"
{ E19=$'third party E1: customer data allowed (2026-12-15) opt-out confirmed 2026-12-14\nthird party E3: customer data allowed (2026-12-15)\nthird party E4: customer data allowed (2026-12-15)' p19; p19d; } | rec 19-decision.md
t S8-20f FAIL 20-1 "S8: the decision record carries 'third party' lines"
{ p19; p19d; } | rec 19-decision.md
ok20 | rec 20-go-live-inputs.md
t C17-t1b PASS 20-1 "the truthful record again"

# ---- task 2
twenty() { p20 met met "$1" met met met; echo "$c1_met"; echo "go-live preconditions: $2"; p20_tail; echo "owner go: $3 (2026-12-21)"; echo "v5.0 live checks on the deployment: $4 (2026-12-21)"; }
twenty met 'all met' 'apply and move' finished | rec 20-go-live-inputs.md
t 20.2-t1 PASS 20-2 "dated owner go and dated v5.0 line, below the closing line of task 1"
twenty met 'all met' 'apply and move' finished | sed 's/^owner go: apply and move (2026-12-21)$/owner go: apply and move/' | rec 20-go-live-inputs.md
t 20.2-f1 FAIL 20-2 "an owner go line without its date"
{ echo 'owner go: apply and move (2026-12-21)'; twenty met 'all met' 'apply and move' finished | grep -v '^owner go'; } | rec 20-go-live-inputs.md
t 20.2-f2 FAIL 20-2 "the owner go above the closing line of task 1"
twenty met 'all met' 'apply both' finished | rec 20-go-live-inputs.md
t 20.2-f3 FAIL 20-2 "an owner go outside the closed list"

# ---- task 3
# live20 <applied> <address> [auth] [sign-in] [address after] [allow-list line or -] [owner start date]
live20() { echo "LIVE-20 owner start: ${7:-2026-12-22}"; echo "values before: 41 names sha256 $ha"; echo 'site address before: https://old.example.invalid'; echo "applied: $1"; echo "address: $2"
  [ "${6:-old address in the link allow-list: not listed}" = - ] || echo "${6:-old address in the link allow-list: not listed}"; echo "auth urls: ${3:-moved by the owner (2026-12-22)}"; echo 'probe after: valid'; echo "sign-in check: ${4:-passed}"; echo "values after: 43 names sha256 $hb"; echo "site address after: ${5:-https://rag-med.laoxiang.app}"; echo 'pre-launch deployment recorded'; }
made='decided settings (27 variables)'; moved='moved to https://rag-med.laoxiang.app'
{ echo 'target ref8: e9539992'; echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-20.md
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t C18-t1 PASS 20-3 "both steps with the owner's go, every precondition, finished checks, decided settings, owner start"
t 20.2-t2 PASS 20-2 "task 2 still holds after task 3"
{ twenty met 'all met' neither finished; live20 'nothing (owner go: neither)' "$moved"; } | rec 20-go-live-inputs.md
t M-ow1 FAIL 20-3 "mandatory: 'owner go: neither' with the address moved"
{ twenty met 'all met' neither finished; live20 "$made" 'not moved (owner go: neither)' 'not moved' 'not done' https://old.example.invalid -; } | rec 20-go-live-inputs.md
t M-ow1b FAIL 20-3 "mandatory: 'owner go: neither' with the settings applied"
{ twenty 'not met' 'not met: P3' 'apply and move' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t M-ow2 FAIL 20-3 "mandatory: settings applied and the address moved with a precondition not met"
{ twenty met 'all met' 'apply and move' open; live20 "$made" 'not moved (v5.0 live checks open)' 'not moved' 'not done' https://old.example.invalid -; } | rec 20-go-live-inputs.md
t M-ow3 FAIL 20-3 "mandatory: settings applied while the v5.0 live checks are open"
{ twenty met 'all met' 'apply only' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t M-ow6 FAIL 20-3 "mandatory: the address moved although the owner's go is 'apply only'"
{ twenty met 'all met' 'move only' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t M-ow7 FAIL 20-3 "mandatory: the settings applied although the owner's go is 'move only'"
{ p19; p19d none; } | rec 19-decision.md
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t M-ow4 FAIL 20-3 "mandatory: settings applied although the owner decided none"
{ p19; p19d; } | rec 19-decision.md
inv "$GAP3"
{ p20 met met met met met 'not met'; echo "$c1_met"; echo 'go-live preconditions: not met: P6'; p20_tail; echo 'owner go: apply and move (2026-12-21)'; echo 'v5.0 live checks on the deployment: finished (2026-12-21)'; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t M-ow5 FAIL 20-3 "mandatory: both steps made although a SITE gap has no disposition (P6 not met)"
{ p20 met met met met met met; echo "$c1_met"; echo 'go-live preconditions: all met'; p20_tail; echo 'owner go: apply and move (2026-12-21)'; echo 'v5.0 live checks on the deployment: finished (2026-12-21)'; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
t M-ow5b FAIL 20-3 "mandatory: both steps made, 'all met' written, and a SITE gap without a disposition"
{ p20 met met met met met 'not met'; echo "$c1_met"; echo 'go-live preconditions: not met: P6'; p20_tail; echo 'owner go: apply and move (2026-12-21)'; echo 'v5.0 live checks on the deployment: finished (2026-12-21)'; echo 'applied: nothing (preconditions not met)'; echo 'address: not moved (preconditions not met)'; } | rec 20-go-live-inputs.md
t P1-t6 PASS 20-3 "an open SITE gap: neither step, with the reason"
inv
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved" | grep -v 'LIVE-20 owner start'; } | rec 20-go-live-inputs.md
t S1-f9 FAIL 20-3 "R0-11: the two one-way steps with no LIVE-20 owner start line"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved" 'moved by the owner (2026-12-22)' passed https://rag-med.laoxiang.app '' 2026-12-20; } | rec 20-go-live-inputs.md
t D-20f FAIL 20-3 "the owner start is dated before the owner's go"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved" 'not moved' 'not done'; } | rec 20-go-live-inputs.md
t 20.3-f1 FAIL 20-3 "the address moved without a passed sign-in check and the owner's auth-URL line"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved" 'moved by the owner (2026-12-22)' passed https://old.example.invalid; } | rec 20-go-live-inputs.md
t MV-f1 FAIL 20-3 "the address moved and the address after is still the old host"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved" 'moved by the owner (2026-12-22)' passed https://rag-med.laoxiang.app -; } | rec 20-go-live-inputs.md
t MV-f2 FAIL 20-3 "the address moved without the allow-list line"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" 'moved to https://other.example.invalid'; } | rec 20-go-live-inputs.md
t MV-f3 FAIL 20-3 "the address moved to another host"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved" | grep -v '^probe after'; } | rec 20-go-live-inputs.md
t 20.3-f2 FAIL 20-3 "no probe after the steps"
{ twenty met 'all met' neither finished; echo 'applied: nothing (owner go: neither)'; echo 'address: not moved (owner go: neither)'; } | rec 20-go-live-inputs.md
t C18-t2 PASS 20-3 "'owner go: neither': nothing applied, nothing moved, no call"
{ twenty met 'all met' neither finished; echo 'LIVE-20 owner start: 2026-12-22'; echo "values before: 41 names sha256 $ha"; echo 'applied: nothing (owner go: neither)'; echo 'address: not moved (owner go: neither)'; } | rec 20-go-live-inputs.md
t A3-20f1 FAIL 20-3 "A3 class: neither step made, and an owner start with a values line"
{ twenty met 'all met' neither finished; echo 'applied: nothing (owner go: neither)'; echo 'address: not moved (owner go: neither)'; echo 'site address before: https://old.example.invalid'; echo 'sign-in check: passed'; echo 'pre-launch deployment recorded'; } | rec 20-go-live-inputs.md
t A3-20f2 FAIL 20-3 "A3 class: neither step made, and address, sign-in and closing lines"
{ twenty met 'all met' neither finished; echo 'applied: nothing (owner go: neither)'; echo 'address: not moved (owner go: neither)'; echo 'auth urls: moved by the owner (2026-12-22)'; } | rec 20-go-live-inputs.md
t A3-20f3 FAIL 20-3 "A3 class: neither step made, and an auth-URL line"
{ twenty 'not met' 'not met: P3' 'apply and move' finished; echo 'applied: nothing (preconditions not met)'; echo 'address: not moved (preconditions not met)'; } | rec 20-go-live-inputs.md
t C18-t4 PASS 20-3 "a precondition not met: neither step, with the reason"
{ twenty met 'all met' 'apply and move' finished; echo 'applied: nothing (preconditions not met)'; echo 'address: not moved (preconditions not met)'; } | rec 20-go-live-inputs.md
t C18-f5 FAIL 20-3 "neither step with a reason the records do not show, while every condition holds"
{ twenty met 'all met' 'move only' finished; live20 'nothing (owner go: move only)' "$moved"; } | rec 20-go-live-inputs.md
t C18-t3 PASS 20-3 "'move only': the address moved, nothing applied"
{ twenty met 'all met' 'apply only' finished; live20 "$made" 'not moved (owner go: apply only)' 'not moved' 'not done' https://old.example.invalid -; } | rec 20-go-live-inputs.md
t AO-t1 PASS 20-3 "'apply only': the settings applied, the address kept"
{ twenty met 'all met' 'apply only' finished; live20 "$made" 'not moved (owner go: apply only)' 'not moved' 'not done' https://rag-med.laoxiang.app -; } | rec 20-go-live-inputs.md
t AO-f1 FAIL 20-3 "'apply only' and the address after differs from the address before"
{ twenty met 'all met' 'apply only' finished; live20 "$made" 'not moved (owner go: apply only)' 'not moved' 'not done' https://old.example.invalid; } | rec 20-go-live-inputs.md
t AO-f2 FAIL 20-3 "'apply only' with an allow-list line of a move"
{ twenty met 'all met' 'apply only' finished; live20 "$made" 'not moved (owner go: apply only)' 'moved by the owner (2026-12-22)' 'not done' https://old.example.invalid -; } | rec 20-go-live-inputs.md
t AO-f3 FAIL 20-3 "'apply only' with the auth URLs moved"
{ twenty met 'all met' 'apply and move' finished; live20 "$made" "$moved"; } | rec 20-go-live-inputs.md
{ echo 'target ref8: e9539992'; echo 'deployment lock: taken'; } | rec operations-08.1-20.md
t 20.3-f3 FAIL 20-3 "the deployment lock is not released"
{ echo 'target ref8: e9539992'; echo 'deployment lock: taken'; echo 'deployment lock: released'; } | rec operations-08.1-20.md
t C18-t1b PASS 20-3 "the truthful record again"
