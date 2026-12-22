# Handoff

<!-- harness-handoff {"at":"2026-12-22T12:52:50.194Z","from":"cloud","to":"local","branch":"lab","head":"bc41a99eedf542db625e9ceff935236b39d2fb40","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-22 12:52 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at bc41a99ee (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try 1.0.74 in Cursor (does the guard block an edit to .env or .harness/charter.md?), run node .harness/doctor.mjs, and optionally set <alias>@xhigh on the high tier for headless Claude Code runs (1.0.75); then release

## Notes from the last agent

1.0.74 Cursor guard (Shell/Write/Delete, asks become blocks, fails closed) + deny rules for .env/.git + doctor warns on disableAllHooks; 1.0.75 effortArgs for Claude Code (alias@effort, no default). test 294+20, audit 27. Not tried in real Cursor or a real project.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
