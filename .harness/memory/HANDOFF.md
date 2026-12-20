# Handoff

<!-- harness-handoff {"at":"2026-12-20T10:47:03.863Z","from":"cloud","to":"local","branch":"lab","head":"9fe9c5615c9de00f2b2f58e6012582a246453991","host":"vm"} -->
Written 2026-12-20 10:47 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 9fe9c5615 (pushed to origin/lab)
- Uncommitted changes (2), which the other side will NOT see until committed and pushed: harness/memory/PLAN.md, .harness/memory/ROADMAP.md
- Plan: 16/17 step(s) done; now P4 "Owner: try plan.mjs in a real project, then release 1.0.53 (version and CHANGELOG entry are on lab)"

## Next step

Owner: try lab 1.0.56 in a real project (check that AGENTS.md was updated to the short map, or that .harness/AGENTS.new.md was written if yours was edited), then release with git push origin lab:release

## Notes from the last agent

1.0.56 on lab: review lenses (R9), Antigravity plan reminder (R2), first-install fixes, loop check, brief --check-first, leads told how they are judged, short AGENTS.md + .harness/GUIDE.md with install-time update. No config.json or charter.md change. Held: R8 (config), R3/R6 (Skill Foundry repo).

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
