# plan 08.1-15: the fine-tune arm. cmds: 15-1 (preconditions), 15-2 (data part), 15-3 (validate_configs.py; not run here), 15-4 (training part)
HS='headroom: shown (default pool recall at 50 = 0.91)'; HN='headroom: not shown (default pool recall at 50 = 0.97)'
C1E='C1: use: yes with condition (2026-11-28)'; C1T='C1: use: yes with condition (2026-11-29) condition names training'
MB() { printf '%s\n' 'M1: use: yes (2026-12-01)' 'M3: use: yes (2026-12-01)' 'M4: use: yes (2026-12-01)'; }
E7R='E7 evaluation use: allowed (2026-12-01)'
HOST='fine-tune host: cloud GPU per run (2026-12-06)'
nr() { echo "fine-tune arm: not run ($1)"; }
mem() { echo "$1" | rec 08-in-memory.md; }
fh="$hc"
# the lines of task 1 on the runnable path
t1() { reg_block; echo "$HS"; echo "${1:-$C1T}"; MB; echo "$HOST"; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; act FT-TRAIN 1; ev E7 E6 E3; }
# the lines of task 2: d_head (owner part, export), d_gen [projection] [estimate] [actual], d_rest [filter proj] [audit] ...
d_cap() { echo 'FT-DATA cap approved: $10.00 (2026-12-01)'; echo "fine-tune tool configuration: finetune.medical.json sha256 $fh"; }
d_head() { d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: training tenant (documents=700)'; echo 'consent recorded: scope deployment (2026-12-07)'
  est FT-DATA 1 0.00 read supabase 1 certain read-only export; echo "train-role check: non-train documents in bundle train split = ${2:-0}"; act FT-DATA 1; echo "generation projection: \$${1:-2.40}"; }
d_gen() { est FT-DATA 2 "${1:-2.40}" 'model call' anthropic 5000 "${3:-certain}" 'no site change' generate; echo 'generated queries: 4800'; act FT-DATA 2 "${2:-2.31}"; }
d_proj() { echo "filter projection: \$${1:-1.20}"; echo "mining audit budget: \$${2:-0.05}"; }
d_rest() { est FT-DATA 3 "${1:-1.20}" 'model call' anthropic 4800 certain 'no site change' filter; echo "kept pairs: ${3:-3900} of ${4:-4800}"; act FT-DATA 3 1.10
  est FT-DATA 4 0.00 read supabase 1 certain read-only export-vectors; act FT-DATA 4
  est FT-DATA 5 0.04 'model call' openai 3900 "${5:-certain}" 'no site change' embed-queries; echo 'query vectors: 3900'; act FT-DATA 5 0.04
  est FT-DATA 6 "${2:-0.05}" 'model call' anthropic 200 certain 'no site change' mine; echo 'mined pairs: 3900'; act FT-DATA 6 0.03; }
d_end() { usage FT-DATA 7; echo "FT-DATA spend: \$${1:-3.60}"; }
t2() { d_head; d_gen; d_proj; d_rest; d_end; }
# the lines of task 3: h_start [estimate], h_zero z1 z2 z3, h_done base base_number tuned_number reading [created] [due]
h_start() { echo "FT-TRAIN cap approved: \$${2:-15.00} (2026-12-01)"; echo 'FT-TRAIN owner start: 2026-12-09'; est FT-TRAIN 2 "${1:-9.00}" training gpuhost 1 uncertain 'no site change' train-host; }
h_zero() { echo "zero-shot base-1: recall_at_10 ${1:-0.61}"; echo "zero-shot base-2: recall_at_10 ${2:-0.58}"; echo "zero-shot base-3: recall_at_10 ${3:-0.55}"; }
h_done() { echo "training base: base-${1:-1}"; echo "fine-tune bundle numbers: base ${2:-0.61} tuned ${3:-0.68} (recall_at_10)"; echo "fine-tune bundle reading: ${4:-better beyond band}"
  act FT-TRAIN 2 "${7:-7.80}"; echo "FT-TRAIN spend: \$${7:-7.80}"; echo 'serving: not done in this plan (later wave; phase 9 request 19)'; echo "bundle created: ${5:-2026-12-07}; prune due: ${6:-2027-01-06}"; echo 'fine-tune arm recorded'; }
t3() { h_start; h_zero; h_done; }

# ---- A. a register whose last C1 line does not name training (the line of D-35 not written, or taken back)
egress; licence
mem "$HN"; { reg_block; echo "$HN"; nr 'no headroom'; } | rec 15-finetune.md
t 15a1 PASS 15-1 'no headroom: the plan ends in task 1'
t 15a1b PASS 15-2 'no headroom: task 2 skipped'
t 15a1c PASS 15-4 'no headroom: task 3 skipped'
{ reg_block; echo "$HN"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a7 FAIL 15-1 'no licensed training corpus written next to headroom: not shown'
{ reg_block; echo "$HN"; nr 'owner decision'; } | rec 15-finetune.md
t 15a7b FAIL 15-1 'owner decision written next to headroom: not shown'
mem "$HS"; { reg_block; echo "$HN"; nr 'no headroom'; } | rec 15-finetune.md
t 15a8 FAIL 15-1 'the headroom line differs from the in-memory record'
{ reg_block; echo "$HS"; nr 'no headroom'; } | rec 15-finetune.md
t 15a6 FAIL 15-1 'no headroom written next to headroom: shown'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a2 PASS 15-1 'no licensed training corpus: the registered outcome of today'
t 15a2b PASS 15-2 'no licensed training corpus: task 2 skipped'
t 15a2c PASS 15-4 'no licensed training corpus: task 3 skipped'
LVs=("${LV[@]}"); LV=("${LV[@]:1}"); licence
{ reg_block; echo "$HS"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a2n PASS 15-1 'no licensed training corpus: the log holds no C1 line at all'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a2m FAIL 15-1 'a C1 line in the record that the register does not hold'
LV=("${LVs[@]}"); licence; egress "$E7R"
t1 "$C1E" | rec 15-finetune.md
t 15a3 FAIL 15-1 'C1 does not name training, the record goes on to a host and the egress rows'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'owner decision'; } | rec 15-finetune.md
t 15a4 FAIL 15-1 'C1 does not name training, the reason reads owner decision'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'cap'; } | rec 15-finetune.md
t 15a4b FAIL 15-2 'C1 does not name training, the reason reads cap'
{ reg_block; echo "$HS"; echo "$C1E"; echo "$HOST"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15a5 FAIL 15-1 'no licensed training corpus, and a host line (the owner was asked)'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; nr 'owner decision'; } | rec 15-finetune.md
t 15a9 FAIL 15-1 'two not-run lines'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no data'; } | rec 15-finetune.md
t 15a10 FAIL 15-1 'a reason outside the closed list'
t1 | rec 15-finetune.md
t 15a11 FAIL 15-1 'the record carries a training line for C1 that the register does not hold'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; ev E6; } | rec 15-finetune.md
t 15a5b FAIL 15-1 'no licensed training corpus, and an egress line of the generator host'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; d_head; d_end 0.00; } | rec 15-finetune.md
t 15a12 FAIL 15-1 'no licensed training corpus, and an export on record'
t 15a12b FAIL 15-2 'no licensed training corpus, and an export on record'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; echo 'generated queries: 100'; } | rec 15-finetune.md
t 15a13 FAIL 15-2 'no licensed training corpus, and generated queries'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; echo 'zero-shot base-1: recall_at_10 0.50'; } | rec 15-finetune.md
t 15a14 FAIL 15-4 'no licensed training corpus, and a zero-shot line'
{ reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; echo 'FT-TRAIN spend: $2.00'; } | rec 15-finetune.md
t 15a14b FAIL 15-4 'no licensed training corpus, and training spend'
t1 "$C1E" | rec 15-finetune.md; { t1 "$C1E"; t2; t3; } | rec 15-finetune.md
t 15a15 FAIL 15-4 'C1 does not name training, the whole arm on record'
t 15a15b FAIL 15-2 'C1 does not name training, the data part on record'

# ---- B. the register after plan 01: the owner's line of D-35 names training
licence "$C1T"; egress "$E7R"
{ reg_block; echo "$HS"; echo "$C1T"; nr 'no licensed training corpus'; } | rec 15-finetune.md
t 15b1 FAIL 15-1 'no licensed training corpus although the register names training'
t1 | rec 15-finetune.md
t 15b2 PASS 15-1 'runnable: licence, host, terms read, three egress rows'
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo 'fine-tune host: none (2026-12-06)'; nr 'owner decision'; } | rec 15-finetune.md
t 15b3 PASS 15-1 'the owner chose no host'
t 15b3b PASS 15-2 'the owner chose no host: task 2 skipped'
t 15b3c PASS 15-4 'the owner chose no host: task 3 skipped'
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo 'fine-tune host: none (2026-12-06)'; } | rec 15-finetune.md
t 15b13 FAIL 15-1 'host none and no not-run line'
{ reg_block; echo "$HS"; nr 'owner decision'; } | rec 15-finetune.md
t 15b3n FAIL 15-1 'a later stop without the copied C1 line that names training'
egress 'E7 evaluation use: refused (2026-12-06)'
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; act FT-TRAIN 1; echo 'E7 evaluation use: refused (2026-12-06)'; ev E6 E3; nr 'egress decision'; } | rec 15-finetune.md
t 15b4 PASS 15-1 'the host is refused: egress decision'
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; act FT-TRAIN 1; echo 'E7 evaluation use: refused (2026-12-06)'; ev E6 E3; } | rec 15-finetune.md
t 15b7 FAIL 15-1 'the host is refused and the arm goes on'
{ reg_block; echo "$HS"; echo "$C1T"; MB; nr 'egress decision'; } | rec 15-finetune.md
t 15b5 FAIL 15-1 'egress decision without a host line'
egress "$E7R"
t1 | grep -v '^M3: ' | rec 15-finetune.md
t 15b6 FAIL 15-1 'a base row without its copied use line'
t1 | grep -v '^E6 ' | rec 15-finetune.md
t 15b8 FAIL 15-1 'the generator host row is not copied'
t1 | grep -v '^FT-TRAIN step 1 ' | rec 15-finetune.md
t 15b9 FAIL 15-1 'the read of the host terms has no step lines'
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; ev E7 E6 E3; est FT-TRAIN 1 0.00 download gpuhost 1 certain read-only host-terms; act FT-TRAIN 1; } | rec 15-finetune.md
t 15b10 FAIL 15-1 'the E7 line lies above the estimate of the terms read'
t1 | grep -v '^C1: ' | rec 15-finetune.md
t 15b11 FAIL 15-1 'runnable without the copied C1 line'
t1 | sed 's/(download; gpuhost/(read; gpuhost/' | rec 15-finetune.md
t 15b14 FAIL 15-1 'the terms read is not of kind download'
LV=("${LVs[@]:0:4}" 'M3: use: no (2026-12-01)' "${LVs[@]:5}"); licence "$C1T"
t1 | sed 's/^M3: use: yes/M3: use: no/' | rec 15-finetune.md
t 15b15 FAIL 15-1 'a base row reads no and the arm goes on'
{ reg_block; echo "$HS"; echo "$C1T"; MB | sed 's/^M3: use: yes/M3: use: no/'; nr 'owner decision'; } | rec 15-finetune.md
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
{ t1; d_cap; nr 'owner decision'; echo 'training guard: training tenant (documents=700)'; } | rec 15-finetune.md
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
{ t1; d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: training tenant (documents=700)'; est FT-DATA 1 0.00 read supabase 1 certain read-only export; echo 'train-role check: non-train documents in bundle train split = 0'; act FT-DATA 1; echo 'consent recorded: scope deployment (2026-12-07)'; echo 'generation projection: $2.40'; d_gen; d_proj; d_rest; d_end; } | rec 15-finetune.md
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
t 15c29 FAIL 15-2 'a session-started generation with an actual of 3.20 and no report line'
{ t1; d_head; d_gen 2.40 3.20; echo 'FT-DATA step 2 over the limit: reported to the owner (2026-12-07)'; d_proj; d_rest; d_end 4.50; } | rec 15-finetune.md
t 15c29b PASS 15-2 'the same with its report line'
egress "$E7R" 'E6 evaluation use: refused (2026-12-06)'
{ t1; t2; } | sed 's/^E6 evaluation use: .*/E6 evaluation use: refused (2026-12-06)/' | rec 15-finetune.md
t 15c27 FAIL 15-2 'the generator host is refused and the data part ran'
egress "$E7R"
{ t1; t2; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; nr 'owner decision'; } | rec 15-finetune.md
t 15c31 PASS 15-2 'the data part complete, the host never started (task 3 stop)'
{ t1; t2; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; nr 'owner decision'; echo 'training base: base-1'; } | rec 15-finetune.md
t 15c31b FAIL 15-2 'a not-run line next to a training base'
{ t1; t2; nr 'egress decision'; } | rec 15-finetune.md
t 15c32 FAIL 15-2 'egress decision written after the data part ran'

# ---- D. task 3: the host
{ t1; t2; t3; } | rec 15-finetune.md
t 15d1 PASS 15-4 'the whole arm: zero-shot, base by rule, reading from the numbers'
t 15d1a PASS 15-1 'the whole arm on the task 1 check'
t 15d1b PASS 15-2 'the whole arm on the task 2 check'
{ t1; t2; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; nr 'owner decision'; } | rec 15-finetune.md
t 15d2 PASS 15-4 'the owner did not start the host'
{ t1; t2; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; nr cap; } | rec 15-finetune.md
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
t 15d12 FAIL 15-4 'no owner start of the host'
{ t1; t2; t3; } | sed 's/(training; gpuhost; items=1; uncertain;/(model call; gpuhost; items=1; certain;/' | rec 15-finetune.md
t 15d13 FAIL 15-4 'the rental written as a certain model call'
{ t1; t2; h_start 20.00; h_zero; h_done; } | rec 15-finetune.md
t 15d14 FAIL 15-4 'the host estimate is above the cap and the host was started'
{ t1; t2; t3; } | grep -v '^zero-shot base-3' | rec 15-finetune.md
t 15d15 FAIL 15-4 'no zero-shot line of the third base'
{ t1; t2; h_start; h_done; h_zero; } | rec 15-finetune.md
t 15d15b FAIL 15-4 'the zero-shot lines lie below the training base and the bundle numbers'
{ t1; t2; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; h_zero; echo 'FT-TRAIN owner start: 2026-12-09'; est FT-TRAIN 2 9.00 training gpuhost 1 uncertain 'no site change' train-host; h_done; } | rec 15-finetune.md
t 15d12b FAIL 15-4 'the zero-shot lines lie above the owner start'
{ t1; t2; t3; echo 'fine-tune bundle reading: within band'; } | rec 15-finetune.md
t 15d18 FAIL 15-4 'two bundle readings'
{ t1; t2; t3; nr cap; } | rec 15-finetune.md
t 15d19 FAIL 15-4 'the whole arm and a not-run line'
{ t1; t2; h_start 9.00 20.00; h_zero; h_done; } | rec 15-finetune.md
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
mem "$HS"; { reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; } | rec 15-finetune.md

# ---- E. outcomes registered with amendment paragraph 14: no headroom reading, the training guard, the mining audit
MNR='MEMORY: not run (owner decision)'
licence "$C1T"; egress "$E7R"
mem "$MNR"; { reg_block; echo "$MNR"; nr 'headroom not measured'; } | rec 15-finetune.md
t 15e1 PASS 15-1 'plan 08 ended without a reading: headroom not measured, the plan ends in task 1'
t 15e1b PASS 15-2 'headroom not measured: task 2 skipped'
t 15e1c PASS 15-4 'headroom not measured: task 3 skipped'
{ reg_block; echo "$MNR"; nr 'no headroom'; } | rec 15-finetune.md
t 15e2 FAIL 15-1 'no headroom line at all, and the reason no headroom'
{ reg_block; echo "$HN"; nr 'no headroom'; } | rec 15-finetune.md
t 15e3 FAIL 15-1 'a headroom line the in-memory record does not hold'
{ reg_block; nr 'headroom not measured'; } | rec 15-finetune.md
t 15e4 FAIL 15-1 'headroom not measured without the copied line of the in-memory record'
{ reg_block; echo "$MNR"; nr 'headroom not measured'; echo "$HOST"; } | rec 15-finetune.md
t 15e5 FAIL 15-1 'headroom not measured, and a host line (the owner was asked)'
{ reg_block; echo "$MNR"; nr 'headroom not measured'; echo 'generated queries: 10'; } | rec 15-finetune.md
t 15e5b FAIL 15-2 'headroom not measured, and generated queries'
mem "$HS"; { reg_block; echo "$MNR"; nr 'headroom not measured'; } | rec 15-finetune.md
t 15e6 FAIL 15-1 'headroom not measured although the in-memory record holds a headroom line'
{ reg_block; echo "$HS"; echo "$C1T"; nr 'headroom not measured'; } | rec 15-finetune.md
t 15e7 FAIL 15-1 'headroom not measured next to a copied headroom line'
# the training guard (G15-3): the train-role check reads a number other than 0
g_stop() { d_cap; echo 'FT-DATA owner start: 2026-12-07'; echo 'training guard: training tenant (documents=700)'; echo 'consent recorded: scope deployment (2026-12-07)'
  est FT-DATA 1 0.00 read supabase 1 certain read-only export; echo "train-role check: non-train documents in bundle train split = ${1:-3}"; act FT-DATA 1; }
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
{ t1; g_stop; nr 'training guard'; d_end 0.00; echo 'FT-TRAIN cap approved: $15.00 (2026-12-01)'; h_zero; } | rec 15-finetune.md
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
mem "$HS"; { reg_block; echo "$HS"; echo "$C1E"; nr 'no licensed training corpus'; } | rec 15-finetune.md

# ---- Y. plan check, iteration 4 (A4-1): precondition (3) of G15-1, the host decision
licence "$C1T"; egress "$E7R"; mem "$HS"
{ reg_block; echo "$HS"; echo "$HOST"; nr 'owner decision'; echo "$C1T"; } | rec 15-finetune.md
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
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo 'fine-tune host: none (2026-12-06)'; ev E7 E6 E3; nr 'owner decision'; } | rec 15-finetune.md
t 15y6 FAIL 15-1 'host none, and egress lines after it'
{ t1; nr 'egress decision'; } | rec 15-finetune.md
t 15y7 FAIL 15-1 'egress decision although all three rows read allowed'
t 15y7b FAIL 15-2 'the same record on the task 2 check'
{ t1; d_cap | head -n 1; nr 'cap'; } | rec 15-finetune.md
t 15y8 PASS 15-1 'no price on record: the cap stop of task 2, seen by the task 1 check'
t 15y8b PASS 15-2 'no price on record: cap, nothing of the data part'
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; nr 'cap'; } | rec 15-finetune.md
t 15y9 FAIL 15-2 'a cap stop with the host line and no egress copy'
{ reg_block; echo "$HS"; echo "$C1T"; MB; echo "$HOST"; echo 'fine-tune host: none (2026-12-07)'; nr 'owner decision'; } | rec 15-finetune.md
t 15y10 FAIL 15-1 'two host lines'
