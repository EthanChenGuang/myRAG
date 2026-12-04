. "$S/sc-11.sh" >/dev/null 2>&1; . "$S/sc-14.sh" >/dev/null 2>&1
base11() { p11_head; p11_build; p11_v; p11_l; p11_end; }
for extra in 'structure arm recorded: no' 'STRUCT owner start: 2026-12-20'; do
 { base11; echo "$extra"; } | rec 11-structure-arm.md; j11_full; lock 11
 for c in 11-1 11-2 11-3; do t "K11[$extra]" FAIL $c "x"; done; done
base14() { p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; }
for extra in 'ANSWERS spend: $19.00' 'judge ran: arms=2 items=600' 'placeholder count: 0' 'a-cand answers: faithfulness 0.50' 'answers recorded: no'; do
  { base14; echo "$extra"; } | rec 14-answers.md
  j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.90 0.88 0 0.9 0.06)"
  for c in 14-1 14-2 14-3; do t "K14[$extra]" FAIL $c "x"; done
done
