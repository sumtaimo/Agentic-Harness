# Handoff

<!-- harness-handoff {"at":"2026-12-21T05:20:31.844Z","from":"cloud","to":"local","branch":"lab","head":"ec4f5dab5d388a68e5f1a486e2447e4447003cb2","host":"vm"} -->
Written 2026-12-21 05:20 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at ec4f5dab5 (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try lab (1.0.57) in a real project, then git push origin lab:release. Optional R6 in Skill-Foundry is unchanged (patches-2026-12-20/skill-foundry/).

## Notes from the last agent

1.0.57 on lab: done contract -> test traceability in verify and judge prompt, brief file list skips installed skill folders, doctor wording for a fresh git init. Tests 283+20, audit 27. Test prep skill context lives in a Claude Doc, not in the harness (owner's choice).

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
