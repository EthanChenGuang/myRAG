# plan 11: structure arm
arms8="V2C V2 V3 V4 L2C L2 L3 L4"
J11="11-structure-arm.json"
p11_head() { reg_block; echo "$MAN"; echo 'STRUCT cap approved: $8.00 (2026-12-01)'; ev E1 E3; }
p11_s1() { echo 'child tokens: 384'; est STRUCT 1 0.00 read supabase 1 certain read-only ready-count; echo "current ready documents: ${1:-985}"; act STRUCT 1; }
p11_dry() { local p; for p in site-ctl-a site-rules-a site-rules-header-a; do echo "dry run $p: documents=${1:-980} of ${2:-985} projected cost=\$${3:-1.20}"; done; }
p11_reads() { local p; est STRUCT 2 0.00 read supabase 7 certain read-only profile-reads; for p in site-ctl-a site-rules-a site-rules-header-a; do echo "probe $p: chunk ids in profile: ${1:-yes}"; done; echo 'conformance site-rules-a: by rule=900 section_rules_not_satisfied=60 boilerplate_above_threshold=15 tenant_pattern_timeout=5'; echo 'conformance site-rules-header-a: by rule=905 section_rules_not_satisfied=55 boilerplate_above_threshold=15 tenant_pattern_timeout=5'; echo 'active profile unchanged: yes'; act STRUCT 2; }
p11_build() { local p; p11_s1; echo 'STRUCT owner start: 2026-12-02'; p11_dry; for p in site-ctl-a site-rules-a site-rules-header-a; do echo "profile $p: documents=980 chunks=41000 spend=\$1.15"; done; p11_reads; }
p11_v() { vals STRUCT 3; valid_arm V2C; valid_arm V2 'shown better'; echo 'V3: not run (in-memory reading)'; echo 'V4: not run (precondition)'; }
p11_l() { valid_arm L2C; valid_arm L2; invalid_arm L3; echo 'L4: not run (precondition)'; }
p11_att() { local f; for f in V L; do echo "attribution rules ($f): recall_at_10 +0.031 mrr +0.012 beyond band"; echo "attribution header ($f): not available"; echo "attribution filter ($f): not available"; done; }
p11_end() { p11_att; echo 'deployment restored: yes'; usage STRUCT 4; echo 'STRUCT spend: $7.10'; echo 'structure arm recorded'; }
j11_full() { runs_json "$(num_run V2C true)" "$(num_run V2 true)" "$(num_run L2C true)" "$(num_run L2 true)" "$(num_run L3 false)" | num "$J11"; }
not8() { local x; for x in $arms8; do echo "$x: not run ($1)"; done; }

runs_json | num "$J11"
{ p11_head; p11_build; } | rec 11-structure-arm.md
t 11.1-t1 PASS 11-1 "task 1 truthful: ready count, owner start, three dry runs, three builds, three probes"
{ p11_head; p11_build | grep -v 'owner start'; } | rec 11-structure-arm.md
t 11.1-f1 FAIL 11-1 "R0-11: builds and probes with no STRUCT owner start line"
{ p11_head; echo 'STRUCT: not run (owner decision)'; not8 'owner decision'; } | rec 11-structure-arm.md
t 11.1-t2 PASS 11-1 "task 1 truthful: plan 10 not run, nothing built"
t 11.2-t2 PASS 11-2 "task 2 holds in the owner-decision outcome"
t 11.3-t2 PASS 11-3 "task 3 holds in the owner-decision outcome"
{ p11_head; p11_s1; echo 'STRUCT: not run (owner decision)'; not8 'owner decision'; } | rec 11-structure-arm.md
t 11.1-t2b PASS 11-1 "task 1 truthful: the session counted the ready documents, the owner did not start"
t 11.3-t2b PASS 11-3 "task 3 holds in that outcome (the automatic step keeps its lines)"
rm -f "$repo/$L/$J11"
t C6-f0 FAIL 11-1 "C6: the owner-decision outcome without a number file"
t C6-f0b FAIL 11-3 "C6: the same through task 3"
runs_json | num "$J11"
{ p11_head; p11_build; echo 'STRUCT: not run (owner decision)'; not8 'owner decision'; } | rec 11-structure-arm.md
t A3-11f1 FAIL 11-1 "A3 class: 'STRUCT: not run (owner decision)' next to dry-run, build and probe lines"
t A3-11f1b FAIL 11-3 "A3 class: the same through task 3"
t A3-11f1c FAIL 11-2 "A3 class: the same through task 2 (no line of steps 3 and 4 there, so the owner start decides)"
mkdir -p "$repo/$PD/handoffs"; echo 'observed: projection above cap (counts only)' > "$repo/$PD/handoffs/08.1-11-structure-precondition.md"
p11_pre() { p11_head; p11_s1; echo 'STRUCT owner start: 2026-12-02'; p11_dry 980 985 3.00; echo 'STRUCT: not run (precondition)'; echo "STRUCT precondition: ${1:-projection above cap}"; not8 precondition; echo 'STRUCT spend: $0.00'; }
p11_pre | rec 11-structure-arm.md
t 11.1-t3 PASS 11-1 "task 1 truthful: precondition outcome (projection above cap) with kind, spend and hand-off"
t 11.2-t3 PASS 11-2 "task 2 holds in the precondition outcome"
t 11.3-t3 PASS 11-3 "task 3 holds in the precondition outcome"
p11_pre | sed 's/projected cost=\$3.00/projected cost=$1.20/' | rec 11-structure-arm.md
t G11-f1 FAIL 11-1 "G11-2: 'projection above cap' although the three projections fit the cap"
p11_pre 'baseline cannot be re-cut' | rec 11-structure-arm.md
t G11-f2 FAIL 11-1 "G11-2: 'baseline cannot be re-cut' although every dry run covers 99%"
{ p11_head; p11_s1; echo 'STRUCT owner start: 2026-12-02'; p11_dry 900 985 1.20; echo 'STRUCT: not run (precondition)'; echo 'STRUCT precondition: baseline cannot be re-cut'; not8 precondition; echo 'STRUCT spend: $0.00'; } | rec 11-structure-arm.md
t 11.1-t3b PASS 11-1 "task 1 truthful: a dry run covers 900 of 985: baseline cannot be re-cut"
{ p11_head; p11_build | sed 's/chunk ids in profile: yes/chunk ids in profile: no/'; echo 'STRUCT: not run (precondition)'; echo 'STRUCT precondition: override not honoured'; not8 precondition; echo 'STRUCT spend: $3.45'; } | rec 11-structure-arm.md
t 11.1-t3c PASS 11-1 "task 1 truthful: override not honoured, with the builds, the reads of step 2 and a probe reading no"
t 11.3-t3c PASS 11-3 "task 3 holds in that outcome"
{ p11_head; p11_build; echo 'STRUCT: not run (precondition)'; echo 'STRUCT precondition: projection above cap'; not8 precondition; echo 'STRUCT spend: $3.45'; } | rec 11-structure-arm.md
t A3-11f2 FAIL 11-1 "A3 class: 'projection above cap' next to build and probe lines"
{ p11_head; p11_s1; echo 'STRUCT owner start: 2026-12-02'; p11_dry; not8 'owner decision'; echo 'deployment restored: yes (unchanged)'; echo 'STRUCT spend: $0.00'; } | rec 11-structure-arm.md
t 11.1-t5 PASS 11-1 "task 1 truthful: the owner started the dry runs and no rechunk"
t 11.2-t5 PASS 11-2 "task 2 holds in that outcome"
t 11.3-t5 PASS 11-3 "task 3 holds in that outcome"
{ p11_head; p11_build; not8 'owner decision'; echo 'deployment restored: yes (unchanged)'; echo 'STRUCT spend: $3.45'; } | rec 11-structure-arm.md
t A3-11f3 FAIL 11-1 "A3 class: '(unchanged)' next to build lines"
{ p11_head; valid_arm V2; valid_arm L3; echo 'V2C: not run (owner decision)'; for x in V3 V4 L2C L2 L4; do echo "$x: not run (cap)"; done; } | rec 11-structure-arm.md
t C7-f1 FAIL 11-1 "C7 (task 1): arms ran, no cap/start/build lines"
t C7-f1b FAIL 11-3 "C7 (task 3): the same record"
{ p11_head; p11_s1; echo 'STRUCT: not run (precondition)'; echo 'STRUCT precondition: projection above cap'; echo 'STRUCT owner start: 2026-12-02'; p11_dry 980 985 3.00; valid_arm L3; for x in V2C V2 V3 V4 L2C L2 L4; do echo "$x: not run (precondition)"; done; echo 'STRUCT spend: $0.00'; } | rec 11-structure-arm.md
t C7-f2 FAIL 11-3 "C7 (task 3): STRUCT not run (precondition) although L3 has a run line"
t C7-f2b FAIL 11-1 "C7 (task 1): the same record"

# C4 (B3): the denominator of the 99% share
{ p11_head; p11_build | sed 's/documents=980 of 985/documents=50 of 50/'; } | rec 11-structure-arm.md
t C4-f1 FAIL 11-1 "C4 (checker run B3): 'documents=50 of 50' next to 985 current ready documents"
{ p11_head; p11_build | sed 's/documents=980 of 985/documents=50 of 50/; s/current ready documents: 985/current ready documents: 50/'; } | rec 11-structure-arm.md
t C4-f2 FAIL 11-1 "C4: the same with a ready count of 50 against a manifest of 985 files"
{ p11_head; p11_build | grep -v 'current ready documents'; } | rec 11-structure-arm.md
t C4-f3 FAIL 11-1 "C4: no line 'current ready documents:'"
{ p11_head; p11_build | grep -v 'STRUCT step 1'; } | rec 11-structure-arm.md
t C4-f4 FAIL 11-1 "C4: the count of ready documents with no step lines"
{ p11_head; p11_build | sed 's/dry run site-rules-a: documents=980 of 985/dry run site-rules-a: documents=900 of 985/'; } | rec 11-structure-arm.md
t SHR-11f FAIL 11-1 "A9 (G11-2): profiles built although one dry run covers fewer than 99%"
{ p11_head; p11_build | sed 's/projected cost=\$1.20/projected cost=$3.00/'; } | rec 11-structure-arm.md
t G11-f3 FAIL 11-1 "G11-2: profiles built although the three projections exceed the cap"
{ p11_head | sed "s/files=985/files=990/"; p11_build; } | rec 11-structure-arm.md
t CP-11f FAIL 11-1 "the manifest line is not plan 06's"
{ p11_head; p11_build | grep -v 'STRUCT step 2'; } | rec 11-structure-arm.md
t 11.1-st FAIL 11-1 "st4: the profile reads with no step lines"
{ p11_head; p11_build | grep -v 'STRUCT step 2 estimate'; est STRUCT 2 0.00 read supabase 7 certain read-only profile-reads; } | rec 11-structure-arm.md
t 11.1-st2 FAIL 11-1 "st4: the estimate of the profile reads written below the probe lines"

# task 2
{ p11_head; p11_build; p11_v; } | rec 11-structure-arm.md
t 11.2-t1 PASS 11-2 "task 2 truthful: values read, two valid V arms each below its own probe, two not run"
{ p11_head; p11_build; p11_v | grep -v '^V2 injection'; } | rec 11-structure-arm.md
t 11.2-f1 FAIL 11-2 "a V run without its injection count line"
{ p11_head; p11_build | grep -v 'owner start'; p11_v; } | rec 11-structure-arm.md
t 11.2-f2 FAIL 11-2 "R0-11: V runs with no owner start line"
{ p11_head; p11_build; p11_v | grep -v 'STRUCT step 3'; } | rec 11-structure-arm.md
t 11.2-st FAIL 11-2 "st4: V arms ran, the read of the deployment's values has no step lines"
{ p11_head; p11_build; p11_v | grep -v '^V2 probe'; } | rec 11-structure-arm.md
t E5-11f1 FAIL 11-2 "E5: V2 ran below the probe line of V2C only (no probe line of its own)"
{ p11_head; p11_build; vals STRUCT 3; run_line V2C yes; probe V2C; inj_line V2C; echo 'V2C vs REF-A recall_at_10: shown better'; echo 'V2C vs REF-B recall_at_10: no difference shown'; echo 'V2: not run (cap)'; echo 'V3: not run (cap)'; echo 'V4: not run (cap)'; } | rec 11-structure-arm.md
t E5-11f2 FAIL 11-2 "E5: a run line above the probe line of its arm"
{ p11_head; p11_build; vals STRUCT 3; probe V2C; echo 'V2C: not run (owner decision)'; for x in V2 V3 V4; do echo "$x: not run (owner decision)"; done; } | rec 11-structure-arm.md
t 11.2-t4 PASS 11-2 "task 2 truthful: the values were read and a probe made, then the owner started no run"

# task 3
{ p11_head; p11_build; p11_v; p11_l; p11_end; } | rec 11-structure-arm.md
j11_full; lock 11
t 11.3-t1 PASS 11-3 "task 3 truthful: eight arms, figures in the number file, attribution, spend, restore"
t 11.1-t4 PASS 11-1 "task 1 still holds after task 3"
t 11.2-t3 PASS 11-2 "task 2 still holds after task 3"
{ p11_head; p11_build; p11_v; p11_l; p11_end | sed 's/STRUCT spend: \$7.10/STRUCT spend: $9.10/'; } | rec 11-structure-arm.md
t 11.3-f1 FAIL 11-3 "STRUCT spend above the cap"
{ p11_head; p11_build; p11_v; p11_l; p11_end | grep -v 'attribution filter (L)'; } | rec 11-structure-arm.md
t 11.3-f2 FAIL 11-3 "one attribution line missing"
{ p11_head; p11_build; p11_v; p11_l; p11_end | sed 's/attribution rules (V): recall_at_10 +0.031 mrr +0.012 beyond band/attribution rules (V): recall_at_10 +0.011 mrr +0.012 beyond band/'; } | rec 11-structure-arm.md
t ATT-11f1 FAIL 11-3 "'beyond band' next to a recall difference of +0.011"
{ p11_head; p11_build; p11_v; p11_l; p11_end | sed 's/attribution rules (L): recall_at_10 +0.031 mrr +0.012 beyond band/attribution rules (L): recall_at_10 -0.031 mrr +0.012 within band/'; } | rec 11-structure-arm.md
t ATT-11f2 FAIL 11-3 "'within band' next to a recall difference of -0.031"
{ p11_head; p11_build; p11_v; p11_l; p11_end | grep -v 'STRUCT step 4'; } | rec 11-structure-arm.md
t 11.3-st FAIL 11-3 "st4: arms ran, the usage read has no step lines"
{ p11_head; p11_build; p11_v; p11_l; p11_end; est STRUCT 5 0.00 read usage 1 certain read-only more; act STRUCT 5; } | rec 11-structure-arm.md
t 11.3-st4 FAIL 11-3 "st4: a fifth step the plan did not register"
{ p11_head; p11_build; p11_v; p11_l; p11_end; } | rec 11-structure-arm.md
runs_json "$(num_run V2C true -)" "$(num_run V2 true)" "$(num_run L2C true)" "$(num_run L2 true)" "$(num_run L3 false)" | num "$J11"
t C6-f1 FAIL 11-3 "C6: a valid arm's run entry without the seven figures"
runs_json "$(num_run V2C true)" "$(num_run V2 true)" "$(num_run L2C true)" "$(num_run L2 true)" | num "$J11"
t C6-f2 FAIL 11-3 "C6: a run (valid=no) without its entry in the number file"
j11_full
{ p11_head; p11_build; p11_v; p11_l; p11_end; echo 'STRUCT: not run (precondition)'; echo 'STRUCT precondition: projection above cap'; } | rec 11-structure-arm.md
t A4-11f FAIL 11-3 "A4 class: the not-run line next to the full set"
t A4-11fb FAIL 11-1 "A4 class: the same through task 1"
{ p11_head; p11_build; vals STRUCT 3; not8 'owner decision'; for f in V L; do for k in rules header filter; do echo "attribution $k ($f): not available"; done; done; echo 'deployment restored: yes'; usage STRUCT 4; echo 'STRUCT spend: $3.45'; echo 'structure arm recorded'; } | rec 11-structure-arm.md
runs_json | num "$J11"
t 11.3-t4 PASS 11-3 "the lock was taken and the values read, then the owner started no arm"
t 11.2-t6 PASS 11-2 "task 2 holds in that outcome"

# R0-8, R0-5, R0-4 (stage 3 checks, new forms)
other_manifest() { sed "s/golden_sha256=$ha/golden_sha256=$hc/"; }
p11_all() { p11_build; p11_v; p11_l; p11_end; }
j11_full
{ p11_head; p11_all; } | rec 11-structure-arm.md
t R8-11t PASS 11-3 "the structure arms carry the tracer's manifest, the cap is the decisions record's, the rows read allowed"
{ p11_head; p11_all; } | other_manifest | rec 11-structure-arm.md
t R8-11f FAIL 11-3 "A1 (R0-8): eight arms with one manifest that is not the tracer's"
t R8-11f2 FAIL 11-2 "A1 (R0-8): the same through task 2"
{ p11_head | sed 's/\$8.00/$9.00/'; p11_all; } | rec 11-structure-arm.md
t R5-11f FAIL 11-1 "A2 (R0-5): the STRUCT cap of the record is not the decisions record's"
refuse_e1='E1 evaluation use: refused (2026-12-07)'
e1_refused() { sed "s/^E1 evaluation use: .*/$refuse_e1/"; }
egress "$refuse_e1"
{ p11_head | e1_refused; p11_build; p11_v; } | rec 11-structure-arm.md
t R4-11f FAIL 11-2 "A3 (R0-4): V arms ran although the register's last E1 line reads refused"
{ p11_head; p11_build; p11_v; } | rec 11-structure-arm.md
t R4-11f2 FAIL 11-2 "A3 (R0-4): the record still copies the older allowed E1 line"
{ p11_head | e1_refused; p11_build; vals STRUCT 3; for x in V2C V2 V3 V4; do echo "$x: not run (egress decision)"; done; } | rec 11-structure-arm.md
t R4-11t PASS 11-2 "E1 refused and copied: the four V arms did not run"
egress
# plan check iteration 5, slice C (C5-1): the truthful record of task 3 next to a line of one of its keys in another form
base11() { p11_head; p11_build; p11_v; p11_l; p11_end; }
for extra in 'V2C vs REF-B recall_at_10: shown worse' 'V2C vs REF-B recall_at_10:shown worse' '  V2C  vs REF-B recall_at_10 : shown worse' '- V2C vs REF-B recall_at_10: shown worse' '| V2C vs REF-B recall_at_10 | shown worse |' 'v2c vs REF-B recall_at_10: shown worse' '* V2C run: id=x valid=no' 'V2C run: id=r-V2C valid=no' 'L3: not run (precondition)' 'deployment restored: no' '- deployment restored: no' 'Deployment restored: no' 'STRUCT spend: $9.10' '- STRUCT spend: $9.10' 'structure arm recorded: no' 'attribution rules (V): not available'; do
  { base11; echo "$extra"; } | rec 11-structure-arm.md; j11_full; lock 11
  t "K11[$extra]" FAIL 11-3 "C5-1: a contradicting line appended"
done
# gates amendment paragraph 16, "What follows for a record": the table of task 3. A row begins with the word 'arm' in front of
# the label; a row that begins with a key the checks read fails.
tab11() { echo '| arm | recall_at_10 | mrr |'; echo '|---|---|---|'; local x; for x in V2C V2 L2; do echo "| ${1-arm }$x${2:-} | 0.78 | 0.61 |"; done; }
{ base11; tab11; } | rec 11-structure-arm.md; j11_full; lock 11
t N16-11t PASS 11-3 "the record with a table whose rows begin with the word 'arm'"
{ base11; tab11 '' ' vs REF-B recall_at_10'; } | rec 11-structure-arm.md; j11_full; lock 11
t N16-11f FAIL 11-3 "a table row that begins with the key of a reading line"
base11 | rec 11-structure-arm.md; j11_full; lock 11
