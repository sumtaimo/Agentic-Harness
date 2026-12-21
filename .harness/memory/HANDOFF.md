# Handoff

<!-- harness-handoff {"at":"2026-12-21T16:58:25.804Z","from":"cloud","to":"local","branch":"lab","head":"9625d0ef3ac371f09c59dbcb6492f281b4824fcb","host":"vm"} -->
Written 2026-12-21 16:58 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 9625d0ef3 (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Item 2 (HANDOFF/PLAN lines that contradict each other or git; newest evidence wins) as 1.0.64, then item 3 (context budget for session-start files) as 1.0.65. Owner's step: try 1.0.63 in a real project (a cloud thread with a browser criterion, then pickup + checked on the local machine).

## Notes from the last agent

1.0.63 on lab: evidence types (test/browser/human) in the done contract; cloud agents hand browser/human checks to HANDOFF.md, local side closes them with plan.mjs checked. test 281+20, audit 27. Release still 31fb7b7.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
