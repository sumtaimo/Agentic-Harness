# Handoff

<!-- harness-handoff {"at":"2026-12-21T11:40:51.369Z","from":"cloud","to":"local","branch":"lab","head":"590422e63bae938754e40890acb5768fb7127949","host":"vm"} -->
Written 2026-12-21 11:40 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 590422e63 (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner decides: push 1.0.60 to lab (ask first). Then keep looking for friction on a fresh install.

## Notes from the last agent

1.0.60 committed (590422e): grouped install output with --verbose, no false no-AI-tool warning, session start lists linked skills. test 274+20, audit 27.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
