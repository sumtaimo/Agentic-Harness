# Handoff

<!-- harness-handoff {"at":"2026-12-16T08:29:39.290Z","from":"cloud","to":"local","branch":"lab","head":"8a48ee8c2b09db4d719e5d423d96be907710a7de","host":"vm"} -->
Written 2026-12-16 08:29 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 8a48ee8c2 (no upstream: nothing is pushed)
- Uncommitted changes: none
- Plan: 11/12 step(s) done; now P4 "Owner: try plan.mjs in a real project, then release 1.0.53 (version and CHANGELOG entry are on lab)"

## Next step

Owner: try lab 1.0.55 in a real project (for example d:\drm: a done contract with contract --prompt, and strictness in config.json if wanted), then release with git push origin lab:release

## Notes from the last agent

R4, R5, R7, R1 done on lab; strictness is an optional config.json key (not added to the shipped config)

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
