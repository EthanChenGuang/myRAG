# Merge-train procedure

A train bundles finished branches into one PR, so CI runs once for all of them. One train at a time targets `<MAIN_BRANCH>`. Branches that finish later wait for the next one; never widen a train whose CI is running.

`gh api` below stands for any client of the git host's REST API. Start each command with `<SHELL_PREFIX>`.

## 1. Choose the branches

For each branch, on the git host:

- the head equals the reported sha: `gh api repos/<OWNER>/<REPO>/branches/<branch> --jq .commit.sha` (URL-encode a `/` in the name as `%2F` if the call fails);
- the base is right and the file list is what the brief allowed: `gh api repos/<OWNER>/<REPO>/compare/<MAIN_BRANCH>...<sha>`. The file list is capped (300 files on GitHub); use a local `git diff --name-only` on the fetched sha for larger ones;
- the completion file exists and the review has no open blocker;
- no registered gate behind it failed or is still running.

Do not take branches from duplicate sessions or from sessions you did not start, unless the owner asks.

## 2. Build

A builder session (template in `prompt-templates.md`) starts `ci/merge-train-<N>` from the current `<MAIN_BRANCH>` sha, merges each verified head with `git merge --no-ff <sha>`, runs the fast local gates, pushes and opens the PR.

## 3. When CI is red

1. Read the failing job's log. Give the builder the job name and the error.
2. The builder fixes the root cause with a normal commit. A larger fix gets its own session.
3. A cancelled job is not a pass. Timeouts point to shard balance or capacity; fix that, not the test.
4. Re-run at most once, and only for a failure shown to come from outside the code.
5. If one branch is the cause and the fix is slow, build a new train without it.

## 4. Check before merging

Do this yourself, right before the merge:

1. The PR's current head: `gh api repos/<OWNER>/<REPO>/pulls/<n> --jq '.head.sha, .base.ref, .mergeable_state'`.
2. Every check-run on that sha, all pages. Request `page=1`, `2`, … until a page is empty; do not rely on automatic paging.
   `gh api "repos/<OWNER>/<REPO>/commits/<sha>/check-runs?per_page=100&page=<p>" --jq '.total_count, (.check_runs[] | [.name, .status, .conclusion] | @tsv)'`
3. All of these hold:
   - the rows you collected equal `total_count`;
   - the count is at least `<CI_CHECK_COUNT>` (zero or few checks means CI has not started, not that it passed);
   - every row is `completed` and `success`. `skipped`, `neutral`, `cancelled` and `null` are not success, unless the overlay names that check as an allowed skip.
4. Older integrations post commit statuses instead of check-runs: `gh api repos/<OWNER>/<REPO>/commits/<sha>/status`. If there are any, the state must be `success`.
5. Every branch head is an ancestor of the train head: compare `<branch sha>...<train sha>` and read `behind_by: 0`.
6. `<MAIN_BRANCH>` has not moved since the train was cut. If it has, merge it into the train and let CI run again.

## 5. Merge

```
gh api -X PUT repos/<OWNER>/<REPO>/pulls/<n>/merge -f merge_method=merge -f sha=<40-character head>
```

- **The `sha` pins the merge** to the head you checked. If someone pushed in between, the call fails. Go back to step 4.
- **Merge commit, never squash or rebase**, when later work relies on ancestry: gates, registrations and briefs name commits by sha, and squashing removes those commits from the main branch's history.
- If the builder's permission layer refuses the merge, that session stops there. Merge from your own session only if the owner's standing rule lets you merge green trains. If your own call is refused, give the owner the PR link.

## 6. After the merge

1. Read `<MAIN_BRANCH>`'s head from the host. Confirm it is the merge commit and contains the train head.
2. Write the `MERGED` ledger line and update the status table.
3. Archive builder and executor sessions that meet the archive rule.
4. List what the merge needs next (migrations, settings, deploy) and ask for the approvals in one message.
5. Cut the next train from the new `<MAIN_BRANCH>` sha.
