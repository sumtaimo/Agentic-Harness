# Handoff

<!-- harness-handoff {"at":"2026-12-16T05:51:49.233Z","from":"cloud","to":"local","branch":"lab","head":"d444d0bd52ab277744ba476ad916c18a1bc3aad3","host":"vm"} -->
Written 2026-12-16 05:51 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at d444d0bd5 (2 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 3/4 step(s) done; next P4 "Owner: decide the version (1.0.53) and CHANGELOG entry, try plan.mjs in a real project, then release"

## Next step

Owner: try node .harness/plan.mjs in a real project (add a few steps, send a correction while the AI works, then handoff/pickup between cloud and local), then decide the version (1.0.53) and the CHANGELOG entry before release

## Notes from the last agent

This round on lab: plan.mjs + lib/plan.mjs, UserPromptSubmit hook (plan.mjs hook) merged by install.mjs, session start/status lines, package.json files whitelist proved by the packed-install audit check, dead code removed, docs/notes replaced by these memory files. npm test 262 + 20 pass, npm run audit 27/27. No version bump and no CHANGELOG entry yet: owner's decision. Ideas left in ROADMAP.md.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
