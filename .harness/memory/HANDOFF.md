# Handoff

<!-- harness-handoff {"at":"2026-12-23T06:28:25.856Z","from":"cloud","to":"local","branch":"lab","head":"763674f78d22e8090b273488c11862b2c2bdbf9c","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-23 06:28 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 763674f78 (no upstream: nothing is pushed)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try 1.0.76 in a real project: npx github:sumtaimo/Agentic-Harness#lab . (or update), then node .harness/doctor.mjs --guard and --canary; a Go or Python project: node .harness/team.mjs adapt-scopes; then release

## Notes from the last agent

1.0.76 from an end-to-end smoke test in scratch Node/Python/Go projects and an update from 1.0.67: 7 fixes + doctor --guard. test 295+20, audit 27. Not tried in a real project, Cursor, Codex or Antigravity. Release is still 1.0.67 (17ffd37).

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
