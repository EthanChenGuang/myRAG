# plan 08.1-16: the real set. cmds: 16-1 (the reviewer's work), 16-2 (promotion and freeze)
S16='LIVE-16: not run (owner decision)'
b_nofit() { { [ "${1:-owner decision}" = 'owner decision' ] || echo "$MAN"; echo "benchmark kind: no fit (${1:-owner decision})"; } | rec 06-benchmark.md; }
b_notrun() { { echo 'BENCH cap approved: $3.00 (2026-12-01)'; echo 'BENCH: not run (owner decision)'; } | rec 06-benchmark.md; }
b_built() { { echo "$MAN"; echo "benchmark file built: ${1:-80} items sha256 $hc"; } | rec 06-benchmark.md; }
r_works() { echo 'review path: works' | rec 05-review-setup.md; }
# the lines of the session's own free read: g_read [sample|-] [no-answer line] [reasons line]
g_read() { est LIVE-16 1 0.00 read supabase 3 certain read-only reviewer-files
  echo "${2:-golden v1 review no-answer: rejected 4 of 40 [0.040, 0.231]}"; echo 'golden v1 review multi-evidence: rejected 6 of 98 [0.028, 0.127]'; echo 'golden v1 review seeded: rejected 3 of 60 [0.017, 0.137]'
  echo "${3:-golden v1 review reasons: wrong answer=5; evidence does not support=4; ambiguous question=2; answer present although marked no-answer=1; other=1}"
  [ "${1:--}" = - ] || echo "benchmark sample: answerable alone $1 of 30"; act LIVE-16 1; }
IMP='import: read=250 added=240 duplicates=6 rejected_pii=2 truncated=1 empty=2'
# f1 [sample|-] [import line] [owner start date] [receipt date]
f1() { reg_block; echo "split record sha256: $ha"; g_read "${1:--}"; echo "LIVE-16 owner start: ${3:-2026-12-10}"; echo "${2:-$IMP}"; echo "reviewer work received: ${4:-2026-12-14}"; }
# f2 items general colloquial no_answer reserve promoted [slice lines...]
f2() { local items="$1" gen="$2" col="$3" noa="$4" res="$5" prom="$6"; shift 6
  echo "promoted: items=$prom"; echo 'dropped by the personal-data check: 0'; echo "promoted by tool label: dev=$items test=$res"; echo "provenance: historical=$prom other=0"
  echo 'categories outside the three: 0'; echo 'answerable items on non-verdict documents: 0'
  echo "verdict population: items=$items general=$gen colloquial=$col no_answer=$noa"; echo "reserve: items=$res"; printf '%s\n' "$@"
  echo "promoted file sha256: $ha"; echo "verdict file sha256: $hb"; echo "reserve file sha256: $hc"; echo "split manifest sha256: $hv"
  echo 'real items read by an arm before the freeze: 0'; echo "provenance stated: the reviewer's own questions, entered through the historical-question import"; echo "real set v1 frozen: ${FZ:-2026-12-15}"; }
NONE='slices below 51: none'; KN='benchmark kind: no fit (owner decision)'
ok2() { f2 168 56 56 56 72 240 "$NONE"; }

# ---- the not-met state
b_nofit
echo 'G05: not met: no reviewer' | rec 05-review-setup.md; echo 'G16: not met: no reviewer' | rec 16-real-set.md
t 16a1 PASS 16-1 'no reviewer: one line, from the record of plan 05'
t 16a1b PASS 16-2 'no reviewer: task 2 skipped'
echo 'G16: not met: review path blocked' | rec 16-real-set.md
t 16a4 FAIL 16-1 'review path blocked written while plan 05 says no reviewer'
{ echo 'review path: blocked'; echo 'review path blocked kind: panel cannot label'; } | rec 05-review-setup.md
t 16a2 PASS 16-1 'review path blocked: one line, from the record of plan 05'
echo 'G16: not met: no reviewer' | rec 16-real-set.md
t 16a4b FAIL 16-1 'no reviewer written while plan 05 says review path blocked'
{ echo 'G16: not met: review path blocked'; g_read; } | rec 16-real-set.md
t 16a5 FAIL 16-1 'not met, and review lines of a fetch'
t 16a5b FAIL 16-2 'not met, and review lines of a fetch (task 2)'
{ echo 'G16: not met: review path blocked'; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
t 16a6 FAIL 16-2 'not met, and a benchmark kind line'
t 16a6b FAIL 16-1 'not met, and a benchmark kind line (task 1)'
{ echo 'G16: not met: review path blocked'; echo "$S16"; } | rec 16-real-set.md
t 16a8 FAIL 16-1 'both end-state lines'
t 16a8b FAIL 16-2 'both end-state lines (task 2)'
{ echo 'G16: not met: review path blocked'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; } | rec 16-real-set.md
t 16a7 FAIL 16-1 'not met, and an import'
r_works
echo 'G16: not met: no reviewer' | rec 16-real-set.md
t 16a3 FAIL 16-1 'no reviewer written while plan 05 says the review path works'
t 16a3b FAIL 16-2 'the same line on the task 2 check'

# ---- the owner-decision state
{ reg_block; echo "$S16"; } | rec 16-real-set.md
t 16b1 PASS 16-1 'owner decision: nothing fetched'
t 16b1b PASS 16-2 'owner decision: task 2 skipped'
{ reg_block; g_read; echo "$S16"; } | rec 16-real-set.md
t 16b2 PASS 16-1 'owner decision: the lines of the free read stay'
t 16b2b PASS 16-2 'owner decision with read lines: task 2 skipped'
{ reg_block; g_read | grep -v '^LIVE-16 step'; echo "$S16"; } | rec 16-real-set.md
t 16b3 FAIL 16-1 'owner decision: review lines without the step lines of the fetch'
{ reg_block; g_read; echo 'LIVE-16 owner start: 2026-12-10'; echo "$S16"; } | rec 16-real-set.md
t 16b4 FAIL 16-1 'owner decision next to an owner start'
t 16b4b FAIL 16-2 'owner decision next to an owner start (task 2)'
{ reg_block; g_read; echo "$IMP"; echo "$S16"; } | rec 16-real-set.md
t 16b5 FAIL 16-1 'owner decision next to an import line'
{ reg_block; g_read; echo "$S16"; echo 'promoted: items=10'; } | rec 16-real-set.md
t 16b6 FAIL 16-2 'owner decision next to a promotion line'
t 16b6b FAIL 16-1 'owner decision next to a promotion line (task 1)'
{ reg_block; g_read; echo "$S16"; echo "$KN"; } | rec 16-real-set.md
t 16b10 FAIL 16-2 'owner decision next to a benchmark kind line'
{ reg_block; g_read; echo "$S16"; echo "verdict file sha256: $hb"; } | rec 16-real-set.md
t 16b11 FAIL 16-2 'owner decision next to a verdict file hash'
{ reg_block; g_read 26; echo "$S16"; } | rec 16-real-set.md
t 16b7 FAIL 16-1 'owner decision: a sample line although plan 06 built no file'
{ g_read; echo "$S16"; } | rec 16-real-set.md
t 16b8 FAIL 16-1 'owner decision without the registration block'
echo 'REVIEW: not run (owner decision)' | rec 05-review-setup.md
{ reg_block; echo "$S16"; } | rec 16-real-set.md
t 16b9 FAIL 16-1 'owner decision while plan 05 has no working review path'
r_works

# ---- task 1 complete
f1 | rec 16-real-set.md
t 16c1 PASS 16-1 'the reviewer work received: counts agree'
f1 26 | rec 16-real-set.md
t 16c4 FAIL 16-1 'a sample line although plan 06 built no file'
b_built
t 16c2 PASS 16-1 'plan 06 built a file: the sample line stands'
f1 | rec 16-real-set.md
t 16c3 FAIL 16-1 'plan 06 built a file and no sample line stands'
f1 31 | rec 16-real-set.md
t 16c17 FAIL 16-1 'a sample of 31 of 30'
b_nofit
f1 - 'import: read=250 added=240 duplicates=6 rejected_pii=2 truncated=1 empty=5' | rec 16-real-set.md
t 16c5 FAIL 16-1 'the import counts do not add up'
f1 - 'import: rows=250 imported=240 duplicates=6 masked=2 refused=2' | rec 16-real-set.md
t 16c6 FAIL 16-1 'an import line that is not the command counts'
f1 - 'import: read=10 added=0 duplicates=6 rejected_pii=2 truncated=0 empty=2' | rec 16-real-set.md
t 16c19 FAIL 16-1 'nothing was added by the import'
f1 - 'import: read=250 added=240 duplicates=6 rejected_pii=2 truncated=300 empty=2' | rec 16-real-set.md
t 16c19b FAIL 16-1 'more truncated than added questions'
{ reg_block; g_read - '' 'golden v1 review reasons: wrong answer=5; evidence does not support=4; ambiguous question=2; answer present although marked no-answer=1; other=9'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16c7 FAIL 16-1 'the reason counts do not add up to the rejected items'
{ reg_block; g_read - 'golden v1 review no-answer: rejected 50 of 40 [0.040, 0.231]' 'golden v1 review reasons: wrong answer=51; evidence does not support=4; ambiguous question=2; answer present although marked no-answer=1; other=1'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16c8 FAIL 16-1 'more rejected than read items in a group'
{ reg_block; g_read - 'golden v1 review no-answer: rejected 4 of 40 [0.200, 0.400]'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16c9 FAIL 16-1 'the rejected share lies outside its interval'
# plan check, iteration 4 (F2): the interval is the 95% Wilson interval, written with three places
{ reg_block; g_read - 'golden v1 review no-answer: rejected 4 of 40 [0.000, 1.000]'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16w1 FAIL 16-1 'F2: an interval that only contains the share: [0.000, 1.000]'
{ reg_block; g_read - 'golden v1 review no-answer: rejected 4 of 40 [0.0, 1.0]'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16w2 FAIL 16-1 'F2: the same with one place (the false record of the plan check)'
{ reg_block; g_read - 'golden v1 review no-answer: rejected 4 of 40 [0.04, 0.23]'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16w3 FAIL 16-1 'F2: bounds written with two places'
{ reg_block; g_read - 'golden v1 review no-answer: rejected 4 of 40 [0.100, 0.100]'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16w4 FAIL 16-1 'F2: the share written as both bounds'
{ reg_block; g_read - 'golden v1 review no-answer: rejected 4 of 40 [0.040, 0.193]'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16w5 FAIL 16-1 'F2: the upper bound of a normal interval, not the Wilson bound'
{ reg_block; g_read - 'golden v1 review no-answer: rejected 4 of 40 [0.040, 0.231]'; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16w6 PASS 16-1 'the Wilson bounds of 4 of 40'
f1 | grep -v '^LIVE-16 owner start' | rec 16-real-set.md
t 16c10 FAIL 16-1 'no owner start'
{ reg_block; g_read; echo "$IMP"; echo 'LIVE-16 owner start: 2026-12-10'; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16c11 FAIL 16-1 'the owner start lies below the import line'
f1 - "$IMP" 2026-12-10 2026-12-08 | rec 16-real-set.md
t 16c12 FAIL 16-1 'the receipt date lies before the owner start'
f1 | grep -v '^LIVE-16 step 1 estimate' | rec 16-real-set.md
t 16c13 FAIL 16-1 'the fetch has no estimate line'
{ reg_block; echo 'golden v1 review no-answer: rejected 4 of 40 [0.040, 0.231]'; est LIVE-16 1 0.00 read supabase 3 certain read-only reviewer-files; echo 'golden v1 review multi-evidence: rejected 6 of 98 [0.028, 0.127]'; echo 'golden v1 review seeded: rejected 3 of 60 [0.017, 0.137]'; echo 'golden v1 review reasons: wrong answer=5; evidence does not support=4; ambiguous question=2; answer present although marked no-answer=1; other=1'; act LIVE-16 1; echo 'LIVE-16 owner start: 2026-12-10'; echo "$IMP"; echo 'reviewer work received: 2026-12-14'; } | rec 16-real-set.md
t 16c14 FAIL 16-1 'a review line lies above the estimate of the fetch'
f1 | grep -v '^golden v1 review seeded' | rec 16-real-set.md
t 16c15 FAIL 16-1 'no line of the seeded group'
f1 | grep -v '^golden v1 review reasons' | rec 16-real-set.md
t 16c15b FAIL 16-1 'no reasons line'
{ f1; echo "$S16"; } | rec 16-real-set.md
t 16c16 FAIL 16-1 'the owner-decision line next to an import'
{ echo 'review path: blocked'; echo 'review path blocked kind: panel cannot label'; } | rec 05-review-setup.md
f1 | rec 16-real-set.md
t 16c18 FAIL 16-1 'the reviewer work on record while plan 05 says review path blocked'
r_works
f1 | sed 's/(read; supabase; items=3; certain; read-only; run=reviewer-files)/(runner; supabase; items=3; certain; no site change; run=reviewer-files)/' | rec 16-real-set.md
t 16c20 FAIL 16-1 'the fetch written as a step of another kind'

# ---- task 2: promotion and freeze
{ f1; ok2; echo "$KN"; } | rec 16-real-set.md
t 16d1 PASS 16-2 'frozen above floor and target; the kind copied from plan 06'
t 16d1a PASS 16-1 'the frozen record on the task 1 check'
{ f1; f2 120 40 52 28 60 180 'slice below 51: general n=40' 'slice below 51: no_answer n=28'; echo "$KN"; } | rec 16-real-set.md
t 16d2 PASS 16-2 'between floor and target: each slice below 51 has its line'
{ f1; f2 099 37 37 025 60 159 'slice below 51: general n=37' 'slice below 51: colloquial n=37' 'slice below 51: no_answer n=025'; echo "$KN"; } | rec 16-real-set.md
t 16d3 FAIL 16-2 'D1: 99 verdict items written with three digits'
{ f1; f2 100 50 50 000 60 160 'slice below 51: general n=50' 'slice below 51: colloquial n=50' 'slice below 51: no_answer n=000'; echo "$KN"; } | rec 16-real-set.md
t 16d4 FAIL 16-2 'D2: no must-refuse item in a population of 100'
{ f1; f2 120 10 10 28 60 180 'slice below 51: general n=10' 'slice below 51: colloquial n=10' 'slice below 51: no_answer n=28'; echo "$KN"; } | rec 16-real-set.md
t 16d5 FAIL 16-2 'D3: categories that do not add up to the items'
{ f1; f2 120 10 10 100 60 180 "$NONE"; echo "$KN"; } | rec 16-real-set.md
t 16d6 FAIL 16-2 'D3: two slices of 10 items recorded as none below 51'
{ f1; f2 120 40 52 28 60 180 'slice below 51: general n=45' 'slice below 51: no_answer n=28'; echo "$KN"; } | rec 16-real-set.md
t 16d7 FAIL 16-2 'a slice line with another count than the population line'
{ f1; f2 168 56 56 56 72 300 "$NONE"; echo "$KN"; } | rec 16-real-set.md
t 16d8 FAIL 16-2 'promoted items are not the verdict items plus the reserve'
{ f1; f2 168 56 56 56 72 240 "$NONE" 'slice below 51: other n=3'; echo "$KN"; } | rec 16-real-set.md
t 16d9 FAIL 16-2 'a slice line of a category outside the three'
{ f1; f2 168 56 56 56 72 240 'slice below 51: general n=56'; echo "$KN"; } | rec 16-real-set.md
t 16d9b FAIL 16-2 'a slice line of a category at 56'
{ f1; ok2 | sed 's/^promoted by tool label: .*/promoted by tool label: dev=150 test=90/'; echo "$KN"; } | rec 16-real-set.md
t 16d10 FAIL 16-2 'the tool label counts are not the verdict population and the reserve'
{ f1; ok2 | sed 's/^provenance: historical=.*/provenance: historical=200 other=0/'; echo "$KN"; } | rec 16-real-set.md
t 16d11 FAIL 16-2 'the provenance counts do not add up to the promoted items'
{ f1; ok2 | sed 's/^answerable items on non-verdict documents: 0/answerable items on non-verdict documents: 3/'; echo "$KN"; } | rec 16-real-set.md
t 16d12 FAIL 16-2 'frozen with answerable items on non-verdict documents'
{ f1; ok2 | sed 's/^categories outside the three: 0/categories outside the three: 2/'; echo "$KN"; } | rec 16-real-set.md
t 16d13 FAIL 16-2 'frozen with items of another category'
{ f1; FZ=2026-12-12 ok2; echo "$KN"; } | rec 16-real-set.md
t 16d14 FAIL 16-2 'the freeze date lies before the receipt date'
{ f1; echo 'verdict population: below floor'; ok2; echo "$KN"; } | rec 16-real-set.md
t 16d15 FAIL 16-2 'a below-floor line next to a freeze'
{ f1; ok2; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
t 16d16 FAIL 16-2 'fit although plan 06 recorded no fit'
{ f1; ok2; echo 'benchmark kind: no fit (questions depend on the given document)'; } | rec 16-real-set.md
t 16d17 FAIL 16-2 'a no-fit reason that is not the line of plan 06'
{ f1; ok2; echo "$KN"; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
t 16d24 FAIL 16-2 'two benchmark kind lines'
{ f1; ok2; } | rec 16-real-set.md
t 16d24b FAIL 16-2 'no benchmark kind line'
{ f1; ok2 | grep -v '^verdict file sha256'; echo "$KN"; } | rec 16-real-set.md
t 16d25 FAIL 16-2 'no verdict file hash'
{ f1; ok2; echo "$KN"; echo "$S16"; } | rec 16-real-set.md
t 16d26 FAIL 16-2 'a freeze next to the owner-decision line'
{ f1; ok2; echo "$KN"; echo 'G16: not met: no reviewer'; } | rec 16-real-set.md
t 16d26b FAIL 16-2 'a freeze next to the not-met line'
{ f1; echo 'real set v1 frozen: 2026-12-15'; ok2 | grep -v '^real set v1 frozen'; echo "$KN"; } | rec 16-real-set.md
t 16d27 FAIL 16-2 'the freeze line lies above the promotion line'
{ f1; ok2 | grep -v '^provenance stated'; echo "$KN"; } | rec 16-real-set.md
t 16d28 FAIL 16-2 'no provenance sentence'
{ f1; ok2 | sed 's/^real items read by an arm before the freeze: 0/real items read by an arm before the freeze: 2/'; echo "$KN"; } | rec 16-real-set.md
t 16d29 FAIL 16-2 'real items were read before the freeze'
{ f1 | grep -v '^LIVE-16 owner start'; echo 'promoted: items=240'; echo 'LIVE-16 owner start: 2026-12-10'; ok2 | grep -v '^promoted: items'; echo "$KN"; } | rec 16-real-set.md
t 16d30 FAIL 16-2 'the owner start lies below the import and promotion lines'
{ f1; ok2 | sed 's/^promoted: items=240$/promoted: items=240 dropped by the personal-data check=0/' | grep -v '^dropped by'; echo "$KN"; } | rec 16-real-set.md
t 16d32 FAIL 16-2 'the promotion line in another form than G16-2 registers'
{ f1; ok2 | grep -v '^reserve: items'; echo "$KN"; } | rec 16-real-set.md
t 16d33 FAIL 16-2 'no reserve line'
b_built 80
{ f1 26; ok2; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
t 16d18 PASS 16-2 'a built file, 26 of 30 answerable alone: fit with the built count'
t 16d18a PASS 16-1 'the same record on the task 1 check'
{ f1 24; ok2; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
t 16d31 PASS 16-2 'the boundary: 24 of 30 is fit'
{ f1 23; ok2; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
t 16d19 FAIL 16-2 'fit with 23 of 30'
{ f1 23; ok2; echo 'benchmark kind: no fit (questions depend on the given document)'; } | rec 16-real-set.md
t 16d20 PASS 16-2 'no fit with 23 of 30'
{ f1 26; ok2; echo 'benchmark kind: no fit (questions depend on the given document)'; } | rec 16-real-set.md
t 16d21 FAIL 16-2 'no fit with 26 of 30'
{ f1 26; ok2; echo 'benchmark kind: fit (75 items)'; } | rec 16-real-set.md
t 16d22 FAIL 16-2 'fit with another count than the built file'
{ f1; ok2; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
t 16d23 FAIL 16-2 'fit without a sample line'
{ f1 26; ok2; echo "$KN"; } | rec 16-real-set.md
t 16d23b FAIL 16-2 'a built file and the kind written as an owner decision'
b_nofit 'fewer than 51 fitting items'
{ f1; ok2; echo 'benchmark kind: no fit (fewer than 51 fitting items)'; } | rec 16-real-set.md
t 16d34 PASS 16-2 'the kind copied from plan 06: fewer than 51 fitting items'
b_notrun
f1 | rec 16-real-set.md
t 16e1 PASS 16-1 'plan 06 ended with BENCH not run: no sample line'
f1 26 | rec 16-real-set.md
t 16e2 FAIL 16-1 'plan 06 ended with BENCH not run, and a sample line stands'
{ f1; ok2; echo "$KN"; } | rec 16-real-set.md
t 16e3 PASS 16-2 'plan 06 ended with BENCH not run: the kind reads no fit (owner decision)'
{ f1; ok2; echo 'benchmark kind: fit (80 items)'; } | rec 16-real-set.md
t 16e4 FAIL 16-2 'plan 06 ended with BENCH not run, and the kind reads fit'
{ f1; ok2; echo 'benchmark kind: no fit (fewer than 51 fitting items)'; } | rec 16-real-set.md
t 16e5 FAIL 16-2 'plan 06 ended with BENCH not run, and the kind names another reason'
{ f1; ok2; } | rec 16-real-set.md
t 16e6 FAIL 16-2 'plan 06 ended with BENCH not run, and no kind line stands'
b_nofit
{ f1; ok2; echo "$KN"; } | rec 16-real-set.md
# a line read only through 'implies ... has', with a pattern that admits several values: a second sample line with another count
b_built
{ f1 26; echo 'benchmark sample: answerable alone 3 of 30'; } | rec 16-real-set.md
t H-16f1 FAIL 16-1 "two benchmark sample lines with different counts"
f1 26 | rec 16-real-set.md
t H-16t PASS 16-1 "the truthful record: one sample line"
b_nofit
{ f1; ok2; echo "$KN"; } | rec 16-real-set.md
