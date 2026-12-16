# Handoff

<!-- harness-handoff {"at":"2026-12-16T06:46:17.237Z","from":"cloud","to":"local","branch":"lab","head":"c7b42d1d0bcc9b1267b7bc1d1a071ef465a85bb0","host":"vm"} -->
Written 2026-12-16 06:46 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at c7b42d1d0 (2 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 4/5 step(s) done; now P4 "Owner: try plan.mjs in a real project, then release 1.0.53 (version and CHANGELOG entry are on lab)"

## Next step

Owner: lab is now 1.0.54 (advisor). Release 1.0.53 from your own checked commit, or release 1.0.54 after trying the advisor (brief pick, verify ADVISOR block) in a real project

## Notes from the last agent

Roles kept at 8 after research; open owner question: make BA and UX optional in new installs

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
