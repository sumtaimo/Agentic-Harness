# Handoff

<!-- harness-handoff {"at":"2026-12-23T07:56:30.110Z","from":"cloud","to":"local","branch":"lab","head":"aa335d85d0ede25dd2d798a39b5836eaba2180cf","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-23 07:56 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at aa335d85d (no upstream: nothing is pushed)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try 1.0.78 in a real project (install from #lab or update): node .harness/doctor.mjs --guard and --canary; in a Go or Python project node .harness/team.mjs adapt-scopes; then release

## Notes from the last agent

1.0.76-1.0.78 from scratch-project smoke tests (Node, Python, Go, update from 1.0.67): 10 fixes, doctor --guard, R16 headless workers run the project's own check. test 296+20, audit 27. Waiting on real use: R14 Cursor failClosed, R15 xhigh default, R17 Claude Code git status asks. Not tried in a real project, Cursor, Codex or Antigravity. Release still 1.0.67 (17ffd37).

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
