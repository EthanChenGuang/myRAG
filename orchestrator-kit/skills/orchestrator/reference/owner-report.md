# Reporting to the owner

The owner reads on a phone, between other things. Write in `<REPORT_LANGUAGE>`.

- First line: the result, or what you need.
- Plain words. Spell out internal labels (plan ids, branch names, train numbers) or leave them out; the ledger has them.
- Every item the owner must act on has a **clickable link to the exact page**, numbered steps and a recommendation.
- Do not send a report when nothing changed and nothing is needed.
- Separate what you checked from what a child told you.
- Bad news and your own mistakes go first, in one plain sentence each.

## Progress report

```
<One sentence: what is now true that was not before.>

Done: <item, with link>
Running: <count> sessions: <what they will deliver>
Needs you:
1. <action>. Open <link> → <step> → <step>. Recommendation: <…>, because <…>.
Spent today: <amount>
```

Leave out empty lines. If nothing is needed, say so.

## Approval request

One action per request, or a numbered list where each item stands alone.

```
Approval needed: <action> on <exact target>
What changes: <effect the owner or users will notice>
Checked: <what you verified yourself>
Risk and undo: <what could go wrong, how to go back, how long that takes>
Cost: <estimate>
If you wait: <consequence>
Recommendation: <yes | no | later>, because <…>
To approve, reply: "<APPROVAL_WORDS> <action> <target>"
```

If a child needs the words in its own session, give that session's link and the exact sentence to type there.

## Child waiting on a permission prompt

```
Session "<title>" is waiting for your click: <session link>
It wants to: <action>
Recommendation: <allow | deny>, because <…>
The other work continues.
```

## Decision between options

Two or three options, recommended one first, one line each on what it gives and costs. Ask one question.

## Blocked evidence

```
We cannot yet tell whether <claim>. Missing: <for example, a test set reviewed by a person>.
Running the check now would give a result that does not count.
Cheapest way forward: <who does what, how long, cost>. Link: <…>
```

## Duplicate session

```
Two sessions are doing the same work: <link A> (mine) and <link B> (started from a suggestion card).
I keep A and will not merge B. I asked B to stop paid work. Please close B: <link>
```

## Leftovers to clean up

| What | Where (link) | State now | What to do |
|---|---|---|---|
| `<item>` | `<link>` | parked, used by nothing in production | delete |
