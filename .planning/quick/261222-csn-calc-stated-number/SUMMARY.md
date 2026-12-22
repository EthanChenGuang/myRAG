# Quick 261222-csn: source numbering is never the stated number

Source: follow-up 1 of `05.2.1-25-SUMMARY.md`.

## Change
`locateStatedNumber` (`src/lib/rag/calc/check.ts`) drops numbers inside three kinds of source reference before it picks a
candidate: bracketed alias lists looser than the marker grammar, the stored `Chunk N of M` position (`Chunk N` only as a
closed reference), and a labelled file name in any language with the bracketed locator right after it. Text after that is
never skipped. `findNumbers`, which also reads the
source blocks, is unchanged. The reader is called only by the check and by the eval observation, so chat, embed and voice
are unchanged while `RAG_CALC_CHECK` is off.

## Reproduction
The 05.2.1-25 answers were not kept, so the cases were rebuilt from the recorded shapes and run on the old code.
- `Chunk N of M` source lines: reproduced (en, zh).
- `(S1)` read as 1: not reproduced from the alias alone; the old scanner already skipped a digit after a cased letter.
  An answer ending in `Chunk 1 of 1 (S1)` gives that 1, which is the likely cause; this is an inference.
- Alias forms that did leak: `(S 1)`, `[S 1]`, `[S1, 2]`, `[S1-2]`, `[S-1]`, `[S_1]`, `[S#1]` and `[S<U+200B>1]`, the form
  `neutralizeCitationMarkers` writes into context text.

## Limits
- Source numbering that is still read as the answer's number, as before the fix (not widened here): `[1]`, `[^1]`,
  `(Source 1)`, `(Chunks 1 and 2)`, `(chunk 1-3)`, `(S1-2)`, `Source: x.md page 3`, `Source: x.md, page 3`, numbered source
  lists, `来源：第 1 块，共 4 块` without a bracket after a file name, and a file name with spaces and digits. An unbracketed
  `page 3` cannot be told from `total 105` without per-language words, and hiding a result is the worse error.
  `Source: x.md, page 3` and `Source: x.md, Section 4.2` read the same on main.
- A result written in brackets right after a labelled file name, `Source: calc.md (total 110)` or
  `根据来源：calc.zh.md（共165璆分）`, is taken for a locator and hidden. With the check on, another number in the answer can then
  be read as the result and put a false `calc_corrected` notice on a correct answer; without one the check reports
  `stated_not_found`. The reader audit of the re-run counts this shape separately.
- `[S1, 40]` hides a bare number of one or two digits: the price of reading `[S1, 2]` as two aliases.
- `unsupportedNumber` (`check-step.ts`, reason `trace_missing`) reads answer numbers itself and was not changed: with the
  tool offered and no calculation made, a chunk number absent from the blocks can still raise `calc_not_verified`. It does
  not touch `numeric_correctness`.

## Tests
`tests/rag/calc/stated-number-citations.test.ts`: 52 cases. Of the first 36, 17 failed before the
fix; review added 16, of which 15 failed on the first version of the fix (it skipped the rest of a source line and could hide
the result). Two first-version cases were changed to match the narrower rule: `, page 3` after a file name was dropped and
the zh locator is now bracketed.

## Live re-run (2026-12-22)
Run under `261222-csn-GATES.md` on `0b0a0ea8`, with owner approval in the running session; spend $0.15. Both runs valid.

D-78 verdict: **not recommended**. `numeric_correctness` was 0.867 with the tool off and 0.400 with it on, and 30 deciding slices dropped by more than 0.02. With the tool on, `calc_not_verified_rate` was 0.533 and `calc_review_rate` 0.578.

Reader audit:
- Tool off: no reader misses.
- Tool on: 6 reader misses, all on the tool path near the trace anchor (operands, dates).
- Bracketed result after a file name: 0 in both arms.

Full results: `261222-csn-REPORT.md`. `RAG_CALC_TOOL` and `RAG_CALC_CHECK` stay off on every site.
