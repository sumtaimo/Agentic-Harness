# Handoff

<!-- harness-handoff {"at":"2026-12-24T11:43:53.032Z","from":"cloud","to":"local","branch":"claude/project-thread-7sm2og","head":"c13c92cdb3068eeb016d4c910ae46015814db3eb","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-24 11:43 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: claude/project-thread-7sm2og at c13c92cdb (no upstream: nothing is pushed)
- Uncommitted changes (6), which the other side will NOT see until committed and pushed: .claude/settings.json, .harness/GUIDE.md, .harness/doctor.mjs, CHANGELOG.md, package.json, test/run-tests.mjs
- Plan: 19/19 step(s) done

## Next step

Owner: try 1.0.80-1.0.82 in a real project (a long Claude Code session that compacts; node .harness/doctor.mjs --fix after an update), then release

## Notes from the last agent

1.0.80 compaction card + --pre-compact; 1.0.81 doctor --fix (MANIFEST protect record); 1.0.82 PreCompact hook in .claude/settings.json at the owner's yes (undo: remove the PreCompact entry). ROADMAP R19-R21. test 299+20, audit 27.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
