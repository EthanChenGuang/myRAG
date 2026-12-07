# exec/quick-brand-proof — progress

Task: quick — rename customer-facing product name myRAG -> Proof (owner decision 2026-12-07).
Base: main 789f50a2.

- [x] Failing test tests/brand/app-name.test.ts (30 failing before the change)
- [ ] Defaults to Proof (env.ts, init-env.js, config-server.js, Config UI placeholders)
- [ ] Hardcoded user-visible myRAG -> getAppName()
- [ ] Gates
- [ ] SUMMARY + push
- [ ] fix/brand-proof-{prod,medical,legal,finance} cherry-picks

Next step: implement the change, then run gates.
