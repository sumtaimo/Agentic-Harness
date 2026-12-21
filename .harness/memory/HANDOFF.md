# Handoff

<!-- harness-handoff {"at":"2026-12-21T05:35:09.851Z","from":"cloud","to":"local","branch":"lab","head":"eeaf00deaa37b3191544b4e54243c1320c0500e4","host":"vm"} -->
Written 2026-12-21 05:35 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at eeaf00dea (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try lab (1.0.58) in a real project, then git push origin lab:release.

## Notes from the last agent

1.0.58 on lab: strict traceability gate (owner's choice) on top of 1.0.57. Tests 284+20, audit 27.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
