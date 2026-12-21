# Handoff

<!-- harness-handoff {"at":"2026-12-21T17:25:37.465Z","from":"cloud","to":"local","branch":"lab","head":"c645c51affadee2ff16a0d8f52afa67243cbabb7","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-21 17:25 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at c645c51af (2 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner's step: try 1.0.63-1.0.65 in a real project (Motion Builder: a cloud thread with a browser criterion, then pickup + checked on the local machine; plan.mjs check; memory.mjs budget). Next advisor round: the findings in the thread (rule lint for contradicting rules is my pick).

## Notes from the last agent

1.0.63 evidence types, 1.0.64 freshness (newest evidence wins), 1.0.65 context budget + scoped rules, config memory.startupBudgetTokens 8000. test 283+20, audit 27. Release still 31fb7b7.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
