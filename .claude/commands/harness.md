---
description: The one harness command — say what you want in plain words; it picks the right flow (build, fix, big feature, bug hunt, backlog, status, teach) and runs it with every check
argument-hint: what you want, in your own words (empty = where things stand)
---
This is the one harness command. The person says what they want; you pick the flow, say in one short sentence which one and why, and run it. They never need to know the other commands (they still work as shortcuts).

**What they want:** $ARGUMENTS

Pick the first row that fits, then follow that command's file in `.claude/commands/harness/` exactly (its checks are not optional):

| They want… | Flow |
|---|---|
| nothing written, or "where are we" / "what's next" | `/harness:status` (also say the plan step and anything waiting on them) |
| something built or changed, and they do not know how to code (session start says so) | `/harness:simple` |
| a bug fixed ("broken", "error", "doesn't work") | `/harness:run` with `--bugfix` (a failing test first, then the fix) |
| a small change in 1-3 files for one helper | `/harness:run` (use `visible.mjs quick`) |
| a feature that is a whole user journey (login, checkout, booking…) | `/harness:feature` |
| "find bugs", "check this area", "is it safe" | `/harness:hunt` |
| other code or docs work | `/harness:run` |
| "work through the backlog", "keep going on your own" | `/harness:auto` (only if the charter allows autonomy) |
| several separate tasks at once | `/harness:sessions` |
| "remember…", "always…", "never…" (a rule for every AI here) | `/harness:teach` |
| "is it set up", "something is wrong with the harness" | `/harness:doctor` |
| who is on the team, their scopes | `/harness:team` |

Rules: when two rows fit, take the one with fewer agents and say why. When the request is unclear between two flows that cost very differently (for example a small change vs a whole feature), ask one question with both options and your pick first. Answer a plain question (no change to files) directly, without any flow. Never skip the controller's checks, never commit, push or merge, and never edit `.harness/` or `.claude/`.
