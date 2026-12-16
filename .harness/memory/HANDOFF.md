# Handoff

<!-- harness-handoff {"at":"2026-12-16T06:01:18.475Z","from":"cloud","to":"local","branch":"lab","head":"77f57341db2c7552c9495f9ffeeeeaf52fbcf1ad","host":"vm","pickedUpAt":"2026-12-16T06:14:26.591Z","pickedUpBy":"local"} -->
Written 2026-12-16 06:01 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 77f57341d (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 3/4 step(s) done; next P4 "Owner: try plan.mjs in a real project, then release 1.0.53 (version and CHANGELOG entry are on lab)"

## Next step

Owner: try node .harness/plan.mjs in a real project, then release 1.0.53 (git push origin lab:release) when happy

## Notes from the last agent

1.0.53 version and CHANGELOG entry are on lab (owner approved them 2026-12-16). npm test 262 + 20 pass, npm run audit 27/27. release is untouched; ideas left in ROADMAP.md.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
