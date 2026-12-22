# Handoff

<!-- harness-handoff {"at":"2026-12-22T04:49:26.068Z","from":"cloud","to":"local","branch":"lab","head":"baac0b9f628d101c1dbd251a6601081cca184149","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-22 04:49 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at baac0b9f6 (3 commit(s) NOT pushed to origin/lab)
- Uncommitted changes (1), which the other side will NOT see until committed and pushed: harness/memory/ROADMAP.md
- Plan: 19/19 step(s) done

## Next step

Owner: try 1.0.68 (add a REVIEW.md and commit it, run a change, check judge --prompt), 1.0.69 (memory.mjs lint) and 1.0.70 (update an old project) in a real project, then release

## Notes from the last agent

1.0.68 REVIEW.md for the reviewer, 1.0.69 rule wording hints, 1.0.70 update removes retired core files and Skill Foundry caches. test 289+20, audit 27.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
