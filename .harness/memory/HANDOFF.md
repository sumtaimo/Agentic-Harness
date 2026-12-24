# Handoff

<!-- harness-handoff {"at":"2026-12-24T11:07:28.111Z","from":"cloud","to":"local","branch":"claude/project-thread-7sm2og","head":"25f8dccaf0c72fcaf7dce5d9aa58b3704fdd9c11","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-24 11:07 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: claude/project-thread-7sm2og at 25f8dccaf (no upstream: nothing is pushed)
- Uncommitted changes (1), which the other side will NOT see until committed and pushed: .harness/memory/ROADMAP.md
- Plan: 19/19 step(s) done

## Next step

Owner: try 1.0.80-1.0.81 in a real project (a long session that compacts; node .harness/doctor.mjs --fix after an update), then release

## Notes from the last agent

1.0.80 compaction card + hook-session --pre-compact; 1.0.81 doctor --fix with MANIFEST protect record. PreCompact hook entry in .claude/settings.json waits on the owner's yes (default change). ROADMAP R19-R21 added. test 299+20, audit 27.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
