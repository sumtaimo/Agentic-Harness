# Handoff

<!-- harness-handoff {"at":"2026-12-16T07:25:42.107Z","from":"cloud","to":"local","branch":"lab","head":"819a6c5b0a378eda34a6cb38c3921924f158c76f","host":"vm"} -->
Written 2026-12-16 07:25 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 819a6c5b0 (2 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 7/8 step(s) done; now P4 "Owner: try plan.mjs in a real project, then release 1.0.53 (version and CHANGELOG entry are on lab)"

## Next step

Owner: try lab 1.0.54 in a real project (say a goal in plain words, or /harness <goal>, /harness:simple), then release with git push origin lab:release

## Notes from the last agent

Roles kept at 8; simple mode, /harness one command and auto flow picking are on lab

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
