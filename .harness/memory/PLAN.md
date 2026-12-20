# Plan

Work the steps in order, one at a time. `[ ]` to do · `[>]` doing now · `[x]` done · `[-]` dropped.
Managed with `node .harness/plan.mjs` (hand edits are fine: keep the `- [ ] P1 …` shape).

## Steps

- [x] P1 Markdown workflow: PLAN.md, ROADMAP.md, HANDOFF.md (plan.mjs, prompt hook, session start, status, install, docs, tests)
- [x] P2 Smaller download: package.json files whitelist, proved by an install from the packed template in npm run audit
- [x] P3 Clean up: remove dead code, the BOM in hook-guard.mjs, and the old docs/notes handoff files
- [x] P4 Owner: try plan.mjs in a real project, then release 1.0.53 (version and CHANGELOG entry are on lab)
- [x] P5 Advisor orchestrator: options with a pick first (brief team-size pick, verify ADVISOR block), leads report assumptions, review findings filtered against the owner's ask; research-based role review (keep 8, add none)
- [x] P6 Simple mode for people who do not know how to code: plain goal, plain plan steps with what you will see, plain advisor options, roles behind the scenes; the full code pipeline still runs
- [x] P7 Compact commands: fewer, easier commands for everyone (one entry point with a few verbs), old names kept working; ask before removing any
- [x] P8 Auto commands: when the person works through an agentic tool, the AI picks and runs the right harness flow itself from their plain words (no command typing); typed commands stay; every safety check stays
- [x] P9 Controller-First gate path checks are case-sensitive (matters on Windows and macOS)
- [x] P10 dirtyGitFiles paths are repo-root relative when the project is a subfolder of a bigger git repository
- [x] P11 Done contract: before leads start, the reviewer agrees the acceptance criteria and how each is checked (published sprint-contract pattern, 2026-03)
- [x] P12 Strictness levels: let a project relax scaffolding steps a stronger model may not need, while scope, verify, charter and memory safety stay strict
- [x] P13 Big changes only: reviewer lenses in parallel (security, performance, tests), each read-only, merged by the orchestrator
- [x] P14 Antigravity and other editors: a prompt-time plan reminder like the Claude Code UserPromptSubmit hook, once their hook events allow it
- [x] P15 Fresh-install fixes: shorter next steps with /harness, no harness scaffolding in prompts and repo summary, doctor names a repository with no commit
- [x] P16 Research round: loop check, brief --check-first, leads told how they are judged (from 2026 harness write-ups)
- [x] P17 Shorter AGENTS.md (a ~100-line map pointing to docs and commands), waits on the owner's yes
- [x] P18 Skill Foundry: the registry refresh (npx, every 6 h) can add 10-60 s to brief on Windows; fix with the Skill Foundry maintainers
- [x] P19 Stronger-model advisor: a cheaper executor asks a stronger model only at hard decisions (published advisor strategy, 2026-04); needs config, so the owner decides

## Inbox

Captured while busy, not sorted yet. Sort each one: `node .harness/plan.mjs move N1 fix|idea|step`.
