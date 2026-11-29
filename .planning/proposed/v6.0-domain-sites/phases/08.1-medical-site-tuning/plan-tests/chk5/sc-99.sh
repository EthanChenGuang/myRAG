# keyed-line attacks
. "$S/sc-11.sh" >/dev/null 2>&1; . "$S/sc-12.sh" >/dev/null 2>&1; . "$S/sc-14.sh" >/dev/null 2>&1
base11() { p11_head; p11_build; p11_v; p11_l; p11_end; }
for extra in 'V2C vs REF-B recall_at_10: shown worse' 'V2C vs REF-B recall_at_10:shown worse' '  V2C  vs REF-B recall_at_10 : shown worse' '- V2C vs REF-B recall_at_10: shown worse' '| V2C vs REF-B recall_at_10 | shown worse |' 'v2c vs REF-B recall_at_10: shown worse' '* V2C run: id=x valid=no' 'V2C run: id=r-V2C valid=no' 'L3: not run (precondition)' 'deployment restored: no' '- deployment restored: no' 'Deployment restored: no' 'STRUCT spend: $9.10' '- STRUCT spend: $9.10' 'structure arm recorded: no' 'attribution rules (V): not available'; do
  { base11; echo "$extra"; } | rec 11-structure-arm.md; j11_full; lock 11
  t "K11[$extra]" FAIL 11-3 "contradicting line appended"
done
base14() { p14_head; p14_prompt; p14_probe; p14_runs; p14_read adopted; }
for extra in 'prompt with notice: not adopted' '- prompt with notice: not adopted' 'A-CAND answers: faithfulness 0.50 answer_relevance 0.88 invalid_citation_rate 0.30 false_answer_rate 0.30' '- A-CAND answers: faithfulness 0.50 answer_relevance 0.88 invalid_citation_rate 0.30 false_answer_rate 0.30' 'a-cand answers: faithfulness 0.50' 'ANSWERS spend: $19.00' 'judge ran: arms=2 items=600' 'placeholder count: 0' '- placeholder count: 0' 'prompt approved: reviewer 2026-12-10'; do
  { base14; echo "$extra"; } | rec 14-answers.md
  j14 "$(arm_json A-REF-B)" "$(arm_json A-CAND)" "$(arm_json A-CAND-P 0.90 0.88 0 0.9 0.06)"
  t "K14[$extra]" FAIL 14-3 "contradicting line appended"
done
