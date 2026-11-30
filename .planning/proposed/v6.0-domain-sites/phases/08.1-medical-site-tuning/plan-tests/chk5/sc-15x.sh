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
oco() { echo "FT-DATA command $1 owner start: ${2:-2026-12-07}"; }
d_head() { d_cap; echo 'FT-DATA owner start: 2026-12-07'; oco organisation; oco 'ingest dry run'; oco 'ingest batch'; echo 'training guard: training tenant (documents=700)'; oco 'consent grant'; echo 'consent recorded: scope deployment (2026-12-07)'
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
h_zero() { echo "zero-shot base-1: recall_at_10 ${1:-0.61}"; echo "zero-shot base-2: recall_at_10 ${2:-0.58}"; echo "zero-shot base-3: recall_at_10 ${3:-0.55}"; echo "zero-shot production: recall_at_10 ${4:-0.59}"; }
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
for extra in 'fine-tune arm:  not run (cap)' 'fine-tune arm: not run (Cap)' 'Fine-tune arm: not run (cap)' '- fine-tune arm: not run (cap)' ' fine-tune arm: not run (cap)' 'fine-tune arm: not run (cap) ' '| fine-tune arm: not run (cap) |' 'fine-tune bundle reading: worse beyond band' 'fine-tune bundle reading:  worse beyond band' 'fine-tune bundle numbers: base 0.70 tuned 0.50 (recall_at_10)' 'training base: base-3' 'zero-shot base-1: recall_at_10 0.10' 'fine-tune host: none (2026-12-06)' 'fine-tune host:  none (2026-12-06)' 'train-role check: non-train documents in bundle train split = 4' 'train-role check:  non-train documents in bundle train split = 4' 'FT-DATA spend: $0.01' 'mining audit: above its limit (exit 6)' 'mining audit:  above its limit (exit 6)'; do
  { t1; t2; t3; echo "$extra"; } | rec 15-finetune.md
  t "X:$extra" FAIL 15-4 "contradicting line appended"
  t "X2:$extra" FAIL 15-2 "contradicting line appended"
done
