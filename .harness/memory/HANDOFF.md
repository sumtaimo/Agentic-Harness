# Handoff

<!-- harness-handoff {"at":"2026-12-20T11:19:21.384Z","from":"cloud","to":"local","branch":"lab","head":"de9142b7d91d9d3b0a3a50685383194aaaa059a6","host":"vm"} -->
Written 2026-12-20 11:19 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at de9142b7d (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try lab (1.0.56) in a real project, then git push origin lab:release. Optional: in Skill-Foundry apply patches-2026-12-20/skill-foundry/0001 (design-system 1.2.2, R6), record it fresh with node src/factory/live-evals.mjs design-system --run and the tokens-then-polish recipe, then push master.

## Notes from the last agent

1.0.56 complete on lab: lenses, Antigravity reminder, loop check, --check-first, short AGENTS.md, R3 skill list cache, R8 advisor (config.advisor off by default). Tests 281+20, audit 27. R6 not pushed: Skill-Foundry gates need a fresh live recording that cannot be made from the cloud.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
