# Ledger format

The ledger is the orchestrator's memory. It lives on `<OPS_BRANCH>`, never on a feature branch, and holds no secrets.

## Files

| Path on the ops branch | Content |
|---|---|
| `handoff/ledger/<YYYY-MM-DD>.md` | events, one line each, append-only |
| `handoff/sessions-status.md` | current state: one row per open session |
| `handoff/standing-rules.md` | the owner's rules, verbatim, with date and session |
| `handoff/owner-todo.md` | open owner items and leftovers, with links |
| `handoff/RESUME-PROMPT.md` | first message for a new orchestrator |
| `briefs/common.md` | shared rules every brief points to |

## Writing

```
git fetch origin <OPS_BRANCH>
git checkout <OPS_BRANCH>
git pull --ff-only origin <OPS_BRANCH>
# append, then
git add handoff/ briefs/
git commit -m "ledger: <event>"
git push origin <OPS_BRANCH>
```

- Use a separate worktree or clone, so the ledger never mixes with other work.
- If `--ff-only` fails or the push is rejected, someone else wrote. Fetch, put your new lines on top of theirs, push again. Never force.
- After a container replacement, fetch before you read. A fresh clone may hold only the default branch.
- Append-only: correct a wrong line with a new `CORRECTION` line.

## Event lines

UTC time, event word, subject, facts. Shas in full.

```
- 09:10Z SPAWN exec/<slug> session <id> role executor base <40-char sha>
- 09:55Z REPORT exec/<slug> done head <40-char sha>
- 09:57Z VERIFIED exec/<slug> head, base and file list match on the git host -> train <N>
- 10:02Z MISMATCH exec/<slug> reported <sha>, host shows <sha>; asked the child
- 10:20Z DECISION <what> because <why> (orchestrator, owner may overturn)
- 10:31Z OWNER "<exact words>" session <id>; covers <action> on <target>
- 10:32Z RELAY to session <id>, quote as above
- 10:40Z BLOCKED <what> by <permission prompt | classifier | missing access>; owner link sent
- 11:00Z REGISTERED <gate> commit <40-char sha>, before any run
- 11:05Z SPEND <run> estimate <amount>; 11:40Z actual <amount>, day total <amount>
- 12:10Z MERGED train <N> PR <n> merge <40-char sha>, <count>/<count> checks success
- 12:30Z DEPLOYED <target> sha <40-char sha>, checked live
- 12:35Z ARCHIVED session <id>: idle, nothing unpushed, head verified
- 12:40Z PARKED <item> at <place>, scope <dev only>; owner cleanup listed
- 12:50Z CORRECTION 09:57Z: <what was wrong>
```

## Status table

| Session | Role | Branch | Base sha | State | Waiting for |
|---|---|---|---|---|---|
| `<id>` | executor | `exec/<slug>` | `<40 characters>` | running, prompt, reported, verified, in train, archived | `<who or what>` |

Also keep a map of reserved numbers (migrations, ports, ids), so two sessions never claim the same one.

## Resume prompt

Keep `RESUME-PROMPT.md` ready to send at any time: role and skill to load, overlay path, files to read in order, what is running, what waits for the owner, the next three steps. Refresh it after each merged train, each new owner rule and before a known quota limit or account change.
