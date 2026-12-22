# Roadmap

Ideas for later. They are not in the plan until someone moves one: `node .harness/plan.mjs promote R1`.

## Ideas

- [x] R1 (2026-12-16) Strictness levels: let a project relax scaffolding steps a stronger model may not need, while scope, verify, charter and memory safety stay strict → P12
- [x] R2 (2026-12-16) Antigravity and other editors: a prompt-time plan reminder like the Claude Code UserPromptSubmit hook, once their hook events allow it → P14
- [x] R3 (2026-12-16) Skill Foundry: the registry refresh (npx, every 6 h) can add 10-60 s to brief on Windows; fix with the Skill Foundry maintainers → P18
- [x] R4 (2026-12-16) Controller-First gate path checks are case-sensitive (matters on Windows and macOS) → P9
- [x] R5 (2026-12-16) dirtyGitFiles paths are repo-root relative when the project is a subfolder of a bigger git repository → P10
- [x] R6 (2026-12-16) Skill Foundry design-system skill reading docs/foundation/ — dropped 2026-12-21: the owner removed Skill Foundry from the harness (1.0.59) and no longer maintains it; patches-2026-12-20/skill-foundry/ is not applied
- [x] R7 (2026-12-16) Done contract: before leads start, the reviewer agrees the acceptance criteria and how each is checked (published sprint-contract pattern, 2026-03) → P11
- [x] R8 (2026-12-16) Stronger-model advisor: a cheaper executor asks a stronger model only at hard decisions (published advisor strategy, 2026-04); needs config, so the owner decides → P19
- [x] R9 (2026-12-16) Big changes only: reviewer lenses in parallel (security, performance, tests), each read-only, merged by the orchestrator → P13
- [x] R10 (2026-12-20) Shorter AGENTS.md (a ~100-line map pointing to docs and commands), waits on the owner's yes → P17
- [ ] R11 (2026-12-22) Codex guard: Codex 0.173 lets a hook set onFailure: block so a guard that cannot start (node missing, timeout) blocks the step instead of letting it run; add it to .codex/hooks.json once a real Codex run shows older Codex versions accept the field (official hooks page does not document it yet, Dec 2026)
- [ ] R12 (2026-12-22) Harness canaries (arXiv 2612.30697): a planted, checkable instruction in worker prompts; a missing canary flags a worker that may have skipped instructions. Evidence is one model, small sample: revisit when more data exists
