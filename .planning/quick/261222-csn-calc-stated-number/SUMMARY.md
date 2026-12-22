# Quick 261222-csn: source numbering is never the stated number

Source: follow-up 1 of `05.2.1-25-SUMMARY.md`.

## Change
`locateStatedNumber` (`src/lib/rag/calc/check.ts`) drops numbers inside three kinds of source reference before it picks a
candidate: bracketed alias lists looser than the marker grammar, the stored `Chunk N of M` position, and a source line in
any language (label, colon, file name that ends the line or is followed by a locator). `findNumbers`, which also reads the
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
- A source line whose file name has spaces and digits, or a locator joined by a word, is not recognised; its
  `Chunk N of M` part still is.
- `unsupportedNumber` (`check-step.ts`, reason `trace_missing`) reads answer numbers itself and was not changed: with the
  tool offered and no calculation made, a chunk number absent from the blocks can still raise `calc_not_verified`. It does
  not touch `numeric_correctness`.

## Tests
`tests/rag/calc/stated-number-citations.test.ts`: 36 cases, 17 failing before the fix.

## Next
The live re-run is registered in `261222-csn-GATES.md` and not started. `RAG_CALC_CHECK` stays off on every site.
