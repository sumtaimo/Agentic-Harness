# Handoff

<!-- harness-handoff {"at":"2026-12-20T10:17:38.221Z","from":"cloud","to":"local","branch":"lab","head":"f8f0d2cffbf40aeaeb5a1b051f5e6a7373c268c5","host":"vm"} -->
Written 2026-12-20 10:17 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at f8f0d2cff (pushed to origin/lab)
- Uncommitted changes: none
- Plan: 15/16 step(s) done; now P4 "Owner: try plan.mjs in a real project, then release 1.0.53 (version and CHANGELOG entry are on lab)"

## Next step

Owner: answer whether to shorten AGENTS.md (R10); try lab 1.0.56 in a real project, then release with git push origin lab:release

## Notes from the last agent

1.0.56 on lab: review lenses (R9), Antigravity PreInvocation plan reminder (R2), first-install fixes, loop check, brief --check-first, leads told how they are judged. No config.json or charter.md change. Held: R8 (config), R3/R6 (Skill Foundry repo), R10 (owner's yes).

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
