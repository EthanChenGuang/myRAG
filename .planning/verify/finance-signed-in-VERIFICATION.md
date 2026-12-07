# Finance signed-in verification (rag-fin.laoxiang.app): BLOCKED

- Release under test: finance-site-release 90de6d376ef93b1206ee33a0bb9e8361e0b3c10d
- Date: 2026-12-07. Verdict: **blocked by the verification environment, before sign-in**. Rows run: 0 of the matrix.

## What happened
- `/auth` loads; submitting the form sends `POST https://muqcvcufvtfwhmrhqdjc.supabase.co/auth/v1/token`.
- The browser sends the site's public key (JWT role claim `anon`, ref matches the host): the app is correct.
- The response is 401 `Forbidden use of secret API key in browser`, for a bogus email as well as the test account.
- The same 401 occurs on rag-med (fsgaeysipkukqoocgzbx) from this container.

## Cause (environment, not the app)
This session's cloud environment ("myRAG") has network secrets on `muqcvcufvtfwhmrhqdjc.supabase.co`
("Finance Supabase secret key (storage upload)", header `apikey`), `fsgaeysipkukqoocgzbx.supabase.co` and
`qxtrsysycjypvnamozzt.supabase.co`. The egress proxy replaces the browser's anon `apikey` with the secret key on every
request to those hosts, and Supabase rejects a secret key sent with a browser user agent.

Not worked around: making the browser look like a non-browser would let every Supabase call run on the injected secret
key (service-role rights, RLS bypassed). That breaks the "no service-role key" rule and would make the results invalid.

## No app defect recorded. No data created (no account, chat, folder, share or document). Paid questions: 0. Spend: 0 USD.

## Owner item (recommendation)
Run this verification in a cloud environment without the three `*.supabase.co` network secrets (for example a new
personal environment "myRAG verify" with the same variables VERIFY_EMAIL / VERIFY_PASSWORD and no Supabase network
secrets), then re-dispatch this task. Recommended: create that environment; do not remove the secrets from "myRAG",
other sessions use them for storage uploads and eval reads.
