# Vendor API data terms (checked 2026-12-20)

| Vendor | Retention | Training | Source URL(s) (page date) | Confidence |
|---|---|---|---|---|
| Anthropic API | Deleted within 30 days; ZDR by agreement | Not used for training by default | https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data (Jul 1, 2026); https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training (Aug 18, 2026) | high |
| Cohere API (rerank) | Prompts deleted after 30 days; ZDR for approved enterprise | Opt-out toggle exists; default unconfirmed | https://cohere.com/enterprise-data-commitments (Dec 5, 2025) | medium |
| DeepInfra inference | Standard inference memory-only; bulk/image outputs kept briefly | Not trained on (Google/Anthropic models follow their policy) | https://docs.deepinfra.com/account/data-privacy (no date) | medium |
| Exa search API | Retention period unconfirmed; ZDR on Growth/Enterprise plans | Public policy says query data trains models; business terms differ | https://exa.ai/privacy-policy (Jun 29, 2026); https://exa.ai/docs/reference/security (no date); https://exa.ai/blog/zdr-search-engine (Aug 2025) | low |
| OpenRouter (router) | Prompt logging opt-in; metadata kept; ZDR per request | Not by OpenRouter; upstream varies; `data_collection: deny` filters providers | https://openrouter.ai/docs/guides/privacy/logging (no date); https://openrouter.ai/privacy | medium |
| OpenAI API (embeddings, vision, Whisper) | Abuse logs up to 30 days; ZDR/MAM with approval | Not used for training unless opted in | https://developers.openai.com/api/docs/guides/your-data (policy since Mar 1, 2023) | high |
| Lakera Guard | unconfirmed: Check Point datasheet PDF unreadable via fetch | unconfirmed (same reason) | https://www.checkpoint.com/fr/downloads/company/check-point-ai-guardrails-lakera-guard-privacy-datasheet.pdf (PDF modified May 3, 2026); https://lakera.ai/security | low |
| Langfuse Cloud (EU, eu-west-1) | No default deletion; Pro/Enterprise can set retention, min 3 days | Does not train or fine-tune on customer data | https://langfuse.com/docs/administration/data-retention; https://langfuse.com/security/privacy-faq; https://langfuse.com/docs/data-security-privacy (all undated) | high |
| LlamaCloud / LlamaParse | Files cached 48 hours then deleted; `do_not_cache` option | Not used for training | https://developers.llamaindex.ai/python/cloud/llamaparse/faq (no date) | medium |
| Vectara (HHEM / factual consistency) | unconfirmed: no retention period or API logging stated | Does not use data or searches to train models | https://docs.vectara.com/docs/security/data-privacy/privacy-overview (Dec 17, 2026) | medium |
| Voyage AI (rerank, embeddings) | Opt-out gives zero retention; default retention unconfirmed | Default trains unless org opts out in dashboard | https://docs.voyageai.com/docs/faq (no date) | medium |
| Qdrant Cloud (managed) | unconfirmed: cluster-deletion/backup retention not stated | unconfirmed: not stated on security page | https://qdrant.tech/documentation/cloud/security/ (© 2026, undated); https://qdrant.tech/legal/privacy-policy/ | low |
| Weaviate Cloud | Policy 5 years (personal data); DPA deletion within ~30 days of termination | unconfirmed: privacy policy silent on training | https://weaviate.io/privacy (amended Nov 2026); https://weaviate.io/dpa | low |
| Hugging Face Hub (weights download) | Download pings only; no uploads | N/A; disable telemetry with `HF_HUB_DISABLE_TELEMETRY=1` or offline mode | https://huggingface.co/docs/huggingface_hub/package_reference/environment_variables | medium |

## Notes
- Anthropic exceptions: thumbs-up/down feedback may be kept up to 5 years and used for training.
- Cohere: a third-party guide claims training is on by default unless opted out; Cohere's own page states no default. Treat as on until the dashboard toggle is checked.
- OpenRouter: `data_collection: "deny"` only filters provider endpoints; it does not change OpenRouter's own handling. `provider.zdr: true` is stricter. ZDR does not cover plugins or tools such as web search. An unknown provider policy is treated as retain-and-train.
- Exa: the public privacy policy excludes business customers' API data, which falls under their customer agreements. The agreement and DPA (trust.exa.ai) were not read. Get written confirmation.
- Voyage: the opt-out is a one-way dashboard toggle for org admins with a payment method.
- Lakera: the product is now branded Check Point AI Guardrails, possibly with Cisco involvement. Ask for the DPA and retention terms.
- Weaviate: the privacy policy is internally inconsistent on telemetry retention, and the DPA clause was seen only as a search snippet.
- OpenAI: Files, conversations and fine-tuning still store state under ZDR.
- Several fetched pages showed no date; dates above are as shown on the page.
