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
- [x] R11 (2026-12-22, done 1.0.71) Codex guard fails closed: unreadable call, missing lib file, crash -> exit 2; Codex's own onFailure: block is opt-in (--codex-on-failure block), doctor suggests it on Codex 0.173+. Older Codex handling of the field is still undocumented.
- [x] R13 (2026-12-22, done 1.0.73 as opt-in) Claude Code 2.1.295 onFailure: "block" on the guard via --guard-on-failure block (adds a 30 s timeout); doctor suggests it on 2.1.295+. Make it the default once a real project shows an older Claude Code still starts with the field. Cursor: see R14 (1.0.74 covers the Claude Code hooks Cursor already runs)
- [x] R12 (2026-12-22, done 1.0.72) Harness canaries (arXiv 2612.30697): per-lead check word in prompts, verify + reviewer flag a report without it (sign only); AGENTS.md app check word + doctor --canary. Revisit: count CANARY_MISSING against later failures in real projects before making it stronger
- [ ] R14 (2026-12-22) Cursor: 1.0.74 makes the guard work when Cursor runs the Claude Code hooks (Third-Party Imports, on by default), but a guard that cannot start still lets the step through there. A .cursor/hooks.json preToolUse entry with failClosed: true would close that; held back because a failClosed shell hook can lock every Shell call when Cursor cancels it (forum report, Sep 2026) and the two hook sources would both run. Needs one real Cursor session first
- [ ] R15 (2026-12-22) Effort default for the high tier: 1.0.75 lets a project write <alias>@xhigh; consider shipping it on the high tier once a real project shows the cost (benchmark: about 3.5x medium effort, biggest quality gain measured)
- [x] R16 (2026-12-23, done 1.0.77) Headless workers in a Go or Python project: roles allow only `Bash(npm test:*)` / `node`, so a background worker cannot run `go test` or `pytest` itself (the controller still runs the real check). Add the run's own check command to the worker's allowed tools when it has no shell metacharacters; found in the 1.0.76 smoke test
- [ ] R17 (2026-12-23) Claude Code 2.1.349 makes `git status`, `git diff` and `git log` ask first outside auto mode, so a lead or the reviewer may now stop for a prompt on a read-only git call. Watch a real session first; adding allow rules would undo a change made for safety
- [ ] R18 (2026-12-23) Monorepos keep test fixtures in nested `__tests__/` folders (a pnpm monorepo had 389 such files): they belong to `lead-dev`, so QA cannot add a fixture next to its test. A QA glob like `packages/**/__tests__/**/*.*` conflicts with the UX style globs under the current overlap rule; needs an ownership-precedence rule first
- [ ] R19 (2026-12-24) Codex compaction: Codex 0.129+ has PreCompact and PostCompact hooks, and PostCompact can return a systemMessage for the next turn. The 1.0.80 card could go there (hook-session.mjs --compact) once the hook input and output are checked in a real Codex session; the only source so far is a third-party write-up
- [ ] R20 (2026-12-24) Gemini CLI has an advisory PreCompress hook (project .gemini/settings.json). The harness ships no Gemini hooks yet; add the session note, guard and compaction card together if Gemini CLI users ask for it
- [ ] R21 (2026-12-24) Claude Code's hook docs say context a hook adds should read as facts, because orders written like system text can set off its prompt-injection defences. Many session-note lines are orders ("Ask the user…", "Do not start…"); reword them as facts once a real session shows a note being set aside
