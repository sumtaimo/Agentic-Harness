# Handoff

<!-- harness-handoff {"at":"2026-12-23T08:35:41.226Z","from":"cloud","to":"local","branch":"lab","head":"866102700ca2f1b762259b01cdb9c3289b97fea8","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-23 08:35 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 866102700 (no upstream: nothing is pushed)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try 1.0.79 in a real project: node .harness/doctor.mjs --guard and --canary; Go/Python: node .harness/team.mjs adapt-scopes; then release

## Notes from the last agent

1.0.76-1.0.79: smoke tests in scratch projects and four public repos (TS source/ layout, Python src/ + uv, Go top-level code, pnpm monorepo). test 297+20, audit 27. Waiting on real use: R14, R15, R17, R18. Release still 1.0.67 (17ffd37).

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
