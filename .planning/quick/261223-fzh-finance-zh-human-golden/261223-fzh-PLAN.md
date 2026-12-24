---
quick: 261223-fzh
title: Finance human golden v1 (owner-written Chinese questions)
status: planned
base: b83b0da8c8451b583042f5c447fa62d7952adab9
gates: 261223-fzh-GATES.md
type: planning only; no code, call, write or spend in this commit
---

# 261223-fzh PLAN: finance human golden v1

## Goal

Give the finance site its first evaluation items that count as real: at least 100 approved items of provenance
`human` in the dev half, so that `eval/config/gate-population.json`'s rule (`mode: real`, `min_items` 100,
provenances `production`, `human`, `historical`) can be met by a private gate-population file, and the pins of
`eval/config/similarity-floor-gate.json` (04-52) are met too.

## Facts this plan rests on (read at b83b0da8)

1. Finance golden v1 is 741 items, all `claude_draft`, machine read, `items approved by a reader: 0`
   (`eval/reports/phase-11-live/golden.md`). None counts as real, and a review would not change that: the review
   tooling never changes provenance (`golden_review/ledger.py`).
2. The Chinese part of the corpus is small: DEV zh 95 text passages in 15 groups, TEST zh 123 in 15 groups, no table.
   English text passages: DEV 1,769, TEST 1,035.
3. `gate_split` is the literal `dev` (`rag-sidecar/.../contracts/eval_run.py`, `GoldenFilter`). `select_gate_population`
   counts real items of that half only (`eval/src/rag_eval/metrics.py`). So 100 real items spread over both halves
   would pass the floor-fit pins and still fail a ship check with `real_set_too_small`. The counts in GATES H2 put at
   least 100 in DEV.
4. The floor fit drops an item whose `split` differs from the hash of its id (`split_mismatch`,
   `calibrate/refusal.py`). Finance v1 solved this with a salted id (rule G3-7); this set does the same.
5. The floor fit needs dev at least 20 answerable and 10 no-answer, test at least 6 and 3, 100 counted, and 20
   answerable per gated cell.
6. The existing owner page (`golden_review/queue_page.py`) has buttons only, no text field, English labels, and shows
   an existing item with its answer. It cannot take a typed question or a tapped sentence. Review UI choice: two new
   self-contained local HTML pages in Chinese, built the way `queue_page.py` builds its page (data inline, one CSP
   meta that allows only the page's own script and style, no network request, progress in local storage, export as a
   JSON file). The orchestrator may publish each as a private artifact for the owner; the pages hold corpus text and,
   after export, nothing else leaves the browser except the file the owner downloads.
7. `provenance: human` for these items: see GATES H1 (the contract has no rule; the set follows the meaning the code
   gives the word; answer mode A uses no model).

## Tasks

Executor work is a driver beside `eval-finance/golden_draft.py` on `ops/orchestrator-briefs`
(`eval-finance/human_golden.py`), not product code. It reuses `rag_eval.split.assign_split`,
`rag_eval.review_queue.mask_text`, `rag_eval.near_dup`, `rag_eval.matching`, `rag_eval.golden_io`,
`eval-finance/golden_freeze.py`'s id and salt logic and the helper readings `K golden-source` and `K golden-freeze`.

| # | Who | Task | Output | Calls |
|---|---|---|---|---|
| T0 | owner | Decisions D1 to D4 below | one line each, relayed by the orchestrator | none |
| T1 | executor | Restore the corpus (`eval-artifacts`, `finance-corpus/2026-12-05/`, check `SHA256SUMS`); `human_golden.py topics`: private topic map (per DEV and TEST group: document title, section headings, passage counts; zh groups, and with D1 the en groups) and the private source list for K1 | `PRIV/human-v1/topics.json` | bucket reads |
| T2 | executor | `human_golden.py page-write`: the write page. Cards by group (half not shown), each with headings only and a counter of places (GATES H2); two card groups for K1 and K2 with the source list; one text field per question; export `questions-<hash8>.json` | `write.html` (private) | none |
| T3 | owner | Sitting 1: write the questions (Chinese instructions below) | export file, handed over privately | none |
| T4 | executor | `human_golden.py intake`: H4-3, H4-4, H4-6 on the questions; local lexical leg; pool file. With D3: the estimate, the owner's word, then the site leg (`npm run test-rag -- --base-url ...`, retrieval only), candidate texts by one read-only query per batch | `pool.jsonl` (private), counts | D3 only |
| T5 | executor | `human_golden.py page-confirm`: the confirm page (GATES H1 and H3): question, up to 12 shuffled candidates split into sentences, tap to mark, answer field, three buttons, search box | `confirm.html` (private) | none |
| T6 | owner | Sitting 2: confirm evidence | export `decisions-<hash8>.json` | none |
| T7 | executor | `human_golden.py freeze`: build items, H4 checks, ids and salts, H2 lines, files; `python -m rag_eval.golden_set` for the manifest hash; with the owner's word `store fzh golden`, the bucket copy | private files, `eval/reports/phase-11-live/golden-human-v1.md` | bucket write |
| T8 | executor | Driver tests on synthetic strings only (salt, half rule, drop reasons, shuffle seed, no model shown before a choice, page makes no request) | tests beside the driver | none |

Order: T0, then T1, T2 and T8 together; T3; T4, T5; T6; T7. T1, T2, T5 and T8 need about one executor session
before the owner starts; the owner's two sittings can then both happen today.

Verification of the plan's goal (by a verifier, after T7): the record prints `H2 real-ready: PASS`; a dry
`python -m rag_eval.runner ... --gate-population <private real file>` style count on the frozen file gives at least 100
gated real items in `dev` without a live run; `git grep` finds no question, quote or title in the commit.

## Owner decisions (T0)

| # | Decision | Recommendation |
|---|---|---|
| D1 | May 36 of the 108 answerable questions point at English documents (you read the English passage and type a short Chinese answer)? | Yes. The Chinese part has only 95 DEV passages; 90 questions on them would be near one per passage |
| D2 | Reference answer: mode A (your tapped sentence, or your own short answer; no model, $0) or mode B (model draft that you confirm; paid, needs an amendment)? | A |
| D3 | May the candidates also come from the finance site's own search (live, retrieval only, estimate $0.10, cap $1.00)? Without it the candidates come from a local keyword search only ($0) | Yes. Two different searches make "no answer" labels safer |
| D4 | Italian passages cannot be shown to you. A "no answer, found" question with an Italian passage near the top is dropped (GATES H3). Accept, or pay for a machine translation of those passages (amendment, own estimate)? | Accept the drop |

## 给老板的操作说明（中文，约 2.5 至 3 小时，可分两次）

您不需要懂金融，也不需要懂意大利语。您只做两件事：先写问题，再确认哪句话能回答问题。全程没有模型给出的答案或分数。

**开始前（2 分钟）**：回复四个决定 D1 到 D4（见上表，直接回"都按推荐"即可）。

**第一次：写问题（约 80 分钟，140 个）**

1. 打开调度员发给您的私有页面"写问题"。页面是离线的，不联网，进度自动保存在浏览器里。
2. 页面按文件分成卡片，每张卡片只显示文件名和章节标题，右上角有"还需 N 个"。
3. 看着标题，想一想：一个普通用户会就这部分内容问什么？用您自己的话写一个中文问题，一行一个。
   - 像平时提问那样写，不要照抄标题里的字眼。
   - 一个问题只问一件事；要具体到能用一两句话回答。
   - 不要写人名、电话、邮箱、账号等个人信息。
4. 标着"英文文件"的卡片（如果您同意 D1）：照样用中文提问，共 36 个。
5. 最后两组卡片是"库里没有的问题"，共 22 个。页面会列出库里有哪些机构和文件：
   - K1：问一个不在这份清单里的机构、法规或文件；
   - K2：问库里没有覆盖的年份或市场。
   这些问题要像真的金融问题，只是库里答不了。
6. 所有计数归零后，点"导出"，把下载的 `questions-xxxxxxxx.json` 文件发给调度员（私下发送，不要贴到公开的地方）。

**中间（约 20 至 40 分钟，您可以休息）**：系统为每个问题找候选段落。如果您同意 D3，调度员会先给您看费用估算，您回复 `start fzh site candidates` 后才会访问金融站点。

**第二次：确认证据（约 75 分钟）**

1. 打开私有页面"确认证据"。每屏一个问题，下面最多 12 段原文，顺序是随机的，没有分数。
2. 读问题，再看段落：
   - 找到能回答的那一句（最多三句），点一下那句话，它会变色；
   - 如果是中文段落，答案栏会自动填入您点的句子，您可以改短；如果是英文段落，请在答案栏用中文写一句简短的答案；
   - 12 段里都没有：先用页面上方的搜索框换几个关键词搜一下；仍然没有，点"库里没有答案"；
   - 问题本身写得不好或有歧义：点"跳过"。跳过的不计入，不用勉强。
3. 您原本以为有答案、结果没找到的问题，照实点"库里没有答案"即可，这类问题同样有用。
4. 全部做完后点"导出"，把 `decisions-xxxxxxxx.json` 发给调度员。
5. 调度员给您看一页汇总（只有数量和哈希）。您回复 `store fzh golden`，这套题就被冻结并存入金融站点的私有存储。

**时间**：写问题 140 × 约 35 秒 ≈ 80 分钟；确认 108 × 约 35 秒 + 32 × 约 15 秒 ≈ 70 分钟；加上决定和汇总，合计约 2 小时 40 分钟。中途可以随时关页面，下次接着做。

**最低要求**：冻结后 DEV 部分至少 100 个被您确认的问题。目标 114 个，可以容许约 14 个被跳过或被检查去掉。如果不够，可以在冻结前再补写一次。

## Cost

$0 with D3 declined. With D3: estimate $0.10, cap $1.00 (GATES H6). No model call under answer mode A. No database
write. One storage write of the private files, owner-started.

## Afterwards: what the set unlocks, and which registrations need an amendment first

Nothing below is run by this plan. Each amendment is written and pushed before the run it covers.

| Use | Unlocked? | Registration | Amendment needed before a run |
|---|---|---|---|
| 04-52 calibrated similarity floor, live fit on finance | Yes, on population: approved `human` items, 100 counted, dev 20 and 10, test 6 and 3 | `eval/config/similarity-floor-gate.json` names no site; its pins already admit `human` | None to the spec. Before the start words: a dated note in `04-52-PROGRESS.md` naming site, base URL, tenant, the set sha256 and manifest hash (owner step 4 of `04-52-SUMMARY.md`). The single registered use is spent by this run, valid or void |
| | Preconditions not checked by this plan | | The finance deployment must run `RAG_PIPELINE=v2`, the similarity floor, no rerank threshold gate, and the query layer off or the translated floor on (step 2 of `04-52-SUMMARY.md`). The zh->en cell is gated only with at least 20 answerable dev items |
| | Limit the owner must see before the start words | | Every question is Chinese. A floor fitted on this set is recorded per embedding profile and would then serve English and Italian questions of that site too. If the owner wants it to serve Chinese questions only, or wants en and it items first, that is a new registration, not an edit |
| Ship check after a recorded floor (`--target false_refusal_rate`) | Yes: two reports on the same frozen manifest, read with a private gate-population file (`mode: real`), as registered for 06-60. The committed `eval/config/gate-population.json` stays `mode: legacy` | AGENTS.md section 6, ship rule | None; the runs name the set hash when they are planned |
| 08-31 ship check of the Python retrieval runtime | The reason changes, the outcome does not: on a real set the check would stop at `target_not_improved`, because the runtime equals TS v2 by design (`eval/reports/phase-08/stage-5/ship-check.md`, D-36) | `eval/reports/phase-08/stage-5/ship-check.md` records the owner's no-cost run on fixtures | A real run on finance is a new owner choice and a new record line stating site and set. A pass would need a different rule (equivalence instead of improvement), which is a new registration and an owner decision |
| 06-60 flip test, Tasks 4 and 5 (real population) | Not as registered | `eval/decisions/06-flip-test-prereg.md` names the PROD and medical sites and their run configs | An amendment adding finance: site, run config file with its hash, cap and owner lines, before any run |
| Phase 11 readings that name golden v1 (`11-GATES.md`, plan 11-07 and later) | Not as registered | `11-GATES.md` reads golden v1 only | An amendment to `11-GATES.md` if any Phase 11 table is to read `finance human v1` |
| Phase 4.4 lexical scoring flip, other `rag_eval.regression plan` uses | Yes for new plans | Each `plan` names its set by hash when it is pre-registered | None; an existing plan that named another set is not reused |
| Test-split ledger (`eval/decisions/test-split-ledger.jsonl`) | The test half of this set is new; each registered spec may use it once | | None |

Not unlocked: any reading for English or Italian questions, tables, calculations, or the other three sites.

## Risks

| Risk | Effect | Handling |
|---|---|---|
| Fewer than 100 approved DEV items after skips and drops | `real_set_too_small` in every ship check | 114 written for DEV (14 spare); a second sitting before the freeze; `H2 floor-ready` still allows the floor fit |
| Questions shaped by the headings the owner sees | Easier lexical matches than real traffic; retrieval readings too good | Headings only, no passage text, in the write page; instruction not to copy wording; stated in the record. Production questions remain the better source later |
| "No answer" labelled wrongly (the answer exists but was not in the pool, or only in Italian) | A correct answer is scored as a false answer; the floor is fitted too high | Two-leg pool, owner search, K1 and K2 by construction, the `it_unread` rule, the stated limit of GATES H3 |
| Pool bias from the site's own search (D3) | Gold evidence leans to what the site already finds | Local lexical leg and owner search beside it; order shuffled; leg hidden |
| Small Chinese corpus (95 DEV passages) | Many questions on few passages; near duplicates | D1 (English evidence), at most 2 questions per passage, H4-4 |
| One author, not a finance expert | Questions are lay questions; no second reader | Stated in the record; the set is called owner-written, not expert-written |
| Owner time over 3 hours | Set left unfinished | Progress is saved; DEV cards come first in both pages, so stopping early costs TEST and spare items first |
| The owner's files hold question text | Leak into git or a public page | Private artifact or direct file only; private directory and private bucket; the record holds counts and hashes; the verifier greps the commit |
| A set of Chinese questions used to decide a site-wide default | A floor or switch judged on zh only | The limit line above is shown before any start word |

## Amendment 2 (2026-12-24): public questions as the source

Registered in `261223-fzh-GATES.md`, "Amendment 2", before any step. It replaces tasks T2, T3, T5 and T6, the owner
decisions D1, D2 and D4 (D3 stands) and the Chinese instructions above. Owner approval relayed by the orchestrator
("同意，用公开问答当题源"). Planning only: no call, write or spend in this commit.

### Tasks

| # | Who | Task | Calls |
|---|---|---|---|
| U0 | owner | D5 below; allow the four hosts (A2-2) in the network settings of the session | none |
| U1 | executor | Corpus restore and source list as T1; `public-qa-sources.json` pushed; driver `eval-finance/public_qa.py` with tests on synthetic strings (extraction, filters, leakage rule, overlap, split, salt, page makes no request, export text) | bucket reads |
| U2 | executor | After `start fzh fetch`: robots and terms readings, fetch, extraction, filters, local leg, `F1` | page reads |
| U3 | executor | If `F1` passes: estimate, then `start fzh site candidates`; build reader requests; estimate, then `start fzh read`; keep items every reader judged right | site leg, reader A |
| U4 | executor | Build the page (A2-5) with the first 160 kept items by the counts of A2-3 | none |
| U5 | owner | Tap 通过 or 不通过 on each item; 复制导出内容; paste it to the orchestrator | none |
| U6 | executor | Freeze as T7 (H4, H5, record), then the bucket copy after `store fzh golden` | bucket write |

### Owner decision

| # | Decision | Recommendation |
|---|---|---|
| D5 | One reader (Anthropic, estimate $2.20) or two readers of different vendors (second price not in the repository; sum likely above $3)? | One reader. The overlap rule already ties each quote to the published answer; a second vendor is the stronger check if the owner accepts a higher figure |

### 给老板的操作说明（中文，约 40 分钟）

1. 回复 D5（"按推荐"即可），并在会话的网络设置里允许四个公开网站：`kjs.mof.gov.cn`、`www.csrc.gov.cn`、`www.pbc.gov.cn`、`www.nfra.gov.cn`。
2. 回复 `start fzh fetch`：系统抓取这些网站公开的问答页面（免费，遵守各站 robots 规则，被拦截的网站直接跳过）。
3. 系统先免费统计"库里能回答的问题够不够"。不够会停下来请您选择（补写一部分、少做一点，或停止），此时没有任何花费。
4. 够的话，调度员给您看两次估价，您分别回复 `start fzh site candidates`（约 $0.15）和 `start fzh read`（约 $2.20）。
5. 打开私有页面，每屏一题：上面是公开的问题和官方答复，下面是库里的原文，标黄的句子是证据。
   - 问题通顺、标黄的句子确实在说官方答复里的那件事：点"通过"；
   - 对不上、看不懂在问什么、或答复明显不是这段原文的内容：点"不通过"；
   - "库里没有答案"的题：问题像是一个正常的金融问题就点"通过"。
   拿不准就点"不通过"，不用查资料。约 160 题，每题 15 秒左右，合计 35 至 40 分钟，可以中途关闭再继续。
6. 最后点"复制导出内容"，把内容粘贴给调度员（如果按钮无效，页面下方的文本框里是同样的内容，全选复制即可）。
7. 看汇总后回复 `store fzh golden`。

### Cost

$2.35 estimated (site leg $0.15, reader A $2.20), caps $1.00 and $2.50; $0 up to and including `F1`.

### Afterwards

The table "Afterwards" holds with `finance historical v1` in place of `finance human v1`: `historical` is in the
provenance list of both `eval/config/gate-population.json` and `eval/config/similarity-floor-gate.json`. The limit
shown before any start word gains one line: the questions come from public regulator pages, not from the users of this
site, and were approved by a one-tap check.

### Risks added

| Risk | Effect | Handling |
|---|---|---|
| Too few public questions that the small Chinese corpus answers outside the page they came from | DEV below 100 | `F1` stops before any spend; the three choices of A2-3 |
| A host blocks automated reads or forbids them | Fewer questions, mostly no-answer ones | Recorded and skipped; never worked around; `F1` counts what is left |
| Published answers quote the rule word for word | Lexical retrieval looks better than on real traffic | Stated in the record; the set is not called production traffic |
| Evidence chosen by overlap and one model, approved by a quick tap | Wrong gold evidence or a wrong no-answer label stays in | Reader verdict required for every shown item; gap 4 of A2-1 printed with every reading; D5 offers the second vendor |
| `historical` used for questions never asked to this site | A reader of a report takes them for user questions | Tag `source:public_qa` and the printed line of A2-1 gap 3 |
