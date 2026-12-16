# Handoff

<!-- harness-handoff {"at":"2026-12-16T06:45:45.559Z","from":"cloud","to":"local","branch":"lab","head":"55c776423d356ba110b143b067d9ecebb5107efb","host":"vm"} -->
Written 2026-12-16 06:45 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 55c776423 (pushed to origin/lab)
- Uncommitted changes (20), which the other side will NOT see until committed and pushed: claude/agents/lead-ba.md, .claude/agents/lead-dev.md, .claude/agents/lead-qa.md, .claude/agents/lead-ux.md, .claude/commands/harness/auto.md, .claude/commands/harness/feature.md, .claude/commands/harness/hunt.md, .claude/commands/harness/run.md, .harness/lib/governance.mjs, .harness/memory/PLAN.md, .harness/memory/ROADMAP.md, .harness/roles/po-architect.json, …
- Plan: 4/5 step(s) done; next P4 "Owner: try plan.mjs and the advisor in a real project, then release 1.0.54 (version and CHANGELOG entries are on lab)"

## Next step

Owner: try the advisor (brief pick, verify ADVISOR block) and plan.mjs in a real project, then release 1.0.54 with git push origin lab:release

## Notes from the last agent

Roles kept at 8 after research; open owner question: make BA and UX optional in new installs

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
