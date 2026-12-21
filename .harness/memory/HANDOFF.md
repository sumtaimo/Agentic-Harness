# Handoff

<!-- harness-handoff {"at":"2026-12-21T11:56:37.824Z","from":"cloud","to":"local","branch":"lab","head":"66b5c6d23692da36a1410d36f2d2319bdb5ac3e5","host":"vm"} -->
Written 2026-12-21 11:56 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 66b5c6d23 (1 commit(s) NOT pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner decides: push 1.0.61 to lab (ask first); then whether to add the guard for Codex (.codex/hooks.json), Gemini CLI and Copilot CLI.

## Notes from the last agent

1.0.61 committed: skills found in every app's folder with 'read by'; guard asks on internal error. test 276+20, audit 27.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
