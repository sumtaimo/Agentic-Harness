# Handoff

<!-- harness-handoff {"at":"2026-12-21T17:42:35.770Z","from":"cloud","to":"local","branch":"lab","head":"b8a7bcb415e2bbebd7065351eb18327ef88bb032","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-21 17:42 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at b8a7bcb41 (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner's step: try 1.0.63-1.0.67 in a real project (Motion Builder: a browser criterion from a cloud thread, then pickup --check and plan.mjs checked on the local machine; plan.mjs check; memory.mjs budget and lint).

## Notes from the last agent

1.0.66 rule lint (memory.mjs lint), 1.0.67 pickup --check. test 285+20, audit 27. Release still 31fb7b7.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
