# Phase 8.1 plan 08.1-09: operations log

One line per call. Ids, names and counts only; no value of a secret.

target ref8: e9539992

- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes in bucket `eval-artifacts` matching the golden and baseline file names (golden file present; ref-a and ref-b absent)
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes created after 2026-12-05 (no baseline file)
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names in every bucket matching the reference and baseline names
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, POST /v1/projects/{ref}/database/query (read_only): storage.objects names and sizes under eval-artifacts/medical/phase-08.1/
- 2026-12-14 supabase fsgaeysipkukqoocgzbx, GET storage/v1/object/sign (owner-made signed URL, download scope): eval-artifacts medical/phase-08.1/golden/golden-v1.goldenitem.jsonl, 379175 bytes, sha256 a6548201db35ee24872197dacdcab1235a67865963435d6fd16fab16344952d0, 476 lines; kept in the git-ignored eval/golden/private/medical/
