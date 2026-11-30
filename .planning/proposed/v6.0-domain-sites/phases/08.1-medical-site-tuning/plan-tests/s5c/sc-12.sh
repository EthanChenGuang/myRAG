# plan 12: dictionary arm
J12="12-dictionary-arm.json"
t1yes='T1: use: yes (2026-12-01)'
p12_head() { reg_block; echo 'TERMS cap approved: $3.00 (2026-12-01)'; ev E1 E3; echo "${1:-$t1yes}"; }
p12_build() { echo 'licence rows checked: T1'; echo "listing source: private copy of plan 08.1-06 sha256 $ha"; echo 'dictionary build: entries=1200 variants=5400 dropped ambiguous=12 dropped long=3 batches=2'; echo "dictionary csv sha256: $hb"; }
p12_import() { p12_build; echo 'TERMS owner start: 2026-12-03'; echo "import: batches applied=2 create=1200 update=0 unchanged=0 layer_version=3 entries_sha256=$hc"; echo 'layer: workspace'; }
p12_arm() { valid_arm "$1" "${2:-no difference shown}"; echo "$1 traces with an expansion: 41 of 300"; echo "$1 no-answer slice vs REF-B: correct_refusal_rate -0.010 [-0.040, 0.020] within band"; }
p12_end() { echo 'deployment restored: yes'; echo 'imported layer kept: yes (inert while the switch is off)'; usage TERMS 3; echo "TERMS spend: \$${1:-2.40}"; echo 'dictionary arm recorded'; }
imports='"imports": [{"dry_run_issues": 0, "create": 700, "update": 0, "unchanged": 0, "layer_version": 2}, {"dry_run_issues": 0, "create": 500, "update": 0, "unchanged": 0, "layer_version": 3}]'
j12() { echo "{$imports, \"runs\": [$1]}" | num "$J12"; }
early12() { echo "V5: not run ($1)"; echo "L5: not run ($1)"; echo 'deployment restored: yes (unchanged)'; }

{ p12_head; p12_import; } | rec 12-dictionary-arm.md; j12 ""
t 12.1-t1 PASS 12-1 "task 1 truthful: copied licence line, listing from the private copy, build, owner start, import"
{ p12_head; p12_import | grep -v 'owner start'; } | rec 12-dictionary-arm.md
t 12.1-f1 FAIL 12-1 "R0-11: an import with no TERMS owner start line"
{ p12_head; p12_import | grep -v '^listing source'; } | rec 12-dictionary-arm.md
t C5-f1 FAIL 12-1 "C5: the record does not say where the listing came from"
{ p12_head; p12_import | sed "s/^listing source: .*/listing source: download (2026-12-02) sha256 $ha/"; } | rec 12-dictionary-arm.md
t C5-f2 FAIL 12-1 "C5: a downloaded listing with no step lines"
p12_dl() { p12_import | awk -v e="$(est TERMS 1 0.00 download agency 3 certain read-only listing-download)" -v s="listing source: download (2026-12-02) sha256 $ha" -v a="$(act TERMS 1)" '/^listing source/ {print e; print s; print a; next} {print}'; }
{ p12_head; p12_dl; } | rec 12-dictionary-arm.md
t C5-t1 PASS 12-1 "C5: a downloaded listing with its registered download step"
{ p12_head; p12_import; est TERMS 1 0.00 download agency 3 certain read-only listing-download; act TERMS 1; } | rec 12-dictionary-arm.md
t C5-f3 FAIL 12-1 "C5: the private copy named, and a download step line as well"
{ p12_head; p12_import | sed 's/entries=1200/entries=20001/'; } | rec 12-dictionary-arm.md
t G12-f1 FAIL 12-1 "G12-2: 20,001 entries"
{ p12_head; p12_import | sed 's/batches applied=2/batches applied=1/'; } | rec 12-dictionary-arm.md
t G12-f2 FAIL 12-1 "G12-2: one batch applied of two built"
echo "{$imports, \"runs\": []}" | sed 's/"dry_run_issues": 0, "create": 500/"dry_run_issues": 2, "create": 500/' | num "$J12"
{ p12_head; p12_import; } | rec 12-dictionary-arm.md
t G12-f3 FAIL 12-1 "G12-2: a batch applied although its dry run reported issues"
echo '{"imports": [], "runs": []}' | num "$J12"
{ p12_head; early12 'in-memory reading'; } | rec 12-dictionary-arm.md
t 12.1-t2 PASS 12-1 "task 1 truthful: in-memory reading shown worse, nothing imported, deployment unchanged"
t 12.2-t2 PASS 12-2 "task 2 holds in that outcome"
{ p12_head; p12_build; early12 'owner decision'; } | rec 12-dictionary-arm.md
t 12.1-t2b PASS 12-1 "task 1 truthful: built, the owner did not start the import"
t 12.2-t2b PASS 12-2 "task 2 holds in that outcome"
licence 'T1: use: no (2026-12-02)'
{ p12_head 'T1: use: no (2026-12-02)'; early12 'owner decision'; } | rec 12-dictionary-arm.md
t 12.1-t2c PASS 12-1 "task 1 truthful: the register's last T1 line reads no, copied; both arms not run"
j12 ""
{ p12_head 'T1: use: no (2026-12-02)'; p12_import; } | rec 12-dictionary-arm.md
t LIC-12f1 FAIL 12-1 "G01-1: an import although the copied T1 line reads no"
{ p12_head; p12_import; } | rec 12-dictionary-arm.md
t LIC-12f2 FAIL 12-1 "G01-1: the record copies an older 'yes' line; the register's last T1 line reads no"
licence
{ p12_head | grep -v '^T1: use'; p12_import; } | rec 12-dictionary-arm.md
t LIC-12f3 FAIL 12-1 "G01-1: an import with no copied T1 line"
{ p12_head; early12 'owner decision'; echo "import: batches applied=2 create=1200 update=0 unchanged=0 layer_version=3 entries_sha256=$hc"; } | rec 12-dictionary-arm.md
t C8-f2 FAIL 12-1 "C8 (task 1): V5 and L5 not run and '(unchanged)' although an import line exists"
t C8-f2b FAIL 12-2 "C8 (task 2): the same record"
{ p12_head; p12_import; echo 'V5: not run (in-memory reading)'; echo 'L5: not run (in-memory reading)'; } | rec 12-dictionary-arm.md
t A3-12f1 FAIL 12-1 "A3 class: an in-memory not-run line next to an import"
{ p12_head; p12_import; echo 'V5: not run (owner decision)'; p12_arm L5; } | rec 12-dictionary-arm.md
j12 "$(num_run L5 true)"
t C8-f1 FAIL 12-2 "C8 (task 2): V5 not run while L5 ran; no values read, spend, restore or lock line"

# task 2
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
j12 "$(num_run V5 true "$(figs 0.80 0.90 0.05 0.03 -0.01 600 1500)"), $(num_run L5 true)"; lock 12
t 12.2-t1 PASS 12-2 "task 2 truthful: values read, both arms valid below their own probes, expansions, figures, spend, restore"
t 12.1-t3 PASS 12-1 "task 1 still holds after task 2"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 | sed 's/expansion: 41 of 300/expansion: 0 of 300/'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
t 12.2-f1 FAIL 12-2 "a run recorded valid=yes with no trace showing an expansion"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 | sed 's/correct_refusal_rate -0.010 \[-0.040, 0.020\] within band/correct_refusal_rate -0.060 [-0.090, -0.030] within band/'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
t NA-12f1 FAIL 12-2 "'within band' next to a refusal loss of 0.060 on the no-answer slice"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5; p12_arm L5 | sed 's/within band/beyond band/'; p12_end; } | rec 12-dictionary-arm.md
t NA-12f2 FAIL 12-2 "'beyond band' next to a refusal difference of -0.010"
{ p12_head; p12_import; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
t 12.2-st FAIL 12-2 "st4: arms ran, the read of the deployment's values has no step lines"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 'shown better'; p12_arm L5; p12_end | grep -v 'TERMS step 3'; } | rec 12-dictionary-arm.md
t 12.2-st2 FAIL 12-2 "st4: arms ran, the usage read has no step lines"
{ p12_head; p12_import; vals TERMS 2 | sed 's/(read; vercel;/(env change; vercel;/; s/read-only/site change/'; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
t 12.2-st3 FAIL 12-2 "st4: the step declared as an env change (owner-started, but not the line the plan registers)"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 'shown better' | grep -v '^V5 probe'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
t E5-12f1 FAIL 12-2 "E5: V5 ran with no probe line"
{ p12_head; p12_import; vals TERMS 2; probe V5; probe L5; p12_arm V5 'shown better' | grep -v '^V5 probe'; p12_arm L5 | grep -v '^L5 probe'; p12_end; } | rec 12-dictionary-arm.md
t E5-12f2 FAIL 12-2 "E5: V5 ran after the deployment moved to L5's state"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
j12 "$(num_run V5 true -), $(num_run L5 true)"
t C6-12f1 FAIL 12-2 "C6: V5's run entry without the seven figures"
j12 "$(num_run V5 true "$(figs 0.80 0.90 0.05 0.03 0.05 600 1500)"), $(num_run L5 true)"
t C6-12f2 FAIL 12-2 "C6: a worst slice difference above the mean difference (outside its range)"
j12 "$(num_run V5 true), $(num_run L5 true)"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 'shown better'; p12_arm L5; p12_end; echo 'deployment restored: yes (unchanged)'; } | rec 12-dictionary-arm.md
t A4-12f FAIL 12-2 "A4 class: '(unchanged)' next to the full set"
{ p12_head; p12_import; vals TERMS 2; echo 'V5: not run (egress decision)'; echo 'L5: not run (owner decision)'; p12_end 0.00; } | rec 12-dictionary-arm.md
j12 ""
t 12.2-t3 PASS 12-2 "task 2 truthful: imported, the lock taken and the values read, no arm ran"
{ p12_head; p12_import; echo 'V5: not run (egress decision)'; echo 'L5: not run (owner decision)'; echo 'deployment restored: yes (unchanged)'; echo 'imported layer kept: yes (inert while the switch is off)'; echo 'TERMS spend: $0.00'; echo 'dictionary arm recorded'; } | rec 12-dictionary-arm.md
t A3-12f2 FAIL 12-2 "A3 class: '(unchanged)' although an import exists"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | other_manifest | rec 12-dictionary-arm.md
j12 "$(num_run V5 true "" "$hc"), $(num_run L5 true "" "$hc")"
t R8-12f FAIL 12-2 "A1 (R0-8): both dictionary arms with a manifest that is not the tracer's"
{ p12_head; p12_import; vals TERMS 2; p12_arm V5 'shown better'; p12_arm L5; p12_end; } | rec 12-dictionary-arm.md
j12 "$(num_run V5 true "$(figs 0.80 0.90 0.05 0.03 -0.01 600 1500)"), $(num_run L5 true)"
# gates amendment paragraph 16, "What follows for a record": the table of task 2
b12() { p12_head; p12_import; vals TERMS 2; p12_arm V5 'shown better'; p12_arm L5; p12_end; }
tab12() { echo '| arm | recall_at_10 | p95 ms |'; echo '|---|---|---|'; local x; for x in V0 V5 L0 L5; do echo "| ${1-arm }$x${2:-} | 0.78 | 1500 |"; done; }
{ b12; tab12; } | rec 12-dictionary-arm.md
t N16-12t PASS 12-2 "the record with a table whose rows begin with the word 'arm'"
{ b12; tab12 '' ' run'; } | rec 12-dictionary-arm.md
t N16-12f FAIL 12-2 "a table row that begins with the key of a run line"
b12 | rec 12-dictionary-arm.md
# a line read only through 'implies ... has', with a pattern that admits several values (noted by stage 8b for its plans 07 and 09,
# checked here for task 2): a second line of the key with another value
{ b12; echo 'V5 traces with an expansion: 7 of 300'; } | rec 12-dictionary-arm.md
t H-12f1 FAIL 12-2 "two 'traces with an expansion' lines of one arm with different counts"
{ b12; echo 'V5 no-answer slice vs REF-B: correct_refusal_rate -0.090 [-0.140, -0.040] beyond band'; } | rec 12-dictionary-arm.md
t H-12f2 FAIL 12-2 "two no-answer slice lines of one arm, one within band and one beyond band"
b12 | rec 12-dictionary-arm.md
t H-12t PASS 12-2 "the truthful record: one line of each for each arm that ran"
