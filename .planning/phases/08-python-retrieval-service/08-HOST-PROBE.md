# 08 Host probe (plan 08-18)

## Task 1: owner approval (2026-12-04)

The owner typed in the executor session: 「探测：azure、aws、vercel, 有没有更便宜的托管服务？你再仔细调查一下。」

| Candidate | Decision | Cost stated before approval | Account / login |
|---|---|---|---|
| Azure Container Apps (northeurope) | probe | $0, within the monthly free grant | pending: owner to confirm the account and access |
| AWS Lambda (eu-west-1) | probe | about $0, on-demand within the free tier | pending |
| AWS ECS Fargate (eu-west-1) | probe | < $0.10 for a few hours | pending (same AWS account) |
| Vercel Python function (dub1), separate probe project | probe | $0 | the session's Vercel tool is connected to the owner's team; a new probe project only, `myrag` and `rag-med` untouched |
| Heroku Private Spaces (dublin) | not probed | price unconfirmed | n/a |

The owner also asked for a deeper search for cheaper hosts. That research is in progress, and its results will be added to `08-HOST-CANDIDATES.md`.

## Task 2: measurements

Not started.
