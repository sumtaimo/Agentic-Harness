# Handoff

<!-- harness-handoff {"at":"2026-12-22T11:56:12.218Z","from":"cloud","to":"local","branch":"lab","head":"9f16df1176bda686da8529f97d8be28ae4ac7c60","host":"vm","plan":{"done":19,"total":19,"current":null,"currentTitle":""}} -->
Written 2026-12-22 11:56 (UTC+00:00) by the cloud agent, for the local agent. Replaced by the next handoff (git keeps the old ones).

## Where things are

- Branch: lab at 9f16df117 (pushed to origin/lab)
- Uncommitted changes: none
- Plan: 19/19 step(s) done

## Next step

Owner: try 1.0.71-1.0.73 in a real project: node .harness/doctor.mjs --canary (which AI apps load AGENTS.md), one editor run (does each lead's report start with its hc- check word?), and in Codex/Claude Code the --guard-on-failure block flag; then release

## Notes from the last agent

1.0.71 Codex guard fails closed (unreadable call, missing lib, crash -> exit 2) + opt-in --codex-on-failure; 1.0.72 canaries (lead check word, AGENTS.md check word, doctor --canary); 1.0.73 opt-in --guard-on-failure for Claude Code. test 292+20, audit 27. None tried in a real project or a real Codex/Gemini CLI.

## Who does what

- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person's own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).
- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.
- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).
- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.
