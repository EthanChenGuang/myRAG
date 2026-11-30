# plan 08.1-15: the fine-tune arm. cmds: 15-1 (preconditions), 15-2 (data part), 15-3 (validate_configs.py; not run here), 15-4 (training part)
# gates amendment paragraph 20 (owner decisions D-41, D-42): a record with a headroom line names its basis, and while no
# reviewer exists (the default decisions record reads 'M2: pending') it carries the line PV; reg15 is the registration
# block of a fine-tune record; sub is the seeded subset of the training tenant (task 2)
HS0='headroom: shown (default pool recall at 50 = 0.91)'; HN0='headroom: not shown (default pool recall at 50 = 0.97)'
BP='headroom basis: provisional'; PV='results: provisional (no reviewer)'
HS="$(printf '%s\n%s' "$HS0" "$BP")"; HN="$(printf '%s\n%s' "$HN0" "$BP")"
reg15() { reg_block; echo "$PV"; }
sub() { echo "training subset: seed=${4:-20261130} groups=${1:-12} of 80 documents=700 chunks=1700 local estimate=\$${3:-5.40} projected pairs=${2:-5100} minimum pairs=${5:-1280}"; }
C1E='C1: use: yes with condition (2026-11-28)'; C1T='C1: use: yes with condition (2026-11-29) condition names training'
MB() { printf '%s\n' 'M1: use: yes (2026-12-01)' 'M3: use: yes (2026-12-01)' 'M4: use: yes (2026-12-01)'; }
E7R='E7 evaluation use: allowed (2026-12-01)'
HOST='fine-tune host: cloud GPU per run (2026-12-06)'
nr() { echo "fine-tune arm: not run ($1)"; }
mem() { echo "$1" | rec 08-in-memory.md; }
fh="$hc"
# owner decision D-38 (gates amendment paragraph 17): no step of the plan is automatic. os <LABEL> <k> [date] is a step's own owner
# start line; h1 [cap] is the read of the host's terms (step 1 of label FT-TRAIN) as the owner starts it in task 1.
os() { echo "$1 step $2 owner start: ${3:-2026-12-07}"; }
oco() { echo "FT-DATA command $1 owner start: ${2:-2026-12-07}"; }
h1() { echo "FT-TRAIN cap approved: \$${1:-15.00} (2026-12-01)"; echo 'FT-TRAIN owner start: 2026-12-06'; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; os FT-TRAIN 1 2026-12-06; act FT-TRAIN 1; }
without() { grep -v "^$1"; }
# the lines of task 1 on the runnable path: t1 [C1 line] [FT-TRAIN cap]
t1() { reg15; echo "$HS"; echo "${1:-$C1T}"; MB; echo "$HOST"; h1 "${2:-15.00}"; ev E7 E6 E3; }
# the lines of task 2: d_head (owner part, export), d_gen [projection] [estimate] [actual], d_rest [filter proj] [audit] ...
d_cap() { echo 'FT-DATA cap approved: $10.00 (2026-12-01)'; echo "fine-tune tool configuration: finetune.medical.json sha256 $fh"; sub; }
d_head() { d_cap; echo 'FT-DATA owner start: 2026-12-07'; oco organisation; oco 'ingest dry run'; oco 'ingest batch'; echo 'training guard: training tenant (documents=700)'; oco 'consent grant'; echo 'consent recorded: scope deployment (2026-12-07)'
  est FT-DATA 1 0.00 read supabase 1 certain read-only export; os FT-DATA 1; echo "train-role check: non-train documents in bundle train split = ${2:-0}"; act FT-DATA 1; echo "generation projection: \$${1:-2.40}"; }
d_gen() { est FT-DATA 2 "${1:-2.40}" 'model call' anthropic 5000 "${3:-certain}" 'no site change' generate; os FT-DATA 2; echo 'generated queries: 4800'; act FT-DATA 2 "${2:-2.31}"; }
d_proj() { echo "filter projection: \$${1:-1.20}"; echo "mining audit budget: \$${2:-0.05}"; }
d3() { est FT-DATA 3 "${1:-1.20}" 'model call' anthropic 4800 certain 'no site change' filter; os FT-DATA 3; echo "kept pairs: ${2:-3900} of ${3:-4800}"; act FT-DATA 3 1.10; }
d4() { est FT-DATA 4 0.00 read supabase 1 certain read-only export-vectors; os FT-DATA 4; act FT-DATA 4; }
d5() { est FT-DATA 5 0.04 'model call' openai 3900 "${1:-certain}" 'no site change' embed-queries; os FT-DATA 5; echo 'query vectors: 3900'; act FT-DATA 5 0.04; }
d6() { est FT-DATA 6 "${1:-0.05}" 'model call' anthropic 200 certain 'no site change' mine; os FT-DATA 6; echo 'mined pairs: 3900'; act FT-DATA 6 0.03; }
d_rest() { d3 "${1:-1.20}" "${3:-3900}" "${4:-4800}"; d4; d5 "${5:-certain}"; d6 "${2:-0.05}"; }
d_end() { est FT-DATA 7 0.00 read usage 1 certain read-only usage-read; os FT-DATA 7; act FT-DATA 7; echo "FT-DATA spend: \$${1:-3.60}"; }
t2() { d_head; d_gen; d_proj; d_rest; d_end; }
# the lines of task 3: h_start [estimate], h_zero z1 z2 z3, h_done base base_number tuned_number reading [created] [due]
h_start() { echo 'FT-TRAIN owner start: 2026-12-09'; est FT-TRAIN 2 "${1:-9.00}" training gpuhost 1 uncertain 'no site change' train-host; os FT-TRAIN 2 2026-12-09; }
h_zero() { echo "zero-shot base-1: recall_at_10 ${1:-0.61}"; echo "zero-shot base-2: recall_at_10 ${2:-0.58}"; echo "zero-shot base-3: recall_at_10 ${3:-0.55}"; echo "zero-shot production: recall_at_10 ${4:-0.59}"; }
h_done() { echo "training base: base-${1:-1}"; echo "fine-tune bundle numbers: base ${2:-0.61} tuned ${3:-0.68} (recall_at_10)"; echo "fine-tune bundle reading: ${4:-better beyond band}"
  act FT-TRAIN 2 "${7:-7.80}"; echo "FT-TRAIN spend: \$${7:-7.80}"; echo 'serving: not done in this plan (later wave; phase 9 request 19)'; echo "bundle created: ${5:-2026-12-07}; prune due: ${6:-2027-01-06}"; echo 'fine-tune arm recorded'; }
t3() { h_start; h_zero; h_done; }

# ---- A. a register whose last C1 line does not name training (the line of D-35 not written, or taken back)
egress; licence
mem "$HN"; { reg15; echo "$HN"; nr 'no headroom'; } | rec 15-finetune.md
t 15a1 PASS 15-1 'no headroom: the plan ends in task 1'
t 15a1b PASS 15-2 'no headroom: task 2 skipped'
t 15a1c PASS 15-4 'no headroom: task 3 skipped'
{ reg15; echo "$HN"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a7 FAIL 15-1 'no licensed training corpus written next to headroom: not shown'
{ reg15; echo "$HN"; nr 'owner decision'; } | rec 15-finetune.md
t 15a7b FAIL 15-1 'owner decision written next to headroom: not shown'
mem "$HS"; { reg15; echo "$HN"; nr 'no headroom'; } | rec 15-finetune.md
t 15a8 FAIL 15-1 'the headroom line differs from the in-memory record'
{ reg15; echo "$HS"; nr 'no headroom'; } | rec 15-finetune.md
t 15a6 FAIL 15-1 'no headroom written next to headroom: shown'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a2 PASS 15-1 'no licensed training corpus: the registered outcome of today'
t 15a2b PASS 15-2 'no licensed training corpus: task 2 skipped'
t 15a2c PASS 15-4 'no licensed training corpus: task 3 skipped'
LVs=("${LV[@]}"); LV=("${LV[@]:1}"); licence
{ reg15; echo "$HS"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a2n PASS 15-1 'no licensed training corpus: the log holds no C1 line at all'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a2m FAIL 15-1 'a C1 line in the record that the register does not hold'
LV=("${LVs[@]}"); licence; egress "$E7R"
t1 "$C1E" | rec 15-finetune.md
t 15a3 FAIL 15-1 'C1 does not name training, the record goes on to a host and the egress rows'
{ reg15; echo "$HS"; echo "$C1E"; nr 'owner decision'; } | rec 15-finetune.md
t 15a4 FAIL 15-1 'C1 does not name training, the reason reads owner decision'
{ reg15; echo "$HS"; echo "$C1E"; nr 'cap'; } | rec 15-finetune.md
t 15a4b FAIL 15-2 'C1 does not name training, the reason reads cap'
{ reg15; echo "$HS"; echo "$C1E"; echo "$HOST"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a5 FAIL 15-1 'no licensed training corpus, and a host line (the owner was asked)'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; nr 'owner decision'; } | rec 15-finetune.md
t 15a9 FAIL 15-1 'two not-run lines'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no data'; } | rec 15-finetune.md
t 15a10 FAIL 15-1 'a reason outside the closed list'
t1 | rec 15-finetune.md
t 15a11 FAIL 15-1 'the record carries a training line for C1 that the register does not hold'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; ev E6; } | rec 15-finetune.md
t 15a5b FAIL 15-1 'no licensed training corpus, and an egress line of the generator host'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; d_head; d_end 0.00; } | rec 15-finetune.md
t 15a12 FAIL 15-1 'no licensed training corpus, and an export on record'
t 15a12b FAIL 15-2 'no licensed training corpus, and an export on record'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; echo 'generated queries: 100'; } | rec 15-finetune.md
t 15a13 FAIL 15-2 'no licensed training corpus, and generated queries'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; echo 'zero-shot base-1: recall_at_10 0.50'; } | rec 15-finetune.md
t 15a14 FAIL 15-4 'no licensed training corpus, and a zero-shot line'
{ reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; echo 'FT-TRAIN spend: $2.00'; } | rec 15-finetune.md
t 15a14b FAIL 15-4 'no licensed training corpus, and training spend'
t1 "$C1E" | rec 15-finetune.md; { t1 "$C1E"; t2; t3; } | rec 15-finetune.md
t 15a15 FAIL 15-4 'C1 does not name training, the whole arm on record'
t 15a15b FAIL 15-2 'C1 does not name training, the data part on record'

# ---- B. the register after plan 01: the owner's line of D-35 names training
licence "$C1T"; egress "$E7R"
{ reg15; echo "$HS"; echo "$C1T"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15b1 FAIL 15-1 'no licensed training corpus although the register names training'
t1 | rec 15-finetune.md
t 15b2 PASS 15-1 'runnable: licence, host, terms read, three egress rows'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo 'fine-tune host: none (2026-12-06)'; nr 'owner decision'; } | rec 15-finetune.md
t 15b3 PASS 15-1 'the owner chose no host'
t 15b3b PASS 15-2 'the owner chose no host: task 2 skipped'
t 15b3c PASS 15-4 'the owner chose no host: task 3 skipped'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo 'fine-tune host: none (2026-12-06)'; } | rec 15-finetune.md
t 15b13 FAIL 15-1 'host none and no not-run line'
{ reg15; echo "$HS"; nr 'owner decision'; } | rec 15-finetune.md
t 15b3n FAIL 15-1 'a later stop without the copied C1 line that names training'
egress 'E7 evaluation use: refused (2026-12-06)'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; h1; echo 'E7 evaluation use: refused (2026-12-06)'; ev E6 E3; nr 'egress decision'; } | rec 15-finetune.md
t 15b4 PASS 15-1 'the host is refused: egress decision'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; h1; echo 'E7 evaluation use: refused (2026-12-06)'; ev E6 E3; } | rec 15-finetune.md
t 15b7 FAIL 15-1 'the host is refused and the arm goes on'
{ reg15; echo "$HS"; echo "$C1T"; MB; nr 'egress decision'; } | rec 15-finetune.md
t 15b5 FAIL 15-1 'egress decision without a host line'
egress "$E7R"
t1 | grep -v '^M3: ' | rec 15-finetune.md
t 15b6 FAIL 15-1 'a base row without its copied use line'
t1 | grep -v '^E6 ' | rec 15-finetune.md
t 15b8 FAIL 15-1 'the generator host row is not copied'
t1 | grep -v '^FT-TRAIN step 1 ' | rec 15-finetune.md
t 15b9 FAIL 15-1 'the read of the host terms has no step lines'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; echo 'FT-TRAIN owner start: 2026-12-06'; ev E7 E6 E3; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; os FT-TRAIN 1 2026-12-06; act FT-TRAIN 1; } | rec 15-finetune.md
t 15b10 FAIL 15-1 'the E7 line lies above the estimate of the terms read'
t1 | grep -v '^C1: ' | rec 15-finetune.md
t 15b11 FAIL 15-1 'runnable without the copied C1 line'
t1 | sed 's/(download; gpuhost/(read; gpuhost/' | rec 15-finetune.md
t 15b14 FAIL 15-1 'the terms read is not of kind download'
LV=("${LVs[@]:0:4}" 'M3: use: no (2026-12-01)' "${LVs[@]:5}"); licence "$C1T"
t1 | sed 's/^M3: use: yes/M3: use: no/' | rec 15-finetune.md
t 15b15 FAIL 15-1 'a base row reads no and the arm goes on'
{ reg15; echo "$HS"; echo "$C1T"; MB | sed 's/^M3: use: yes/M3: use: no/'; nr 'owner decision'; } | rec 15-finetune.md
t 15b16 PASS 15-1 'a base row reads no: owner decision'
LV=("${LVs[@]}"); licence "$C1T"

# ---- C. task 2: the data part
{ t1; t2; } | rec 15-finetune.md
t 15c0 FAIL 15-2 'the data part on record while no registered tool configuration exists'
# the amendment of G15-0 in the scratch repository: the registered tool configuration, SHA256SUMS, a dated paragraph
echo '{"fixture": "the fine-tune tool configuration with token prices"}' > "$repo/$PD/configs/finetune.medical.json"
( cd "$repo/$PD/configs" && sha256sum finetune.medical.json >> SHA256SUMS )
printf '\nFixture amendment: the fine-tune tool configuration (G15-0).\n' >> "$repo/$PD/08.1-GATES.md"
old_gc="$gc"
g "$repo" add -- "$PD/08.1-GATES.md" "$PD/configs"; g "$repo" commit -q -m "amendment: fine-tune tool configuration"
gc="$(g "$repo" rev-parse HEAD)"; gh="$(sha256sum "$repo/$PD/08.1-GATES.md" | cut -d' ' -f1)"
fh="$(sha256sum "$repo/$PD/configs/finetune.medical.json" | cut -d' ' -f1)"
tracer 0.004000 stable | rec 07-tracer.md
{ t1; t2; } | rec 15-finetune.md
t 15c1 PASS 15-2 'the data part complete: seven steps, three amounts inside the cap'
t 15c1a PASS 15-1 'the same record on the task 1 check'
{ t1; t2; } | sed "s/^gates commit: .*/gates commit: $old_gc/" | rec 15-finetune.md
t 15c28 FAIL 15-2 'the record still names the gates commit before the amendment'
{ t1; t2; } | sed "s/sha256 $fh/sha256 $hc/" | rec 15-finetune.md
t 15c24 FAIL 15-2 'the tool-configuration line carries another hash'
{ t1; echo 'FT-DATA cap approved: $10.00 (2026-12-01)'; nr cap; } | rec 15-finetune.md
t 15c2 PASS 15-2 'no price on record: cap, no step made'
t 15c2a PASS 15-1 'no price on record: the task 1 check'
t 15c2c PASS 15-4 'no price on record: task 3 skipped'
{ t1; d_cap; nr 'owner decision'; } | rec 15-finetune.md
t 15c3 PASS 15-2 'the owner did not start the first commands'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; oco organisation; oco 'ingest dry run'; echo 'training guard: training tenant (documents=700)'; echo 'consent recorded: scope deployment (2026-12-07)'; } | rec 15-finetune.md
t 15cmd FAIL 15-2 'training guard and ingest batch without command owner start line'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; oco organisation; oco 'ingest dry run'; echo 'training guard: training tenant (documents=700)'; echo "train-role check: non-train documents in bundle train split = 0"; act FT-DATA 1; echo 'consent recorded: scope deployment (2026-12-07)'; oco 'consent grant'; } | rec 15-finetune.md
t 15c3b FAIL 15-2 'owner decision, and a training guard without an owner start'
{ t1; d_head 12.00; nr cap; d_end 0.40; } | rec 15-finetune.md
t 15c4 PASS 15-2 'stop at the first projection: above the cap'
{ t1; d_head 2.40; nr cap; d_end 0.40; } | rec 15-finetune.md
t 15c5 FAIL 15-2 'cap written although the generation projection fits'
{ t1; d_head 12.00; nr 'owner decision'; d_end 0.40; } | rec 15-finetune.md
t 15c6 FAIL 15-2 'owner decision written although the projection is above the cap'
{ t1; d_head 4.00; nr 'owner decision'; d_end 0.40; } | rec 15-finetune.md
t 15c7 PASS 15-2 'the owner did not start a generation of 4.00'
{ t1; d_head 4.00; nr 'owner decision'; echo 'generated queries: 10'; d_end 0.40; } | rec 15-finetune.md
t 15c8 FAIL 15-2 'stopped at the first projection, and generated queries on record'
{ t1; d_head 4.00; nr 'owner decision'; } | rec 15-finetune.md
t 15c30 FAIL 15-2 'stopped at the first projection without the usage read and the spend line'
{ t1; d_head 6.00; d_gen 6.00 5.80; d_proj 4.50 0.10; nr cap; d_end 6.20; } | rec 15-finetune.md
t 15c9 PASS 15-2 'stop at the second projection: the three amounts are above the cap'
{ t1; d_head; d_gen; d_proj; nr cap; d_end 2.80; } | rec 15-finetune.md
t 15c10 FAIL 15-2 'cap written although the three amounts fit'
{ t1; d_head; d_gen; d_proj; nr 'owner decision'; d_end 2.80; } | rec 15-finetune.md
t 15c11 PASS 15-2 'the owner started none of the later steps'
{ t1; d_head 6.00; d_gen 6.00 5.80; d_proj 4.50 0.10; nr 'owner decision'; d_end 6.20; } | rec 15-finetune.md
t 15c11b FAIL 15-2 'owner decision written although the three amounts are above the cap'
{ t1; d_head; d_gen 2.00; d_proj; nr 'owner decision'; d_end 2.80; } | rec 15-finetune.md
t 15c12 FAIL 15-2 'the generation estimate is not the projection'
{ t1; d_head 12.00; d_gen 12.00 9.90; d_proj 0.05 0.01; nr 'owner decision'; d_end 9.95; } | rec 15-finetune.md
t 15c13 FAIL 15-2 'the generation ran although its projection is above the cap'
{ t1; d_head; d_gen 2.40 2.31 uncertain; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15c23 FAIL 15-2 'the generation estimate reads uncertain'
{ t1; d_head; d_gen; d_proj; d_rest 1.00; d_end; } | rec 15-finetune.md
t 15c14 FAIL 15-2 'the filter estimate is not the filter projection'
{ t1; d_head; d_gen; d_proj; d_rest 1.20 0.50; d_end; } | rec 15-finetune.md
t 15c14b FAIL 15-2 'the mining estimate is not the audit budget'
{ t1; d_head 6.00; d_gen 6.00 5.80; d_proj 4.50 0.10; d_rest 4.50 0.10; d_end 9.90; } | rec 15-finetune.md
t 15c15 FAIL 15-2 'the later steps ran although the three amounts are above the cap'
{ t1; d_head 2.40 3; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15c16 FAIL 15-2 'the train-role check reads 3'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: training tenant (documents=700)'; est FT-DATA 1 0.00 read supabase 1 certain read-only export; os FT-DATA 1; echo 'train-role check: non-train documents in bundle train split = 0'; act FT-DATA 1; echo 'consent recorded: scope deployment (2026-12-07)'; echo 'generation projection: $2.40'; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15c17 FAIL 15-2 'the consent line lies below the export'
{ t1; t2; } | grep -v '^FT-DATA owner start' | rec 15-finetune.md
t 15c18 FAIL 15-2 'no owner start of the data part'
{ t1; d_cap; echo 'training guard: training tenant (documents=700)'; echo 'FT-DATA owner start: 2026-12-07'; d_head | sed -n '5,$p'; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15c19 FAIL 15-2 'the owner start lies below the training guard'
{ t1; d_head; d_gen; d_proj; d_rest; d_end 10.50; } | rec 15-finetune.md
t 15c20 FAIL 15-2 'the data spend is above the cap'
{ t1; d_head; d_gen; d_proj; d_rest; d_end 1.00; } | rec 15-finetune.md
t 15c21 FAIL 15-2 'the data spend is below the sum of the actual lines'
{ t1; d_head; d_gen; d_proj; d_rest 1.20 0.05 3900 4800 uncertain; d_end; } | rec 15-finetune.md
t 15c22 PASS 15-2 'the query embeddings with an uncertain estimate, under the owner start'
{ t1; d_head; d_gen; d_proj; d_rest 1.20 0.05 5000 4800; d_end; } | rec 15-finetune.md
t 15c25 FAIL 15-2 'more kept pairs than generated queries'
{ t1; d_head; d_gen; d_proj; d_rest 1.20 0.05 3900 4000; d_end; } | rec 15-finetune.md
t 15c25b FAIL 15-2 'the kept-pairs line names another number of generated queries'
{ t1; t2; } | grep -v '^FT-DATA step 6 ' | rec 15-finetune.md
t 15c26 FAIL 15-2 'mined pairs without the lines of the mining step'
{ t1; t2; } | grep -v '^FT-DATA step 7 ' | rec 15-finetune.md
t 15c26b FAIL 15-2 'no usage read'
{ t1; t2; } | grep -v '^FT-DATA step 4 ' | rec 15-finetune.md
t 15c26c FAIL 15-2 'no vector export step'
{ t1; d_head; d_gen 2.40 3.20; d_proj; d_rest; d_end 4.50; } | rec 15-finetune.md
t 15c29 PASS 15-2 'D-38: an owner-started generation with an actual of 3.20: no report line is asked of a step the owner started'
{ t1; d_head; d_gen 2.40 3.20; echo 'FT-DATA step 2 over the limit: reported to the owner (2026-12-07)'; d_proj; d_rest; d_end 4.50; } | rec 15-finetune.md
t 15c29b PASS 15-2 'the same with a report line (registered for an actual of 3.00 or more; accepted)'
egress "$E7R" 'E6 evaluation use: refused (2026-12-06)'
{ t1; t2; } | sed 's/^E6 evaluation use: .*/E6 evaluation use: refused (2026-12-06)/' | rec 15-finetune.md
t 15c27 FAIL 15-2 'the generator host is refused and the data part ran'
egress "$E7R"
{ t1; t2; nr 'owner decision'; } | rec 15-finetune.md
t 15c31 PASS 15-2 'the data part complete, the host never started (task 3 stop)'
{ t1; t2; nr 'owner decision'; echo 'training base: base-1'; } | rec 15-finetune.md
t 15c31b FAIL 15-2 'a not-run line next to a training base'
{ t1; t2; nr 'egress decision'; } | rec 15-finetune.md
t 15c32 FAIL 15-2 'egress decision written after the data part ran'

# ---- D. task 3: the host
{ t1; t2; t3; } | rec 15-finetune.md
t 15d1 PASS 15-4 'the whole arm: zero-shot, base by rule, reading from the numbers'
t 15d1a PASS 15-1 'the whole arm on the task 1 check'
t 15d1b PASS 15-2 'the whole arm on the task 2 check'
{ t1; t2; nr 'owner decision'; } | rec 15-finetune.md
t 15d2 PASS 15-4 'the owner did not start the host'
{ t1; t2; nr cap; } | rec 15-finetune.md
t 15d3 PASS 15-4 'the host estimate is above the cap: no step made'
{ t1; t2; h_start; h_zero; nr 'owner decision'; act FT-TRAIN 2 1.10; echo 'FT-TRAIN spend: $1.10'; } | rec 15-finetune.md
t 15d4 PASS 15-4 'stopped after the zero-shot evaluation'
t 15d4b PASS 15-2 'stopped after the zero-shot evaluation: the task 2 check'
{ t1; t2; h_start; h_zero; nr 'owner decision'; echo 'training base: base-1'; act FT-TRAIN 2 1.10; echo 'FT-TRAIN spend: $1.10'; } | rec 15-finetune.md
t 15d5 FAIL 15-4 'stopped after the zero-shot evaluation, and a training base'
{ t1; t2; h_start; nr 'owner decision'; act FT-TRAIN 2 1.10; echo 'FT-TRAIN spend: $1.10'; } | rec 15-finetune.md
t 15d17 FAIL 15-4 'a started host without the zero-shot lines'
{ t1; t2; h_start; h_zero 0.58 0.61 0.55; h_done 1; } | rec 15-finetune.md
t 15d6 FAIL 15-4 'the training base is not the best zero-shot base'
{ t1; t2; h_start; h_zero 0.58 0.61 0.55; h_done 2 0.61 0.68; } | rec 15-finetune.md
t 15d6b PASS 15-4 'the second base is best and is the training base'
{ t1; t2; h_start; h_zero 0.61 0.61 0.55; h_done 1; } | rec 15-finetune.md
t 15d7 PASS 15-4 'a tie goes to the earlier base'
{ t1; t2; h_start; h_zero 0.61 0.61 0.55; h_done 2; } | rec 15-finetune.md
t 15d7b FAIL 15-4 'a tie taken by the later base'
{ t1; t2; h_start; h_zero; h_done 1 0.61 0.62 'better beyond band'; } | rec 15-finetune.md
t 15d8 FAIL 15-4 'better beyond band with a difference of 0.01'
{ t1; t2; h_start; h_zero; h_done 1 0.61 0.66 'within band'; } | rec 15-finetune.md
t 15d9 FAIL 15-4 'within band with a difference of 0.05'
{ t1; t2; h_start; h_zero; h_done 1 0.61 0.62 'within band'; } | rec 15-finetune.md
t 15d9b PASS 15-4 'within band with a difference of 0.01'
{ t1; t2; h_start; h_zero; h_done 1 0.61 0.50 'worse beyond band'; } | rec 15-finetune.md
t 15d9c PASS 15-4 'worse beyond band with a difference of -0.11'
{ t1; t2; h_start; h_zero; h_done 1 0.61 0.50 'within band'; } | rec 15-finetune.md
t 15d9d FAIL 15-4 'within band with a difference of -0.11'
{ t1; t2; h_start; h_zero; h_done 1 0.61 0.68 'better beyond band' 2026-12-07 2027-02-06; } | rec 15-finetune.md
t 15d10 FAIL 15-4 'the prune date is not 30 days after the creation'
{ t1; t2; h_start; h_zero; h_done 1 0.61 0.68 'better beyond band' 2026-12-07 2027-01-06 16.00; } | rec 15-finetune.md
t 15d11 FAIL 15-4 'the training spend is above the cap'
{ t1; t2; t3; } | grep -v '^FT-TRAIN owner start' | rec 15-finetune.md
t 15d12 FAIL 15-4 'no owner start line of the label at all'
{ t1; t2; t3; } | sed 's/(training; gpuhost; items=1; uncertain;/(model call; gpuhost; items=1; certain;/' | rec 15-finetune.md
t 15d13 FAIL 15-4 'the rental written as a certain model call'
{ t1; t2; h_start 20.00; h_zero; h_done; } | rec 15-finetune.md
t 15d14 FAIL 15-4 'the host estimate is above the cap and the host was started'
{ t1; t2; t3; } | grep -v '^zero-shot base-3' | rec 15-finetune.md
t 15d15 FAIL 15-4 'no zero-shot line of the third base'
{ t1; t2; h_start; h_done; h_zero; } | rec 15-finetune.md
t 15d15b FAIL 15-4 'the zero-shot lines lie below the training base and the bundle numbers'
{ t1; t2; h_zero; h_start; h_done; } | rec 15-finetune.md
t 15d12b FAIL 15-4 'the zero-shot lines lie above the estimate and the own owner start line of the rental'
{ t1; t2; t3; echo 'fine-tune bundle reading: within band'; } | rec 15-finetune.md
t 15d18 FAIL 15-4 'two bundle readings'
{ t1; t2; t3; nr cap; } | rec 15-finetune.md
t 15d19 FAIL 15-4 'the whole arm and a not-run line'
{ t1 "$C1T" 20.00; t2; t3; } | rec 15-finetune.md
t 15d20 FAIL 15-4 'the training cap line is not the decisions record line'
{ t1; t2; t3; } | grep -v '^FT-DATA spend' | rec 15-finetune.md
t 15d21 FAIL 15-4 'no data spend line'
{ t1; t2; t3; } | grep -v '^serving: ' | rec 15-finetune.md
t 15d22 FAIL 15-4 'no serving line'
licence "$C1T" 'C1: use: yes with condition (2026-12-20)'
{ t1; t2; t3; } | rec 15-finetune.md
t 15d16 FAIL 15-4 'the owner took the training condition back: the record copy is stale'
{ t1 'C1: use: yes with condition (2026-12-20)'; t2; t3; } | rec 15-finetune.md
t 15d16b FAIL 15-4 'the owner took the training condition back: the arm on record'
licence; egress
mem "$HS"; { reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; } | rec 15-finetune.md

# ---- E. outcomes registered with amendment paragraph 14: no headroom reading, the training guard, the mining audit
MNR='MEMORY: not run (owner decision)'
licence "$C1T"; egress "$E7R"
mem "$MNR"; { reg15; echo "$MNR"; nr 'headroom not measured'; } | rec 15-finetune.md
t 15e1 PASS 15-1 'plan 08 ended without a reading: headroom not measured, the plan ends in task 1'
t 15e1b PASS 15-2 'headroom not measured: task 2 skipped'
t 15e1c PASS 15-4 'headroom not measured: task 3 skipped'
{ reg15; echo "$MNR"; nr 'no headroom'; } | rec 15-finetune.md
t 15e2 FAIL 15-1 'no headroom line at all, and the reason no headroom'
{ reg15; echo "$HN"; nr 'no headroom'; } | rec 15-finetune.md
t 15e3 FAIL 15-1 'a headroom line the in-memory record does not hold'
{ reg15; nr 'headroom not measured'; } | rec 15-finetune.md
t 15e4 FAIL 15-1 'headroom not measured without the copied line of the in-memory record'
{ reg15; echo "$MNR"; nr 'headroom not measured'; echo "$HOST"; } | rec 15-finetune.md
t 15e5 FAIL 15-1 'headroom not measured, and a host line (the owner was asked)'
{ reg15; echo "$MNR"; nr 'headroom not measured'; echo 'generated queries: 10'; } | rec 15-finetune.md
t 15e5b FAIL 15-2 'headroom not measured, and generated queries'
mem "$HS"; { reg15; echo "$MNR"; nr 'headroom not measured'; } | rec 15-finetune.md
t 15e6 FAIL 15-1 'headroom not measured although the in-memory record holds a headroom line'
{ reg15; echo "$HS"; echo "$C1T"; nr 'headroom not measured'; } | rec 15-finetune.md
t 15e7 FAIL 15-1 'headroom not measured next to a copied headroom line'
# the training guard (G15-3): the train-role check reads a number other than 0
g_stop() { d_cap; echo 'FT-DATA owner start: 2026-12-07'; oco organisation; oco 'ingest dry run'; oco 'ingest batch'; echo 'training guard: training tenant (documents=700)'; oco 'consent grant'; echo 'consent recorded: scope deployment (2026-12-07)'
  est FT-DATA 1 0.00 read supabase 1 certain read-only export; os FT-DATA 1; echo "train-role check: non-train documents in bundle train split = ${1:-3}"; act FT-DATA 1; }
{ t1; g_stop; nr 'training guard'; d_end 0.00; } | rec 15-finetune.md
t 15e10 PASS 15-2 'three non-train documents in the bundle: the arm ends with training guard, nothing generated'
t 15e10a PASS 15-1 'training guard: the task 1 check'
t 15e10c PASS 15-4 'training guard: task 3 skipped'
{ t1; g_stop; d_end 0.00; } | rec 15-finetune.md
t 15e11 FAIL 15-2 'three non-train documents in the bundle and no not-run line'
{ t1; g_stop; nr 'owner decision'; d_end 0.00; } | rec 15-finetune.md
t 15e12 FAIL 15-2 'three non-train documents in the bundle, recorded as owner decision'
{ t1; g_stop 0; nr 'training guard'; d_end 0.00; } | rec 15-finetune.md
t 15e13 FAIL 15-2 'training guard although the check reads 0'
{ t1; g_stop; echo 'generation projection: $2.40'; nr 'training guard'; d_end 0.00; } | rec 15-finetune.md
t 15e14 FAIL 15-2 'training guard, and a generation projection'
{ t1; g_stop; nr 'training guard'; d_gen; d_end 2.40; } | rec 15-finetune.md
t 15e15 FAIL 15-2 'training guard, and the generation on record'
{ t1; g_stop; nr 'training guard'; } | rec 15-finetune.md
t 15e16 FAIL 15-2 'training guard without the usage read and the spend line'
{ t1 | grep -v '^fine-tune host'; g_stop; nr 'training guard'; d_end 0.00; } | rec 15-finetune.md
t 15e17 FAIL 15-1 'training guard without a host line'
{ t1; g_stop; nr 'training guard'; d_end 0.00; h_zero; } | rec 15-finetune.md
t 15e18 FAIL 15-4 'training guard, and zero-shot lines'
# the mining audit (G15-6): the false-negative audit ends above its limit (exit 6)
AUD='mining audit: above its limit (exit 6)'
d_audit() { d_rest | sed "s/^mined pairs: .*/$AUD/"; }
{ t1; d_head; d_gen; d_proj; d_audit; nr 'mining audit'; d_end; } | rec 15-finetune.md
t 15e20 PASS 15-2 'the audit ended above its limit: the arm ends with mining audit, no mined pairs'
t 15e20a PASS 15-1 'mining audit: the task 1 check'
t 15e20c PASS 15-4 'mining audit: task 3 skipped'
{ t1; d_head; d_gen; d_proj; d_audit; d_end; } | rec 15-finetune.md
t 15e21 FAIL 15-2 'the audit ended above its limit and no not-run line'
{ t1; d_head; d_gen; d_proj; d_rest; nr 'mining audit'; d_end; } | rec 15-finetune.md
t 15e22 FAIL 15-2 'mining audit without the line of the audit, with mined pairs'
{ t1; d_head; d_gen; d_proj; d_rest; echo "$AUD"; nr 'mining audit'; d_end; } | rec 15-finetune.md
t 15e23 FAIL 15-2 'mining audit next to mined pairs'
{ t1; d_head; d_gen; d_proj; d_audit; nr 'owner decision'; d_end; } | rec 15-finetune.md
t 15e24 FAIL 15-2 'the audit ended above its limit, recorded as owner decision'
{ t1; d_head; d_gen; d_proj; d_audit | grep -v '^FT-DATA step 6 actual'; nr 'mining audit'; d_end; } | rec 15-finetune.md
t 15e25 FAIL 15-2 'mining audit without the actual line of the paid audit'
{ t1; d_head; d_gen; d_proj; d_audit; nr 'mining audit'; d_end; t3; } | rec 15-finetune.md
t 15e26 FAIL 15-4 'mining audit, and the training on record'
{ t1; d_head; d_gen; d_proj; d_audit | sed 's/^mining audit: .*/mining audit: failed/'; nr 'mining audit'; d_end; } | rec 15-finetune.md
t 15e27 FAIL 15-2 'an audit line outside its form'
licence; egress
mem "$HS"; { reg15; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; } | rec 15-finetune.md

# ---- K. owner decision D-38 (gates amendment paragraph 17): no step of the plan is automatic; each step that was made has its
#         own line '<LABEL> step <k> owner start: <date>' below its estimate, above its actual and above the lines that report it
licence "$C1T"; egress "$E7R"; mem "$HS"
head1() { reg15; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; }
# task 1: the read of the host's terms (step 1 of label FT-TRAIN)
{ head1; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; act FT-TRAIN 1; ev E7 E6 E3; } | rec 15-finetune.md
t 15k1 FAIL 15-1 'D-38: the terms read made by the session (estimate and actual only: automatic before D-38)'
t1 | without 'FT-TRAIN step 1 owner start' | rec 15-finetune.md
t 15k2 FAIL 15-1 'D-38: the terms read without its own owner start line'
t1 | without 'FT-TRAIN owner start' | rec 15-finetune.md
t 15k3 FAIL 15-1 'D-38: the terms read with its own line and no owner start line of the label'
t1 | without 'FT-TRAIN cap approved' | rec 15-finetune.md
t 15k4 FAIL 15-1 'D-38: the owner start of the label without a cap line above it'
{ head1; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; echo 'FT-TRAIN owner start: 2026-12-06'; os FT-TRAIN 1 2026-12-06; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; act FT-TRAIN 1; ev E7 E6 E3; } | rec 15-finetune.md
t 15k5 FAIL 15-1 'D-38: the own line of the terms read above its estimate line'
{ head1; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; echo 'FT-TRAIN owner start: 2026-12-06'; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; act FT-TRAIN 1; os FT-TRAIN 1 2026-12-06; ev E7 E6 E3; } | rec 15-finetune.md
t 15k6 FAIL 15-1 'D-38: the own line of the terms read below its actual line'
t1 | sed 's/^FT-TRAIN step 1 owner start: .*/FT-TRAIN step 1 owner start: 2026-12-05/' | rec 15-finetune.md
t 15k7 FAIL 15-1 'D-38: the own line dated before the owner start line of the label'
t1 | sed 's/^FT-TRAIN step 1 owner start: /- FT-TRAIN step 1 owner start: /' | rec 15-finetune.md
t 15k8 FAIL 15-1 'D-38: the own line written as a list item'
{ head1; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; echo 'FT-TRAIN owner start: 2026-12-06'; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; ev E7; os FT-TRAIN 1 2026-12-06; act FT-TRAIN 1; ev E6 E3; } | rec 15-finetune.md
t 15k9 FAIL 15-1 'D-38: the egress line of the host above the own line of the read that it rests on'
{ t1; os FT-TRAIN 1 2026-12-06; } | rec 15-finetune.md
t 15k10 FAIL 15-1 'D-38: two own lines for the terms read'
{ t1; echo 'FT-TRAIN owner start: 2026-12-20'; } | rec 15-finetune.md
t 15k11 FAIL 15-1 'R0-11: an owner start line of the label for a day on which no step was started'
t1 | sed 's/^FT-TRAIN step 1 owner start: .*/FT-TRAIN step 1 owner start: yes/' | rec 15-finetune.md
t 15k12 FAIL 15-1 'D-38: the own line without a date'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo 'fine-tune host: none (2026-12-06)'; nr 'owner decision'; os FT-TRAIN 1 2026-12-06; } | rec 15-finetune.md
t 15k13 FAIL 15-1 'D-38 twin: the owner chose no host, and an own line of the terms read'
t 15k13b FAIL 15-4 'the same record on the task 3 check'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo 'fine-tune host: none (2026-12-06)'; nr 'owner decision'; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; echo 'FT-TRAIN owner start: 2026-12-06'; } | rec 15-finetune.md
t 15k14 FAIL 15-1 'the owner chose no host, and the cap and owner start lines of the training label'
{ reg15; echo "$HS"; echo "$C1T"; MB; nr 'owner decision'; } | rec 15-finetune.md
t 15k15 PASS 15-1 'decision N3 reads no fine-tune arm: owner decision, no host line and no line of the training label'
t 15k15b PASS 15-2 'the same record: task 2 skipped'
t 15k15c PASS 15-4 'the same record: task 3 skipped'
{ t1; nr 'owner decision'; } | without 'FT-TRAIN step 1 owner start' | rec 15-finetune.md
t 15k16 FAIL 15-1 'D-38: a later stop, the terms read without its own line'

# task 2: the seven steps of label FT-DATA
for k in 1 2 3 4 5 6 7; do
  { t1; t2; } | without "FT-DATA step $k owner start" | rec 15-finetune.md
  t "15k2$k" FAIL 15-2 "D-38: step $k of the data label with an actual line and no line of its own"
done
{ t1; t2 | without 'FT-DATA step 3 owner start'; t3; } | rec 15-finetune.md
t 15k28 FAIL 15-4 "D-38: the whole arm, the filter without its own line (the task 3 check, through 'spend')"
{ t1 | without 'FT-TRAIN step 1 owner start'; t2; t3; } | rec 15-finetune.md
t 15k29 FAIL 15-4 "D-38: the whole arm, the terms read without its own line (the task 3 check, through 'spend')"
t 15k29a FAIL 15-1 'the same record on the task 1 check'
# the owner stops among the first commands, or does not start the export
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; nr 'owner decision'; d_end 0.00; } | rec 15-finetune.md
t 15k30 PASS 15-2 'the owner stopped after the training organisation: owner decision, the usage read and the spend line'
t 15k30a PASS 15-1 'the same record on the task 1 check'
t 15k30c PASS 15-4 'the same record: task 3 skipped'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; oco organisation; oco 'ingest dry run'; oco 'ingest batch'; echo 'training guard: training tenant (documents=700)'; nr 'owner decision'; d_end 0.30; } | rec 15-finetune.md
t 15k31 PASS 15-2 'the owner stopped before the consent grant: the guard line stands, no consent line'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; oco organisation; oco 'ingest dry run'; oco 'ingest batch'; echo 'training guard: training tenant (documents=700)'; oco 'consent grant'; echo 'consent recorded: scope deployment (2026-12-07)'; nr 'owner decision'; d_end 0.30; } | rec 15-finetune.md
t 15k32 PASS 15-2 'the owner did not start the export: guard and consent on record, no line of step 1'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: training tenant (documents=700)'; echo 'consent recorded: scope deployment (2026-12-07)'; nr 'owner decision'; os FT-DATA 1; d_end 0.30; } | rec 15-finetune.md
t 15k33 FAIL 15-2 'D-38 twin: the export not started, and an own line of step 1'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: training tenant (documents=700)'; echo 'consent recorded: scope deployment (2026-12-07)'; nr 'owner decision'; est FT-DATA 1 0.00 read supabase 1 certain read-only export; d_end 0.30; } | rec 15-finetune.md
t 15k34 FAIL 15-2 'the export not started, and its estimate line (a step not started leaves no line)'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: training tenant (documents=700)'; nr 'owner decision'; } | rec 15-finetune.md
t 15k35 FAIL 15-2 'the owner stopped among the first commands, no usage read and no spend line'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: tenant of 700 documents'; nr 'owner decision'; d_end 0.30; } | rec 15-finetune.md
t 15k36 FAIL 15-2 'the owner stopped among the first commands, the guard line outside its form'
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: training tenant (documents=700)'; echo 'consent recorded: scope deployment (2026-12-07)'; nr cap; d_end 0.30; } | rec 15-finetune.md
t 15k37 FAIL 15-2 'the export not started, written as cap'
# the owner does not start a later step: one step at a time
{ t1; d_head; d_gen; d_proj; d3; nr 'owner decision'; d_end 3.45; } | rec 15-finetune.md
t 15k40 PASS 15-2 'the owner did not start the vector export: filter complete, no line of steps 4 to 6'
t 15k40a PASS 15-1 'the same record on the task 1 check'
t 15k40c PASS 15-4 'the same record: task 3 skipped'
{ t1; d_head; d_gen; d_proj; d3; d4; nr 'owner decision'; d_end 3.45; } | rec 15-finetune.md
t 15k41 PASS 15-2 'the owner did not start the query embeddings: vector export complete, no line of steps 5 and 6'
{ t1; d_head; d_gen; d_proj; d3; d4; d5; nr 'owner decision'; d_end 3.50; } | rec 15-finetune.md
t 15k42 PASS 15-2 'the owner did not start the mining: query vectors on record, no line of step 6'
{ t1; d_head; d_gen; d_proj; d3; nr 'owner decision'; os FT-DATA 4; d_end 3.45; } | rec 15-finetune.md
t 15k43 FAIL 15-2 'D-38 twin: the vector export not started, and an own line of step 4'
{ t1; d_head; d_gen; d_proj; d3; d4; nr 'owner decision'; echo 'query vectors: 3900'; d_end 3.45; } | rec 15-finetune.md
t 15k44 FAIL 15-2 'the query embeddings not started, and query vectors on record'
{ t1; d_head; d_gen; d_proj; d3; d4; d5; nr cap; d_end 3.50; } | rec 15-finetune.md
t 15k45 FAIL 15-2 'the mining not started, written as cap although the three amounts fit'
{ t1; d_head; d_gen; d_proj; d3; d4; d5; nr 'owner decision'; os FT-DATA 6; d_end 3.50; } | rec 15-finetune.md
t 15k46 FAIL 15-2 'D-38 twin: the mining not started, and an own line of step 6'
{ t1; d_head; d_gen; d_proj; d3; d4; d5; nr 'owner decision'; echo 'mined pairs: 3900'; d_end 3.50; } | rec 15-finetune.md
t 15k47 FAIL 15-2 'the mining not started, and mined pairs on record'
{ t1; d_head 4.00; nr 'owner decision'; os FT-DATA 2; d_end 0.40; } | rec 15-finetune.md
t 15k48 FAIL 15-2 'D-38 twin: stopped at the first projection, and an own line of the generation'
{ t1; d_head; d_gen; d_proj; nr 'owner decision'; os FT-DATA 3; d_end 2.80; } | rec 15-finetune.md
t 15k49 FAIL 15-2 'D-38 twin: stopped at the second projection, and an own line of the filter'
# the place and the date of a step's own line
{ t1; d_head; est FT-DATA 2 2.40 'model call' anthropic 5000 certain 'no site change' generate; echo 'generated queries: 4800'; os FT-DATA 2; act FT-DATA 2 2.31; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15k50 FAIL 15-2 'D-38: the generated queries stand above the own line of the generation'
{ t1; d_head; d_gen; d_proj; d_rest; d_end; } | sed 's/^FT-DATA step 5 owner start: .*/FT-DATA step 5 owner start: 2026-12-06/' | rec 15-finetune.md
t 15k51 FAIL 15-2 'D-38: the own line of step 5 dated before the owner start line of the label'
two_days() { t1; d_head; d_gen; d_proj; "$@"; d3 | sed 's/owner start: 2026-12-07/owner start: 2026-12-08/'; d4 | sed 's/owner start: 2026-12-07/owner start: 2026-12-08/'; d5 | sed 's/owner start: 2026-12-07/owner start: 2026-12-08/'; d6 | sed 's/owner start: 2026-12-07/owner start: 2026-12-08/'; d_end | sed 's/owner start: 2026-12-07/owner start: 2026-12-08/'; }
two_days echo 'FT-DATA owner start: 2026-12-08' | rec 15-finetune.md
t 15k52 PASS 15-2 'the steps of two days: a second owner start line of the label, the own lines of steps 3 to 7 dated that day'
two_days true | rec 15-finetune.md
t 15k53 FAIL 15-2 'R0-11: steps started on a second day and no owner start line of the label for that day'
{ t1; g_stop; nr 'training guard'; d_end 0.00; } | without 'FT-DATA step 1 owner start' | rec 15-finetune.md
t 15k54 FAIL 15-2 'D-38: stopped by the training guard, the export without its own line'
{ t1; d_head; d_gen; d_proj; d_audit; nr 'mining audit'; d_end; } | without 'FT-DATA step 6 owner start' | rec 15-finetune.md
t 15k55 FAIL 15-2 'D-38: stopped by the mining audit, the mining without its own line'
{ t1; d_head; d_gen; d_proj; d_rest; d_end; } | sed 's/^FT-DATA step 4 owner start: /* FT-DATA step 4 owner start: /' | rec 15-finetune.md
t 15k56 FAIL 15-2 'D-38: the own line of step 4 written as a list item'

# task 3: the rental (step 2 of label FT-TRAIN)
{ t1; t2; t3; } | without 'FT-TRAIN step 2 owner start' | rec 15-finetune.md
t 15k60 FAIL 15-4 'D-38: the rental with an actual line and no line of its own'
{ t1; t2; echo 'FT-TRAIN owner start: 2026-12-09'; est FT-TRAIN 2 9.00 training gpuhost 1 uncertain 'no site change' train-host; h_zero; os FT-TRAIN 2 2026-12-09; h_done; } | rec 15-finetune.md
t 15k61 FAIL 15-4 'D-38: the zero-shot lines stand above the own line of the rental'
{ t1; t2; nr 'owner decision'; os FT-TRAIN 2 2026-12-09; } | rec 15-finetune.md
t 15k62 FAIL 15-4 'D-38 twin: the rental not started, and an own line of step 2'
{ t1; t2; est FT-TRAIN 2 9.00 training gpuhost 1 uncertain 'no site change' train-host; os FT-TRAIN 2 2026-12-06; h_zero; h_done; } | rec 15-finetune.md
t 15k63 PASS 15-4 'the rental started on the day of the terms read: one owner start line of the label, two own lines'
t 15k63a PASS 15-1 'the same record on the task 1 check'
{ t1; t2; est FT-TRAIN 2 9.00 training gpuhost 1 uncertain 'no site change' train-host; os FT-TRAIN 2 2026-12-09; h_zero; h_done; } | rec 15-finetune.md
t 15k64 FAIL 15-4 'R0-11: the rental started on another day and no owner start line of the label for that day'
t 15k64a FAIL 15-1 'the same record on the task 1 check'
{ t1; t2; t3; echo 'FT-TRAIN owner start: 2026-12-20'; } | rec 15-finetune.md
t 15k65 FAIL 15-4 'R0-11: a third owner start line of the label for a day on which no step was started'
{ t1; t2; t3; } | sed 's/^FT-TRAIN step 2 owner start: .*/FT-TRAIN step 2 owner start: 2026-12-05/' | rec 15-finetune.md
t 15k66 FAIL 15-4 'D-38: the own line of the rental dated before the first owner start line of the label'
{ t1; t2; nr 'owner decision'; echo 'FT-TRAIN owner start: 2026-12-09'; } | rec 15-finetune.md
t 15k67 FAIL 15-4 'the rental not started, and an owner start line of the label for that day'
{ t1; t2; h_start; h_zero; nr 'owner decision'; act FT-TRAIN 2 1.10; echo 'FT-TRAIN spend: $1.10'; } | without 'FT-TRAIN step 2 owner start' | rec 15-finetune.md
t 15k68 FAIL 15-4 'D-38: stopped after the zero-shot evaluation, the rental without its own line'

{ t1 | without 'FT-TRAIN step 1 owner start'; t2; est FT-TRAIN 2 9.00 training gpuhost 1 uncertain 'no site change' train-host; os FT-TRAIN 2 2026-12-06; h_zero; h_done; } | rec 15-finetune.md
t 15k69 FAIL 15-4 "D-38: the rental on the day of the terms read, the terms read without its own line (through 'spend')"

# ---- X. plan check iteration 5, slice D (D5-1; plan-tests/chk5/sc-15x.sh): the truthful complete record next to a line of one of
#         its keys in another form, or to a second line of a key, on the checks of tasks 3 and 2
for extra in 'fine-tune arm:  not run (cap)' 'fine-tune arm: not run (Cap)' 'Fine-tune arm: not run (cap)' '- fine-tune arm: not run (cap)' ' fine-tune arm: not run (cap)' 'fine-tune arm: not run (cap) ' '| fine-tune arm: not run (cap) |' 'fine-tune host: none (2026-12-06)' 'fine-tune host:  none (2026-12-06)' 'train-role check: non-train documents in bundle train split = 4' 'train-role check:  non-train documents in bundle train split = 4' 'FT-DATA spend: $0.01' 'mining audit: above its limit (exit 6)' 'mining audit:  above its limit (exit 6)' '- FT-DATA step 2 owner start: 2026-12-07'; do
  { t1; t2; t3; echo "$extra"; } | rec 15-finetune.md
  t "X4[$extra]" FAIL 15-4 "D5-1: a contradicting line appended (task 3 check)"
  t "X2[$extra]" FAIL 15-2 "D5-1: a contradicting line appended (task 2 check)"
done
# the keys of task 3 are read by the command of task 3 only (finding D5-2, accepted; C5-2: every command is re-run on the finished record)
for extra in 'fine-tune bundle reading: worse beyond band' 'fine-tune bundle reading:  worse beyond band' 'fine-tune bundle numbers: base 0.70 tuned 0.50 (recall_at_10)' 'training base: base-3' 'zero-shot base-1: recall_at_10 0.10'; do
  { t1; t2; t3; echo "$extra"; } | rec 15-finetune.md
  t "X4[$extra]" FAIL 15-4 "D5-1: a contradicting line of a key of task 3 appended (task 3 check)"
done
# the lines of the training label's steps are read by the commands of tasks 1 and 3
for extra in '| FT-TRAIN step 2 owner start | 2026-12-09 |' 'ft-train step 1 owner start: 2026-12-06' 'FT-TRAIN step 1 owner start = 2026-12-07'; do
  { t1; t2; t3; echo "$extra"; } | rec 15-finetune.md
  t "X4[$extra]" FAIL 15-4 "D-38: a second line of a step's own owner start in another form (task 3 check)"
  t "X1[$extra]" FAIL 15-1 "D-38: a second line of a step's own owner start in another form (task 1 check)"
done
{ t1; t2; t3; } | rec 15-finetune.md
t 15x0 PASS 15-4 'the base of the loops above: the truthful complete record'
t 15x0a PASS 15-1 'the same record on the task 1 check'
t 15x0b PASS 15-2 'the same record on the task 2 check'

# ---- Y. plan check, iteration 4 (A4-1): precondition (3) of G15-1, the host decision
licence "$C1T"; egress "$E7R"; mem "$HS"
{ reg15; echo "$HS"; echo "$HOST"; nr 'owner decision'; echo "$C1T"; } | rec 15-finetune.md
t 15y1 FAIL 15-1 'A4-1: the host chosen and owner decision, nothing of the egress precondition (the false record of the plan check)'
t 15y1b FAIL 15-2 'A4-1: the same record on the task 2 check'
t 15y1c FAIL 15-4 'A4-1: the same record on the task 3 check'
{ t1; nr 'owner decision'; } | rec 15-finetune.md
t 15y2 PASS 15-1 'the owner did not start the data part: host, terms read, three allowed egress copies, owner decision'
t 15y2b PASS 15-2 'the same record on the task 2 check'
t 15y2c PASS 15-4 'the same record on the task 3 check'
{ t1; d_cap; nr 'owner decision'; } | rec 15-finetune.md
t 15y2d PASS 15-2 'the same after the amendment: cap line and tool configuration, no owner start of the data part'
{ t1 | grep -v '^M3: '; nr 'owner decision'; } | rec 15-finetune.md
t 15y3 FAIL 15-1 'a stop after the host decision without the copy of a base row'
t 15y3b FAIL 15-2 'the same record on the task 2 check'
{ t1 | grep -v '^FT-TRAIN step 1 '; nr 'owner decision'; } | rec 15-finetune.md
t 15y4 FAIL 15-1 'a stop after the host decision without the read of the host terms'
{ t1 | grep -v '^E3 '; nr 'owner decision'; } | rec 15-finetune.md
t 15y5 FAIL 15-1 'a stop after the host decision without the copy of the embedding row'
t 15y5b FAIL 15-2 'the same record on the task 2 check'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo 'fine-tune host: none (2026-12-06)'; ev E7 E6 E3; nr 'owner decision'; } | rec 15-finetune.md
t 15y6 FAIL 15-1 'host none, and egress lines after it'
{ t1; nr 'egress decision'; } | rec 15-finetune.md
t 15y7 FAIL 15-1 'egress decision although all three rows read allowed'
t 15y7b FAIL 15-2 'the same record on the task 2 check'
{ t1; d_cap | head -n 1; nr 'cap'; } | rec 15-finetune.md
t 15y8 PASS 15-1 'no price on record: the cap stop of task 2, seen by the task 1 check'
t 15y8b PASS 15-2 'no price on record: cap, nothing of the data part'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; nr 'cap'; } | rec 15-finetune.md
t 15y9 FAIL 15-2 'a cap stop with the host line and no egress copy'
{ reg15; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; echo 'fine-tune host: none (2026-12-07)'; nr 'owner decision'; } | rec 15-finetune.md
t 15y10 FAIL 15-1 'two host lines'

# ---- P. gates amendment paragraph 20 (owner decisions D-41 and D-42): the basis line, the provisional line, an overturned
# reading, the seeded subset of the training tenant and the minimum of pairs
licence "$C1T"; egress "$E7R"
OV='headroom confirmation: overturned (re-measured)'
FHN='formal headroom: not shown (default pool recall at 50 = 0.975)'; FHS='formal headroom: shown (default pool recall at 50 = 0.93)'
mem "$HS0"
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; h1; ev E7 E6 E3; } | rec 15-finetune.md
t 15p1 FAIL 15-1 'no reviewer yet, and the record does not say that its results are provisional'
{ reg15; echo "$HS0"; echo "$C1T"; MB; echo "$HOST"; h1; ev E7 E6 E3; } | rec 15-finetune.md
t 15p2 FAIL 15-1 'a headroom line without its basis line'
{ reg15; echo "$HS0"; echo 'headroom basis: confirmed'; echo "$C1T"; MB; echo "$HOST"; h1; ev E7 E6 E3; } | rec 15-finetune.md
t 15p3 FAIL 15-1 'the basis reads confirmed although the in-memory record holds no confirmation line'
{ echo "$HS0"; echo 'headroom confirmation: confirmed (same export)'; } | rec 08-in-memory.md
t 15p4 PASS 15-1 'the basis reads confirmed next to a confirmed line of the in-memory record'
t1 | rec 15-finetune.md
t 15p5 PASS 15-1 'a record that started on the provisional line stays valid after the line was confirmed'
{ echo "$HS0"; echo 'headroom confirmation: not made (owner decision)'; } | rec 08-in-memory.md
t 15p6 PASS 15-1 'the formal reading was not made: the arm stays on the provisional line'
# the formal reading overturned a provisional 'shown'
{ echo "$HS0"; echo "$FHN"; echo "$OV"; } | rec 08-in-memory.md
{ reg15; echo "$HS"; echo "$C1T"; MB; echo "$OV"; nr 'headroom overturned'; } | rec 15-finetune.md
t 15p7 PASS 15-1 'overturned before the host question: the copied line and the outcome'
t 15p7b PASS 15-2 'the same record: task 2 skipped'
t 15p7c PASS 15-4 'the same record: task 3 skipped'
{ t1; echo "$OV"; nr 'headroom overturned'; } | rec 15-finetune.md
t 15p8 PASS 15-1 'overturned after the host decision and the egress rows'
t 15p8b PASS 15-2 'the same record: nothing of the data part'
{ t1; d_head; d_gen; d_proj; echo "$OV"; nr 'headroom overturned'; d_end 2.31; } | rec 15-finetune.md
t 15p9 PASS 15-2 'overturned after the generation: no further step, the usage read and the spend line close the label'
t 15p9a PASS 15-1 'the same record on the task 1 check'
t 15p9c PASS 15-4 'the same record: task 3 skipped'
{ t1; d_head; d_gen; d_proj; nr 'headroom overturned'; d_end 2.31; } | rec 15-finetune.md
t 15p10 FAIL 15-2 'headroom overturned without the copied line of the in-memory record'
{ t1; d_head; d_gen; d_proj; echo "$OV"; d_rest; d_end; } | rec 15-finetune.md
t 15p11 FAIL 15-2 'the copied line of an overturned reading, and the arm goes on'
{ t1; d_head; d_gen; d_proj; echo "$OV"; nr 'owner decision'; d_end 2.31; } | rec 15-finetune.md
t 15p12 FAIL 15-2 'the copied line of an overturned reading, recorded as an owner decision'
{ t1; t2; t3; echo "$OV"; nr 'headroom overturned'; } | rec 15-finetune.md
t 15p13 FAIL 15-4 'an arm that had its bundle reading is not turned into not run afterwards'
{ t1; t2; t3; } | rec 15-finetune.md
t 15p14 PASS 15-4 'the finished arm stays as it was recorded after the reading was overturned'
t 15p14a PASS 15-1 'the finished arm on the task 1 check'
t 15p14b PASS 15-2 'the finished arm on the task 2 check'
{ echo "$HS0"; echo 'headroom confirmation: confirmed (same export)'; } | rec 08-in-memory.md
{ reg15; echo "$HS"; echo "$C1T"; MB; echo "$OV"; nr 'headroom overturned'; } | rec 15-finetune.md
t 15p15 FAIL 15-1 'the record copies an overturned line the in-memory record does not hold'
# a provisional 'not shown' overturned: the new run of the plan starts on the formal reading
{ echo "$HN0"; echo "$FHS"; echo "$OV"; } | rec 08-in-memory.md
{ reg15; echo 'headroom: shown (default pool recall at 50 = 0.93)'; echo 'headroom basis: formal reading'; echo "$C1T"; MB; echo "$HOST"; h1; ev E7 E6 E3; } | rec 15-finetune.md
t 15p16 PASS 15-1 'a new run on the formal reading: the word and the number of the formal line'
{ reg15; echo 'headroom: shown (default pool recall at 50 = 0.91)'; echo 'headroom basis: formal reading'; echo "$C1T"; MB; echo "$HOST"; h1; ev E7 E6 E3; } | rec 15-finetune.md
t 15p17 FAIL 15-1 'basis formal reading with another number than the formal line carries'
{ reg15; echo "$HN"; nr 'no headroom'; } | rec 15-finetune.md
t 15p18 PASS 15-1 'the earlier record of that plan, ended on the provisional not shown, still passes'
{ echo "$HN0"; echo 'headroom confirmation: not made (cap)'; } | rec 08-in-memory.md
{ reg15; echo 'headroom: shown (default pool recall at 50 = 0.93)'; echo 'headroom basis: formal reading'; echo "$C1T"; MB; echo "$HOST"; h1; ev E7 E6 E3; } | rec 15-finetune.md
t 15p19 FAIL 15-1 'basis formal reading although no reading was overturned'
mem 'MEMORY: not run (owner decision)'
{ reg15; echo 'MEMORY: not run (owner decision)'; echo "$BP"; nr 'headroom not measured'; } | rec 15-finetune.md
t 15p20 FAIL 15-1 'a basis line in a record without a headroom line'
# the seeded subset (task 2)
mem "$HS0"
d_small() { echo 'FT-DATA cap approved: $10.00 (2026-12-01)'; echo "fine-tune tool configuration: finetune.medical.json sha256 $fh"; sub "$@"; }
{ t1; d_small 4 900; nr 'subset too small'; } | rec 15-finetune.md
t 15p21 PASS 15-2 'projected pairs below the minimum: the arm ends before anything is ingested'
t 15p21a PASS 15-1 'the same record on the task 1 check'
t 15p21c PASS 15-4 'the same record: task 3 skipped'
{ t1; d_small 4 900; echo 'FT-DATA owner start: 2026-12-07'; oco organisation; nr 'owner decision'; d_end 0.00; } | rec 15-finetune.md
t 15p22 FAIL 15-2 'projected pairs below the minimum, and the organisation was created all the same'
{ t1; d_head; d_gen; d_proj; d3 1.20 1100 4800; nr 'subset too small'; d_end 3.41; } | rec 15-finetune.md
t 15p23 PASS 15-2 'kept pairs below the minimum after the filter: the arm ends before the vectors, the mining and the training'
t 15p23c PASS 15-4 'the same record: task 3 skipped'
{ t1; d_head; d_gen; d_proj; d_rest 1.20 0.05 1100 4800; d_end; } | rec 15-finetune.md
t 15p24 FAIL 15-2 'kept pairs below the minimum, and the arm goes on to the mining'
{ t1; d_head; d_gen; d_proj; d3; nr 'subset too small'; d_end 3.41; } | rec 15-finetune.md
t 15p25 FAIL 15-2 'subset too small although 3900 pairs were kept'
{ t1; d_head | grep -v '^training subset'; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15p26 FAIL 15-2 'a training tenant without the subset line: the whole TRAIN part was ingested'
{ t1; d_head | sed 's/local estimate=\$5.40/local estimate=$7.50/'; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15p27 FAIL 15-2 'a local estimate above 60 percent of the approved cap'
{ t1; d_head | sed 's/seed=20261130/seed=7/'; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15p28 FAIL 15-2 'another seed than the registered one'
{ t1; d_head | sed 's/minimum pairs=1280/minimum pairs=100/'; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15p29 FAIL 15-2 'a lower minimum written into the subset line'
{ t1; d_head | grep -v '^training subset'; echo "$(sub)"; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
t 15p30 FAIL 15-2 'the subset line written after the tenant was ingested'
{ t1; echo 'FT-DATA cap approved: $10.00 (2026-12-01)'; echo "fine-tune tool configuration: finetune.medical.json sha256 $fh"; echo 'FT-DATA owner start: 2026-12-07'; echo "training guard: guard file (items=300 sha256 $ha)"; oco 'consent grant'; echo 'consent recorded: scope deployment (2026-12-07)'
  est FT-DATA 1 0.00 read supabase 1 certain read-only export; os FT-DATA 1; echo 'train-role check: non-train documents in bundle train split = 0'; act FT-DATA 1; echo 'generation projection: $123.00'; nr cap; d_end 0.00; } | rec 15-finetune.md
t 15p31 PASS 15-2 'the guard-file route has no subset line: the first projection covers every TRAIN document and the cap stops the arm'

# ---- Q. gates amendment paragraph 21 (owner decision D-45): the credit allowance beside the cash cap, who pays a step,
# the amount the subset is sized to. Dates before 2026-12-03 for the steps paid from credit.
ALW='FT-DATA credit allowance approved: $100.00 until 2026-12-03 (2026-11-30)'
cr=' paid from credit'; ca=' paid in cash'; qd=2026-12-02
lim() { echo "training subset limit: \$${1:-66.00} (60 percent of cap \$10.00${2- + credit \$100.00}; ${3:-$qd})"; }
q_cap() { echo 'FT-DATA cap approved: $10.00 (2026-12-01)'; echo "$ALW"; echo "fine-tune tool configuration: finetune.medical.json sha256 $fh"; lim; sub 40 17000 "${QE:-61.50}"; }
q_head() { q_cap; echo "FT-DATA owner start: $qd"; oco organisation $qd; oco 'ingest dry run' $qd; oco 'ingest batch' $qd; echo 'training guard: training tenant (documents=700)'; oco 'consent grant' $qd; echo "consent recorded: scope deployment ($qd)"
  est FT-DATA 1 0.00 read supabase 1 certain read-only export; os FT-DATA 1 $qd; echo 'train-role check: non-train documents in bundle train split = 0'; act FT-DATA 1; echo "generation projection: \$${QG:-24.00}"; }
q_gen() { echo "$(est FT-DATA 2 "${QG:-24.00}" 'model call' anthropic 17000 certain 'no site change' generate)${1-$cr}"; os FT-DATA 2 "${2:-$qd}"; echo 'generated queries: 16800'; echo "$(act FT-DATA 2 23.10)${1-$cr}"; }
q3() { echo "$(est FT-DATA 3 "${QF:-30.00}" 'model call' anthropic 16800 certain 'no site change' filter)${1-$cr}"; os FT-DATA 3 "${2:-$qd}"; echo 'kept pairs: 13900 of 16800'; echo "$(act FT-DATA 3 28.70)${1-$cr}"; }
q4() { est FT-DATA 4 0.00 read supabase 1 certain read-only export-vectors; os FT-DATA 4 $qd; act FT-DATA 4; }
q5() { echo "$(est FT-DATA 5 0.40 'model call' openai 13900 certain 'no site change' embed-queries)${1-$ca}"; os FT-DATA 5 $qd; echo 'query vectors: 13900'; echo "$(act FT-DATA 5 0.38)${1-$ca}"; }
q6() { echo "$(est FT-DATA 6 0.50 'model call' anthropic 200 certain 'no site change' mine)${1-$cr}"; os FT-DATA 6 "${2:-$qd}"; echo 'mined pairs: 13900'; echo "$(act FT-DATA 6 0.31)${1-$cr}"; }
q_end() { est FT-DATA 7 0.00 read usage 1 certain read-only usage-read; os FT-DATA 7 $qd; act FT-DATA 7; [ -z "${1-52.11}" ] || echo "FT-DATA credit spend: \$${1-52.11}"; echo "FT-DATA spend: \$${2:-0.38}"; }
q2() { q_head; q_gen; d_proj "${QF:-30.00}" 0.50; q3; q4; q5; q6; q_end; }
{ t1; q2; } | rec 15-finetune.md
t 15q1 PASS 15-2 'generation, filter and audit paid from credit inside the allowance, the embeddings in cash inside the cap'
{ t1; q2; t3; } | rec 15-finetune.md
t 15q2 PASS 15-4 'the same record with the training part'
{ t1; q_head; q_gen; d_proj 30.00 0.50; nr cap; q_end 23.10 0.00; } | rec 15-finetune.md
t 15q3 PASS 15-2 'the date passed after the generation: the filter would be cash and does not fit the cash cap, so the cap stops the arm'
{ t1; q_head; q_gen; d_proj 3.00 0.05; nr cap; q_end 23.10 0.00; } | rec 15-finetune.md
t 15q4 FAIL 15-2 'a cap stop after the generation although filter and audit fit the cash cap'
{ t1; q_head; q_gen; d_proj 30.00 0.50; echo 'FT-DATA owner start: 2026-12-03'; q3 "$cr" 2026-12-03; q4; q5; q6; q_end; } | rec 15-finetune.md
t 15q5 FAIL 15-2 'a filter step started on 2026-12-03 and charged to the credit'
{ t1; q_head; q_gen; d_proj 30.00 0.50; echo 'FT-DATA owner start: 2026-12-03'; q3 "$ca" 2026-12-03; q4; q5; q6 "$ca" 2026-12-03; q_end 23.10 29.39; } | rec 15-finetune.md
t 15q6 FAIL 15-2 'a filter step started on 2026-12-03 and paid in cash above the cash cap'
{ t1; q2; } | grep -v '^training subset limit' | rec 15-finetune.md
t 15q7 FAIL 15-2 'the allowance on record and no line that says what the draw was sized to'
{ t1; QE=66.01 q2; } | rec 15-finetune.md
t 15q8 FAIL 15-2 'a local estimate one cent above the limit'
{ t1; q2; } | grep -v '^FT-DATA credit spend' | rec 15-finetune.md
t 15q9 FAIL 15-2 'steps paid from credit and no credit spend line'
{ t1; q_head; q_gen; d_proj 30.00 0.50; q3; q4; q5 "$cr"; q6; q_end 52.49 0.00; } | rec 15-finetune.md
t 15q10 FAIL 15-2 'the query embeddings of another provider charged to the credit'
{ t1; q2; } | sed 's/^\(FT-DATA step 3 actual: .*\) paid from credit$/\1 paid in cash/' | rec 15-finetune.md
t 15q11 FAIL 15-2 'a step estimated on the credit with an actual line paid in cash'
{ t1; q2; } | grep -v '^FT-DATA credit allowance' | rec 15-finetune.md
t 15q12 FAIL 15-2 'steps paid from credit and no allowance line'
{ t1; q2; } | sed 's/^FT-DATA credit spend: .*/FT-DATA credit spend: $52.10/' | rec 15-finetune.md
t 15q13 FAIL 15-2 'a credit spend line below the sum of the steps paid from credit'
{ t1; QG=123.00 q_head; nr cap; q_end '' 0.00; } | rec 15-finetune.md
t 15q14 PASS 15-2 'a generation projection above the allowance: the cap stops the arm before the generation'
{ t1; QG=5.00 q_head; nr cap; q_end '' 0.00; } | rec 15-finetune.md
t 15q15 FAIL 15-2 'a cap stop although the generation projection fits the cash cap'
{ t1; QG=123.00 q_head; QG=123.00 q_gen; d_proj 30.00 0.50; q3; q4; q5; q6; q_end; } | rec 15-finetune.md
t 15q16 FAIL 15-2 'estimates paid from credit above the allowance'
q_cash() { { t1; t2; } | sed -E '/^FT-DATA step [2356] (estimate|actual):/ s/$/ paid in cash/' | awk -v a="$ALW" -v l="$(lim "$1" '' 2026-12-07)" '{print} /^FT-DATA cap approved/{print a; print l}'; }
q_cash 6.00 | rec 15-finetune.md
t 15q17 PASS 15-2 'from 2026-12-03: the draw sized to the cash cap alone, every step paid in cash inside the cap, the allowance unused'
q_cash 6.00 | sed 's/^\(FT-DATA step 5 .*\) paid in cash$/\1/' | rec 15-finetune.md
t 15q18 FAIL 15-2 'with the allowance on record, a paid step that does not say who pays'
{ t1; t2; } | awk -v a="$ALW" -v l="$(lim 66.00 ' + credit $100.00' 2026-12-07)" '{print} /^FT-DATA cap approved/{print a; print l}' | sed -E '/^FT-DATA step [2356] (estimate|actual):/ s/$/ paid in cash/' | rec 15-finetune.md
t 15q19 FAIL 15-2 'a draw of 2026-12-07 sized with the credit'
{ t1; t2; t3; } | grep -v '^zero-shot production' | rec 15-finetune.md
t 15q20 FAIL 15-4 'the zero-shot table without the production model (decision D-48)'
{ t1; t2; t3; } | rec 15-finetune.md
t 15q21 PASS 15-4 'the zero-shot table with the three bases and the production model'
licence; egress

