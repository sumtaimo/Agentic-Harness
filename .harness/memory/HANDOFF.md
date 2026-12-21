# Handoff

<!-- harness-handoff {"at":"2026-12-21T11:09:21.704Z","from":"cloud","to":"local","branch":"lab","head":"7e89d9dbcc0c17a3e1ee8626ec5164bfc29809b3","host":"vm"} -->
Written 2026-12-21 11:09 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 7e89d9dbc (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try lab (1.0.59) in a real project, then git push origin lab:release.

## Notes from the last agent

1.0.59: Skill Foundry removed (install, npx fetch, staleness check, doctor, tests); team.mjs link-skill + skills added; existing projects' Skill Foundry skills untouched and still work. R6 patch dropped. Lessons L1 and L3 in lessons.md still mention Skill Foundry: owner may want to update them. Tests 272+20, audit 27.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
