# Quick 261223-fzh: public questions, reading F1 (2026-12-24)

Counts and code words only. Registered in `261223-fzh-GATES.md`, Amendments 2 and 3. Spend $0; no model or site request.

| Host | robots.txt | Terms | Read |
|---|---|---|---|
| kjs.mof.gov.cn | none (redirect to the ministry's 404 page) | no terms page found; the page footer asks for the source to be named when reprinting | yes |
| www.csrc.gov.cn | none (the home page is served) | no altering, sale or rental without permission; nothing on automated reading | yes |
| www.pbc.gov.cn | disallows every path for all agents but one | not needed | no |
| www.nfra.gov.cn | none | none found, so no permission to read its data files (A3-4) | no (`host_not_allowed`) |

Requests: 343 of 600, at least 2 seconds apart. Pages: 205 (111 technical, 94 press); 15 pages of the corpus were not fetched. The two listing addresses of www.csrc.gov.cn gave no question page.

Pairs: 647. Dropped: page_dependent 297, between 155, train_evidence 42, no_question_term 30, duplicate 10, length 9. Candidates: 104 (37 answerable, 67 no answer).

- calibration: 2 of 20 correct (read by a model session, not by a person)
- before the limit of two per passage: DEV answerable 16, TEST 21; distinct evidence passages: DEV 8, TEST 14
- F1: FAIL (DEV answerable 10, DEV no answer 30; TEST 19 and 37)
- stop: the calibration is below 14 of 20

The plan stops here (A3-5). The site leg and reader A were not started.
