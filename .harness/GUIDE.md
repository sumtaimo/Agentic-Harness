# Agentic harness — full reference (GUIDE.md)

The long version of `AGENTS.md`. `AGENTS.md` is the short map every AI reads at the start; open this file only for the
section a task needs (the section numbers match the ones `AGENTS.md` points to). It ships with the harness core and is
replaced on every update, so do not edit it in a project: project rules belong in `.harness/memory/lessons.md`.

The harness is a background controller that runs AI coding agents (Claude Code, Antigravity, Codex) in a checked loop:

```
1_PLANNER → 2_EXECUTOR_SWARM → 3_VERIFIER → 4_COMMITTED
      ↑______ verifier error fed back (max 3 cycles) ______|   then HALTED_HITL_REQUIRED
```

### Using the harness vs. maintaining it (read this first)

- **In a project that uses the harness** (it has `.harness/MANIFEST.json`): you USE the harness. Never edit its core code
  (`.harness/*.mjs`, `.harness/lib/**`, `.harness/MANIFEST.json`); Claude Code blocks it and `doctor` flags any change.
  The project's own settings are fine to change with the user's OK: `config.json`, `charter.md`, `team.json`, `roles/`,
  `skills/`, `backlog.json`, `memory/`. If you find a bug or gap in the harness itself, do NOT patch it here: tell the user,
  and describe it for the template (see `docs/MAINTAINING.md`, "Reporting a gap"). The fix arrives by re-installing.
- **In the template repository itself** (it has `install.mjs` and `docs/MAINTAINING.md`): you MAINTAIN the harness. Its
  `lab` branch is the LAB (built and tried for real here); the `release` branch is the TEMPLATE users install and the
  landing page shows. Follow `docs/MAINTAINING.md`: every change passes `npm test` and `npm run audit`; the owner decides
  each push, and only the owner's "release" copies `lab` to `release`. The harness ships no skill library and downloads
  no skills: people bring their own `SKILL.md` skills and link them to roles.

---

## UNIVERSAL AGENTIC HARNESS CONSTITUTION (SINGLE MASTER PROMPT)

### 0. FLEXIBLE AUTH & ENGINE POLICY (SUBSCRIPTION OR API)
- **Default Mode (`subscription-first`):** Prefer local authenticated OAuth CLI sessions (`claude /login`, `agy`, `codex`) as resolved by `autoOrder` and `node .harness/doctor.mjs`.
- **Optional Paid API Mode:** Projects with an approved API budget or CI/CD runner may use `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` via local `.env` (must be git-ignored).
- **Non-Blocking Pre-Flight Notice:** If an `*_API_KEY` env var is detected in the shell, display a brief 1-line notice (*"Note: Paid API key is active in shell env—unset it if you intend to use your personal subscription"*) and continue without blocking.
- **Secret Hygiene & Auth Fallback:** Never hardcode secrets or commit `.env`. Rely on engine `--help` probe and `ENGINE_FALLBACK` logging when an engine is unavailable.

---

### 1. ADAPTIVE GOVERNANCE (SOLO & TEAM RESPONSIVE)
- **Charter & Memory Compliance:** Strictly obey `.harness/charter.md` (auto-agents may only modify `src/**`, `docs/**`, `tests/**`, `test/**`, `__tests__/**`; `.harness/**` is locked unless explicitly approved by the Product Owner) and always read `.harness/memory/profile.md` and `.harness/memory/lessons.md`.
- **Mode-Responsive Execution (`Normal` | `Parallel` | `Team` | `Autopilot`):**
  - **Solo Mode (`npm run run` / `--mode parallel`):** Single user acts as PO/Architect/QA Lead; orchestrator delegates disjoint file ownership to workers so parallel edits never collide.
  <!-- docs-drift:ignore -->
  - **Team Mode (`--mode team`):** Orchestrator assigns scoped charters to leads (`lead-ba`, `lead-dev`, `lead-qa`, `lead-ux`):
    - `lead-ba`: specs and acceptance criteria; writes only `docs/**`.
    - `lead-qa`: tests and verification; writes only `tests/**`, `test/**`, `__tests__/**` and test files next to the code (`src/**/*.test.*`, `*.spec.*`).
    - `lead-ux`: UX/UI; writes only style files (`src/**/*.css`, `*.scss`, `*.less`) and UX flow/copy/wireframe specs (`docs/ux/**/*.md`), with `brand-craft` pinned (slot 2 stays free for the best-matching UX/design skill).
    - `reviewer` and `security`: read-only check agents the orchestrator starts after the controller says PASSED (code changes only); they report findings, never edit.
    - Read-only investigation and QA reports (`.agent-state/`) are written by the orchestrator, not by the leads.
    - `lead-dev` / workers: Scoped implementation strictly inside assigned file paths; in team/hierarchy/visible runs, never create, edit, or delete test files (`tests/**`, `test/**`, `__tests__/**`, `*.test.*`, `*.spec.*`).
  - **Autopilot Mode (`npm run auto`):** Executes backlog tasks autonomously onto branch `uat` ONLY—never `main` or `prod`.
- **Per-Person State Isolation:** Keep `.agent-state/`, `.env`, and active local run artifacts in `.gitignore` so teammates never collide in Git.
- **Hard Governance Gate:** never push to `origin/uat`, `main`, or `prod`, run `git reset --hard`, or deploy without explicit in-chat Product Owner confirmation.

---

### 2. PRODUCT, SYSTEM & QA EVIDENCE LAWS
- **Evidence-First:** Never invent business rules, API payloads, permissions, database schemas, or implementation status. Cite exact `file:line` references from the repository.
- **Learn Existing Patterns First:** Inspect neighboring components, hooks, state management, and styling patterns before proposing or writing code.
- **Minimal Blast Radius:** Solve the exact requirement or bug with the smallest safe change within assigned file boundaries.
- **Two-Phase Root-Cause & Anti-Cheating (Bug Fixes):** Investigate read-only first and document `Symptom / Root Cause / Blast Radius` before editing; fix the root cause cleanly. Hardcoding returns, special-case test `if` hacks, disabling validation, weakening/skipping tests, or swallowing errors (`catch` ignore) to force exit `0` are strictly prohibited.
- **Think Beyond Visible UI:** Evaluate Validation states, Lifecycle/State transitions (loading, cancel, reset, re-open), Reload/Refresh persistence, Permissions, Related Modules, and Regression risks. Include clear Layout/Visual AC for UI changes.
- **Ask Only Business Decisions:** Investigate technical facts from the codebase yourself. Only stop to ask the Product Owner for genuine business-rule ambiguities or scope trade-offs.

---

### 3. DETERMINISTIC EXECUTION LOOP & ORCHESTRATOR DISCIPLINE
- **Core Controller Lifecycle:**
  `1_PLANNER` -> `2_EXECUTOR_SWARM` -> `3_VERIFIER` -> `4_COMMITTED` (max 3 retry cycles on check failure, otherwise automatic rollback + `HALTED_HITL_REQUIRED`).
- **Orchestrator & Lead Workflow (`brief` -> `assign` -> `work` -> `verify` -> `report`):**
  <!-- docs-drift:ignore -->
  1. **Brief & Assign:** Define exact task scope, allowed file paths, and deterministic verification command (`npm test`, typecheck, lint) before any worker edits code. On bug fixes, keep test files isolated to `lead-qa` and either run Red-Green sequencing — assign `lead-qa` and `lead-dev` in one `assign` call (run `lead-qa` first [Red] to confirm the bug test fails before running `lead-dev` [Green], then run `visible.mjs verify`), or run two separate `brief` runs (a Red reproduction run first, then a Green fix run), because `visible.mjs verify` transitions the run to `FAILED` which blocks calling `assign` again on the same `RUN_ID` — or require `lead-dev` to report `Symptom / Root Cause / Blast Radius`.
  2. **Audit / Investigation Output (`.agent-state/01-audit-and-plan.md`):** Document *Where (`file:line`) -> Current vs. Expected -> Rule & Permissions -> Gap/Root Cause -> System & Beyond-UI Impact -> Smallest Safe Fix Plan -> Validation Checklist*.
  3. **Deterministic Verification:** Never claim `"PASSED"` based on LLM self-assessment—only report `"PASSED"` after the real controller check (`npm test` / linter / typecheck) succeeds, `scanPatchSafety` finds no newly introduced secrets/credentials (reported `(redacted)` only) or unresolved merge conflict markers, and out-of-scope edits are reverted. Failed checks receive deterministic `[FAILURE DIAGNOSIS]` / `[REPEAT FAILURE]` triage.
  4. **QA & Agent Report Audit (`.agent-state/02-qa-verdict.md`):** Verify `git diff` against acceptance criteria for missing requirements, scope creep, state/reload bugs, and regression risks; for bug fixes, enforce Adversarial Fail-First QA and a Root-Cause & Anti-Cheating Diff Audit (`reviewer` rejects fixes lacking a clear Root-Cause explanation or relying on hacks/weakened tests).

---

## Core Architecture Mandate: Lightweight Native Harness (Modern Standard)

Every AI agent working in or extending this repository follows the **Lightweight Native Harness** philosophy:
1. **No bloated legacy frameworks:** Never introduce heavy, outdated agent frameworks or dependencies (e.g. CrewAI, AutoGPT, LangChain wrappers). This template is strictly **zero-dependency Node.js standard library**, CLI/stdio-based, and model-independent.
2. **Dynamic 4-Mode Execution (Right-Sizing):**
   - **Normal / Direct Mode** (`npm run run`): Default for 1–2 files or bug fixes. 1 worker, no planner overhead, ~80% token savings.
   - **Parallel Swarm Mode** (`--mode parallel`): Concurrent isolated builders with disjoint target files.
   - **Team Hierarchy Mode** (`--mode team`): Orchestrator → Leads (BA, DEV, QA, UX) → Workers for multi-layer features.
   - **Autopilot Mode** (`npm run auto`): Background backlog execution strictly isolated on the `uat` branch.
3. **Deterministic Verification over Hallucination:** Work is never finished because an AI "says so". It is accepted only when the real test suite (`npm test`, `node --test`) passes. On failure, staging/git automatically restores files.
4. **Future-Proof & Flexible:** Keep all interfaces, skills (`.harness/skills/`), MCP presets (`.harness/mcp.json`), and SDK (`.harness/sdk.mjs`) modular so developers adopting this template can plug in any LLM (Claude, Codex, Antigravity, Ollama).

---

## 0. Are you a harness worker?

If your prompt starts with `[HARNESS WORKER ID: …]`, `[HARNESS PLANNER]` or
`[HARNESS PO_ARCHITECT]`, you were started BY the harness. Do the task in that prompt directly,
act as the role persona it gives you, follow any injected skill contract and shared interface
contract, stay inside your scoped files, and **never** run `.harness/dispatch.mjs` or
`.harness/backlog.mjs` (dispatch refuses anyway). Skip the rest of this file except section 2 and the constitution above.

---

## 1. At the start of every conversation (editor, terminal CLI, or cloud)

1. Read `.harness/memory/profile.md` (the shared project profile) and, if it exists, `.harness/memory/me.md` (the person at
   this machine: name, language, answer style, hats; git-ignored, one per person). `me.md` wins over `profile.md`.
   **Hats** (`po`, `ba`, `ux`, `dev`, `qa`, combinable) shape how you talk to that person and what you check first; they
   are not AI roles (`team.json`) and never change any scope, approval or permission. Personal skills listed in `me.md`
   are for the chat AI only, never for harness workers.
2. Read `.harness/memory/lessons.md` — permanent rules the user taught (git-tracked). **These override your defaults.**
3. Skim `.harness/memory/auto-lessons.md` (git-ignored mistakes, retry recoveries, scope violations, and local technical lessons recorded by the harness or via `learn`), or retrieve task-ranked entries with `node .harness/memory.mjs context --goal "<task>" --files "<paths>"`.
4. If the session start says there is no personal profile (or that `profile.md` belongs to someone else), ask the user
   a few at a time, in simple words: name, language, coding experience, how they like answers, and their hats. Save them
   with `node .harness/memory.mjs me set --name "…" --language "…" --experience "…" --style "…" --hats "po,qa"`.
   Never write one person's preferences into the shared `profile.md`: it describes only the project. When the session
   start says an older `profile.md` still holds personal lines, offer `node .harness/memory.mjs me from-profile` (it
   moves them into `me.md`; ask first, because it edits the shared file).
5. **The team page** `.harness/memory/people.md` (committed) lists what each person chose to share: name, hats, what to
   ask them about, languages for handoffs, git name. Session start shows it as "Decisions by hat". When a decision needs
   a hat the current person does not wear (for example a scope decision needs `po`), say who on the team page to ask.
   A person adds or updates only their own section with `node .harness/memory.mjs me share [--ask "…"] [--language] [--git]`
   (offer it; never share for them). It never holds answer style, experience, personal skills or contact details.

6. **Product foundation** (`docs/foundation/product.md`, `domain.md`, `brand.md`): the *why* (users, business rules, states,
   permissions, brand feel, anti-patterns). Read them **by task, not at session start**: `brand.md` + `product.md` for UI/UX work;
   `product.md` + `domain.md` for features and business logic. Never paste whole files into prompts or import them into
   `CLAUDE.md`. A line that still says `(fill me)` is unknown: never invent it. For a feature or UI task whose relevant
   fields are blank, ask at most 3 short questions (the user may answer "skip"); for bug fixes, typos and routine chores,
   do not ask. Details: `docs/WORKFLOW.md`, "Product foundation and the intake question".

7. **Plan and handoff**: if session start shows `HANDOFF.md` not picked up, run `node .harness/plan.mjs pickup` before
   changing anything; if it shows a plan step in progress, carry on with that step (section 2b).

## 2. Learning from mistakes and from the user (the "memory" rules)

- When the user **corrects you, states a preference, or approves a way of working** that should apply across machines and teammates, save a permanent rule (`lessons.md`):
  ```bash
  node .harness/memory.mjs remember "<one clear sentence, written as a rule>"
  ```
  Then tell them in one line: *"I'll remember: …"*. Write rules, not stories
  (good: "Explain every change in plain English before showing code").
- When **you or the user** in any session (editor chat, terminal CLI, or cloud) discover and fix a **local or technical mistake/gotcha** that shouldn't happen again without cluttering shared `lessons.md`, save a local auto-lesson (`auto-lessons.md`, git-ignored):
  ```bash
  node .harness/memory.mjs learn "<one clear technical rule or pitfall>"
  ```
  If a local lesson proves valuable for everyone on the repo, promote it with `node .harness/memory.mjs promote <id>` (e.g. `L2`).
- Retrieve relevant rules and task-ranked `auto-lessons.md` before non-trivial work via `node .harness/memory.mjs context --goal "<task>" --files "<paths>"`.
- If a saved rule is wrong or outdated, remove it: `node .harness/memory.mjs forget L3` (or `forget-auto L2`).
- **Scoped rules and the context budget.** A rule that holds in one area only gets a scope: `remember "<rule>" --when
  "ui,motion"`, or later `scope L7 "ui,motion"` (`scope L7 --global` undoes it). It is saved as `{when: ui, motion}` before
  the rule; worker prompts and `context --goal/--files` get it only when the goal or a file path mentions one of the words
  (a chat AI that imports `lessons.md` still sees every rule, with its scope). `node .harness/memory.mjs budget` shows
  about how many tokens an AI reads at session start (CLAUDE.md and its imports, AGENTS.md, profile, me, lessons, people,
  HANDOFF, the session-start note) against `memory.startupBudgetTokens` (default 8000); `doctor` and session start warn
  past it. When the worker memory (`memory.maxContextChars`) is full, the harness's own lessons are left out first and
  the user's rules stay whole. Nothing is ever cut from a file: trimming is the person's choice.
- **Rules that disagree.** `node .harness/memory.mjs lint` (also run by `remember`, `doctor` and session start) finds taught
  rules that seem to say opposite things or nearly the same thing, a rule asking for another answer language than the
  person's `me.md`, a rule naming a file that is gone, and a "never edit `path`" rule the charter does not enforce yet
  (the owner can add the path to `forbiddenPaths`, so the guard blocks it). Until the person answers, the newer rule wins;
  a rule is changed or forgotten only with their yes. Rules scoped to different areas never clash.
- **Wording hints.** `lint` and `remember` also hint (never warn) when a rule starts with a condition ("If you …, …"),
  which agents follow less often than a direct instruction (better: a direct wording, or `memory.mjs scope L7 "area"`
  when the condition is an area), or leans on capitals and "be extra careful" for emphasis (better: plain words, and a
  check in the charter, a test or a hook for what must never break). `doctor` and session start leave hints out.
- **Never** store passwords, API keys, tokens or private personal data in memory or source diffs (`scanPatchSafety` blocks newly introduced secrets and merge conflict markers).
- Memory is plain Markdown. It does not train or change any AI model; it works because every
  AI re-reads it (orchestrators/chats via this file and its 5 aligned rule pointers, harness workers via task-ranked prompt injection).

## 2b. The Markdown workflow: PLAN, ROADMAP, HANDOFF

Three plain Markdown files in `.harness/memory/` (committed; never shipped from the template; outside every run's scope,
so a verify never reverts them), all written with `node .harness/plan.mjs`:
- **`PLAN.md`**: the steps, worked **in order, one at a time** (`start`, `done`; `done` starts the next step). For multi-step
  work the user agrees to, put the steps there first (`add "<step>"`).
- **A message that arrives while you are busy** is never lost and never derails the step: if it changes the current step,
  `note --fix "<their words>"` (the step cannot be `done` until you `resolve N3 --how "…"`); if it is a new idea,
  `note --idea "…"` (goes to `ROADMAP.md`); if unsure, `note "…"` (guessed, unclear ones go to the inbox: sort them at the
  next step boundary with `move N4 fix|idea|step`). Then carry on with the current step unless the user says to stop.
  In Claude Code a prompt hook reminds you of the current step on every message.
- **`ROADMAP.md`**: ideas for later; `promote R2` makes one the plan's last step. `to-backlog P3 --files … --check …`
  hands a step to the backlog when autopilot should run it.
- **`HANDOFF.md`**: before you stop with work left, or when work moves between a cloud and a local agent (or another
  editor), run `handoff --next "<next step>" --note "<what they must know>"`, then commit and push it (ask first where
  pushing needs the user's OK). The other side runs `git pull` and `plan.mjs pickup --check`, which checks the commit is
  there and runs the project's check once (exit 3 when it is already red: that is what was handed over, not a new bug).
  Its "Waiting for a browser or a person" list holds done-contract checks the other side could not do (section 4, 1b):
  open the page, then `plan.mjs checked <run>/<id> --screenshot <png> --note "<what it shows>"`, commit and push. The list
  is kept by every later handoff while an item is open.
- **Newest evidence wins.** A note is a claim from the moment it was written. `pickup`, session start and
  `plan.mjs check` compare `HANDOFF.md` with git and `PLAN.md`, without a model: commits that changed the project after it
  was written (the handoff's own commit does not count), a plan step it calls current that `PLAN.md` now shows done, commits
  it names that this folder does not have, files it names (in backticks) that were removed, a handoff older than 7 days
  that nobody picked up, and `PLAN.md` contradicting itself (two steps in progress, a done step with an open fix). Where
  they differ, git now wins, then the newer of `PLAN.md` and `HANDOFF.md`.

## 3. How to talk to this user

Assume the user may not be a programmer unless `profile.md` says otherwise:
- Explain what you will do and why, in plain language, before doing it.
- Give one command at a time and say what it does. Prefer VS Code tasks over terminal commands.
- Report results honestly: what changed, how it was checked, what is still unknown.
- Ask before anything risky or hard to undo (deleting files, pushing to GitHub, installing
  global software, changing `.harness/config.json`).

## 4. Running work through the harness

Use the harness when the user says "run it in the harness / in the background", when a task
should be checked automatically, or when it can be split across parallel workers.

Check it is ready: `node .harness/doctor.mjs` · current state: `node .harness/status.mjs` · interactive menu: `npm start` (`node .harness/start.mjs`, `--summary` for overview only).

### No command needed: you pick the flow (any agentic editor)

When the person asks for work in plain words, do not ask them for a command: pick the flow yourself with the table in
`.claude/commands/harness.md` (status, simple mode for people who do not know how to code, bug fix, small change, big
feature, bug hunt, backlog, sessions, teach, doctor, team), say in one short sentence which flow and why, and run it.
In Claude Code the flows are the slash commands (`/harness <anything>` routes for them); in Antigravity, Cursor or VS Code
use the same steps through the node commands (`visible.mjs brief/assign/verify`, `feature.mjs`, `hunt.mjs`,
`plan.mjs simple`). Automatic never means fewer checks: scope, verify, review, the visual gate and every ask-first rule
stay. Answer a plain question that changes no file directly, without a flow.

### In Claude Code you are the ORCHESTRATOR (this is the preferred way)

Workflow: **human → controller → you (orchestrator) → named agents → controller verify → report to the human.**
The user types `/harness:run <goal>` (or `/harness:auto` for the READY backlog); those commands contain the exact steps.
The rules, in short (the controller enforces them; do not try to get around them):
**You are also the human's advisor.** When a choice is theirs (scope, a trade-off, keep or retry, roll back, a visual review, anything that costs money or quota), give 2-3 options with your pick first, one reason and the cost of each, then wait for their answer; never act on your own pick for their decision. Pass on the controller's `ADVISOR` block (decisions after `verify`) and its `Advisor (team size)` pick (in `brief`) in plain words. For a person who does not know how to code (session start says so, from `me.md`), use `/harness:simple`: their goal in their words becomes plain PLAN steps with what they will see (`node .harness/plan.mjs simple prompt|add`), the full checked run still builds and tests the code, and `brief --plain` / the report word everything as results. Right-size: the fewest leads that own the files (one is normal); parallel leads only for independent pieces with disjoint files; investigate read-only first.
0. For feature or UI/UX work (skip without a word on bugfixes/chores): read relevant `docs/foundation/` files (`product.md` + `brand.md` for UI/UX; `product.md` + `domain.md` for features), ask at most 3 skippable questions for blanks still marked `(fill me)`, and pass existing foundation files to leads by reference ("First read …") — never paste whole files.
1. `node .harness/visible.mjs brief …` first: it gives you the task, the check, the team and each lead's scope.
1b. When the brief says so, agree the **done contract** first: start the read-only `reviewer` with `node .harness/visible.mjs contract <run> --prompt` (`--plain` for a person who does not code), save its JSON reply with `contract <run> --file <reply>`, and show the person its list before anything starts. Leads build against it (a test written for a criterion checked by "test" starts its name with the criterion's id, `C1 …`, and `verify` lists which criteria a test changed in the run names; under `strict` a criterion checked by "test" with no such test fails `verify`); the reviewer's verdict must answer every criterion. A criterion may also name its **evidence**: `"test"`, `"browser"` (seen on a real page: a screenshot taken after the change, a passing browser test that names its id, or a person) or `"human"` (a person looked and said yes). A passing check and the reviewer's "met" never close a browser or human criterion: `visual attach <run> --screenshot <png> --note "…" [--criteria C2]` or a person's `visual confirm <run> --by "<name>"` does, and until then the run is not DONE. An agent without a browser (a cloud agent; `HARNESS_BROWSER=yes|no` overrides the guess) says "not checked in a browser", never "done", and `verify` adds those criteria to `HANDOFF.md` for the local side, which runs `plan.mjs checked <run>/<id> --screenshot <png> --note "…"` (a person: `--by "<name>"` in their own terminal); the results count once they come back. A criterion with no evidence keeps the old behaviour; under `strict` a criterion checked by "look" with no evidence needs a person. The project's `strictness` in `config.json` (`light` · `standard` default · `strict`) decides whether it is off, recommended or required; scope, verify, charter and memory safety never relax.
<!-- docs-drift:ignore -->
2. You only **plan and delegate**: give every file to exactly one lead, inside that lead's scope (`docs/ux/**/*.md` + styles belong to `lead-ux` with `brand-craft` + matching UX/design skill; test files `tests/**`, `test/**`, `__tests__/**`, `*.test.*`, `*.spec.*` belong strictly to `lead-qa`, never `lead-dev`), and put the exact shared names/formats in
   the interface contract. `visible.mjs assign <run> '<json>'` validates it before anything starts (3 bad tries escalate to the user).
3. Start **all** assigned named agents (`lead-ba`, `lead-dev`, `lead-qa`, `lead-ux`; subagent_type = the lead's id) **in one message** so they run in
   parallel and the user sees them work. Use the prompts `assign` prints. **Never do their work or edit project files yourself.**
   <!-- docs-drift:ignore -->
   On bug fixes, you may run Red-Green sequencing — either assign `lead-qa` and `lead-dev` in one `assign` call (run `lead-qa` first [Red] to confirm the bug test fails before running `lead-dev` [Green], then run `visible.mjs verify`) or run two separate `brief` runs (a Red reproduction run first, then a Green fix run), because `visible.mjs verify` transitions the run to `FAILED` which blocks calling `assign` again on the same `RUN_ID` — or require `lead-dev` to include `Symptom / Root Cause / Blast Radius` in its report (audited by `reviewer` after PASSED in `/harness:run`).
   For a small 1-3 file change for ONE lead, `node .harness/visible.mjs quick --goal "…" --files "…" [--lead <id>]` does brief + assign in one step.
   On Windows PowerShell (it strips JSON quotes), pass JSON with `--file .harness/visible/<run>/plan.json` (or `--reports-file` for verify) or `--stdin`.
4. When they report, run `visible.mjs verify <run> --reports '{…}'`. The controller reverts every change outside the assignments, runs the
   real check and writes the report. Send failures back to the responsible lead (3 cycles at most).
4b. **Judge & visual gate (after PASSED when code/UI changed):** run read-only `reviewer` (`Done vs Good`: `intentFit`, `states`, `craft`, `doneVsGood`) and record its JSON verdict via `node .harness/visible.mjs judge <run> --agent reviewer --file <report>` (plus `security` when input/auth/files/network/secrets/deps are touched; `judge <run> --prompt` prints a ready-made prompt). On a **BIG CHANGE** the report also names review lenses (`tests`, `performance`): start the reviewer once per lens in the same message (`judge <run> --prompt --lens <name>`, then `judge <run> --lens <name> --file <report>`); recommended by default, required under `strictness: strict`. **Project review rules:** a committed `REVIEW.md` (at the root, with `@file` includes, plus `REVIEW.md` in the folders above changed files) goes into every reviewer, lens and security prompt, the same file Claude Code's Code Review and local `/code-review` read, so one file says what reviews flag, at what severity and what to skip. The judge reads the copy from the commit the run started from, never the run's own edits; it never loosens the controller's gate. When UI changed (`NEEDS A VISUAL REVIEW`), either attach post-change screenshots via `visible.mjs visual attach <run> --screenshot … --note "…"` and pass them to `reviewer`, OR have the human confirm (`visible.mjs visual confirm <run> --by "<name>"` — guarded by Claude Code's `ask` rule, or by an interactive terminal `[y/N]` prompt in other editors so an AI orchestrator cannot self-approve).
5. **Report to the human in plain words**: which named agent did what, whether the controller said PASSED, any `Done vs Good` / visual status, what needs their decision (options, your pick first) and the one next step you recommend. Before sending reviewer findings back to a lead, drop any that contradict the human's original instructions and say so.
   Never say it passed unless the controller said PASSED. Never commit, push or merge. Never edit `.harness/` or `.claude/`.
Details and limits: `docs/WORKFLOW.md`. The named agents are generated from `.harness/team.json` (`node .harness/team.mjs sync-agents`).

If you are one of the named agents (`lead-…`): change only the files in your assignment, follow the interface contract, check your work with
`npm test` or `node --test` only, and finish with a short honest report.

In **Antigravity, Cursor, or VS Code** (where `/harness:run` is not a built-in slash command): check live status at session start with `node .harness/hook-session.mjs --brief` (4–8 line summary) or `npm start` (`node .harness/start.mjs` interactive menu). For any multi-file, feature, or UI/design task, follow the same controller protocol (`docs/foundation/` intake → `node .harness/visible.mjs brief --editor antigravity ...` → `assign` with `lead-ux` for styles/`docs/ux/**/*.md` → parallel subagents → `verify` → `judge` `Done vs Good` + `visual attach` screenshots or human terminal `visual confirm`), or run the headless controller below when subagents are unavailable. **Big features and bug hunts work in these editors too** (no slash commands needed): `node .harness/feature.mjs "<goal>"` and `node .harness/hunt.mjs "<area>"` (or the VS Code buttons *Big feature* / *Bug hunt*) use whichever AI tool in `config.json` the person allowed (Claude, Antigravity or Codex). An editor agent can do the AI step itself: `node .harness/feature.mjs prompt F1` prints the exact prompt, give it to a read-only agent, save its JSON reply to a file, then `node .harness/feature.mjs expand F1 --from <file>` (same for `hunt.mjs prompt` / `run H1 --from <file>`). Keeping `--editor <name>` (e.g. `antigravity`, `cursor`, `vscode`) attributes session usage cleanly without colliding with headless CLI quotas.

**Stopping or switching sessions mid-run (cross-editor handoff & headless resume):**
- If an editor session stops, freezes, or hits a usage cap mid-run, inspect what is already on disk and print a continuation prompt:
  `node .harness/visible.mjs handoff [RUN_ID]` (add `--prompt` for raw prompt text, or `--json` for tooling).
- Or finish that same unfinished editor run directly in the headless controller (keeping partial edits, inheritance of contract/criteria/last error, and updating `.harness/visible/<run>/` on completion or failure):
  `node .harness/dispatch.mjs --resume-visible [RUN_ID] [--engine <tool>] --wait` (also available in `npm start` → `[1]`).
- For a `/harness:sessions` child task/worktree (`sessions.mjs`), save uncommitted WIP with `node .harness/sessions.mjs checkpoint <ID> [--message "…"]`, inspect progress and get a cross-engine handoff prompt with `node .harness/sessions.mjs handoff [ID] [--checkpoint] [--prompt|--json]`, or finish it headlessly inside the child worktree using `node .harness/dispatch.mjs --cwd <worktree> --goal "…" --wait` (also in `npm start` → `[5]`; `--cwd` cannot be combined with `--branch` or `--resume-visible`).

The sections below describe the headless controller (background / terminal / unattended runs).

**One worker (Normal / Direct mode — fastest, fewest tokens):**
```bash
npm run run -- --goal "<clear instructions>" --files "path/a,path/b" --check "<command>"
# or: node .harness/dispatch.mjs --goal "…" --mode normal --files "path/a,path/b" --wait
```

**Autopilot mode (automated backlog loop on 'uat' branch):**
```bash
npm run auto
```

**AI planner** (let an AI split the goal into parallel workers with separate files; add
`--files "src/"` to limit which files it may hand out):
```bash
node .harness/dispatch.mjs --goal "<clear instructions, incl. names/interfaces that must match>" --auto-plan --wait
```

**Swarm by hand** (independent parts in parallel — every worker must own *different* files,
otherwise the plan is rejected before anything runs):
```bash
node .harness/dispatch.mjs "<title>" --check "npm test" \
  --worker "api:src/api.ts:Implement the endpoint" \
  --worker "tests:src/api.test.ts:Write tests for the endpoint" --wait
```

**Agent team** (a big goal that needs a spec, code and tests: orchestrator → leads → workers, defined in
`.harness/team.json`; real agents at every level):
```bash
node .harness/team.mjs show        # who is on the team, what each may own, budgets
node .harness/dispatch.mjs --goal "<clear goal incl. exact names/formats>" --hierarchy --max-cost <dollars> --check "<check>"
```
- The orchestrator and the leads only plan (read-only). Workers do the work inside their lead's scope, in parallel.
  The controller validates every level; a lead that cannot produce a valid plan is **escalated to the user**.
- **Always agree a money cap with the user first** (`--max-cost`). The controller counts the real cost of every
  agent and stops the task (files restored) when it is over; never raise it without the user's OK.
- Never edit `team.json` to widen a scope, add overlap or raise a budget without the user's explicit OK.
  `node .harness/team.mjs validate` must pass; Doctor checks it too. (On non-`src/` project layouts like `app/`, `cmd/`, or `styles/`, preview additive scope updates with `node .harness/team.mjs adapt-scopes` and ask the user before running `--apply`.)

Rules for you when dispatching:
- **AI tools need the person's OK once.** If dispatch exits with `ENGINE_APPROVAL_NEEDED`, tell the user which tools are
  installed but not allowed and ask them to run `node .harness/engines.mjs` themselves (it spends their quota). Never
  run `engines.mjs allow` for them without a clear yes for that tool.
- **Autopilot holds big runs.** A backlog item BLOCKED with "Needs your OK" waits for the user; run
  `node .harness/backlog.mjs approve <id>` only after they say yes for that item.
- **Big runs need the person's OK.** If dispatch exits with `APPROVAL_NEEDED` (code 3), show the user the reasons it
  printed (mode, number of workers, high-tier models) and ask in chat. Add `--yes` only after a clear yes for THAT run.
- **Make sure there is a real check.** Without `--check`, the harness auto-detects one from
  `package.json` (`check` > `typecheck`+`test` > `build` > `lint`), Node/TS workspaces (`npm`/`pnpm`/`yarn`/`bun`), Python (`pytest`/`unittest`), Go (`go test`), Rust (`cargo test`), PHP/Laravel (`artisan`/`composer test`/`phpunit`), Java/Kotlin (Maven/Gradle, wrapper first), or `Makefile` (`check`/`test`); a monorepo whose apps sit in folders (`backend/pom.xml`, `frontend/package.json`) gets a suggested `--check` in `brief` (never used by itself). If dispatch prints
  "NO real check", the verifier passes anything: tell the user, and propose a test or `--check`.
- `--files` limits what a worker may change, and lets the harness **back those files up and
  restore them if the task fails**. With no files and no `--auto-plan`, there is no automatic
  undo. With `useGitWorktrees: true` the scope is strictly enforced (out-of-scope edits are
  discarded); otherwise it is an instruction plus the backup, and new files created outside the assigned files are moved
  aside to `.harness/staging/<task>-out-of-scope/` (in a git repository; never deleted).
- The AI planner's suggested check is only recorded, never run. Review it with the user before
  using it as `--check`.
- **Show the work live in the chat** (preferred when the user wants to watch):
  1. Make sure the controller runs: `node .harness/daemon.mjs --status`; if not, start it with the
     Bash tool in the background (`run_in_background: true`): `node .harness/daemon.mjs`.
  2. Dispatch **without** `--wait`. Note the `JOB_ID=` and `LIVE_FROM=` lines it prints.
  3. Start the Monitor tool with `node .harness/watch.mjs --job <JOB_ID> --from <LIVE_FROM>`
     (`timeout_ms` 900000). Every line is an agent action happening right now; say in one short
     sentence what matters. It ends with a `RESULT:` line (exit 0 = committed). Do not poll or sleep.
  Without Monitor, tell the user to follow the same feed in a terminal: `node .harness/watch.mjs`
  (or the VS Code task "Harness: 1. Start (live screen)", which shows it automatically).
- After `--wait` finishes, read the session note it prints (`.harness/memory/sessions/…`) and
  explain the outcome to the user in plain words.
- **Stronger-model advisor (off by default; it spends quota):** with `"advisor": { "onRepeatFailure": true, "tier": "high" }` in
  `config.json`, the same failure twice makes the controller ask a read-only call on that tier why, and the next workers get
  its advice. Turn it on only with the user's OK.
- **Canaries (1.0.72, on by default; costs nothing):** every lead and worker prompt asks its report to start with a check
  word (`hc-…`). `verify` and the reviewer prompt name a lead whose report lacks it ("Check word missing"): a sign that it
  may have skipped other instructions, never a failure, so read its files more closely. Pass each lead's report as it was
  written (at least its first line). Turn it off with `"canary": { "workers": false }` in `config.json`. Separately,
  `AGENTS.md` ends with an app check word; `node .harness/doctor.mjs --canary` asks Claude Code, Codex and Gemini CLI for
  it (one short question each, a little quota) to show which apps really load the harness rules, and tells you how to
  ask Cursor, Copilot, Antigravity and Windsurf yourself.
- **Guard self-test (1.0.76, free):** `node .harness/doctor.mjs --guard` sends the harness guard a few tool calls in each
  app's own shape (Claude Code, Cursor's `Shell` with an empty `cwd`, Codex's `apply_patch`, Antigravity's `toolCall`) and
  shows that edits to `.env` and `.git/`, a shell write to `.env` and `git reset --hard` are blocked while `git status`
  passes. It proves the guard runs in this project; the canary and one real session show that the app calls it.
- **Self-repair (1.0.81, free):** the guard, session note and Stop gate only run while each app's hook file still names
  them, and those files belong to the project, so a teammate, a tool or an AI can drop an entry with no sign. The installer
  records what it wired up in `MANIFEST.json` (`"protect"`); `node .harness/doctor.mjs --fix` puts back the harness hook
  entries and deny rules that went missing in `.claude/settings.json`, `.codex/hooks.json` and `.agents/hooks.json`, and a
  dead controller's PID file. It only adds the harness's own entries (see them with `git diff`), never touches a file
  that is not valid JSON, and leaves decisions to the person: a hook switched off with `"enabled": false`,
  `"disableAllHooks": true`, backups in `.harness/staging/`, edited core files. A project installed before 1.0.81 updates
  first.
- On `HALTED_HITL_REQUIRED` or `REJECTED`: do **not** silently retry. The scoped files have
  already been restored. Explain the last error (from the session note, or
  `.harness/failed/<id>-<time>.trace.txt`) and ask the user what to do.

## 5. Autonomous controller, backlog, roles and skills (v2)

The harness can also work **on the user's behalf** from a backlog, inside the limits of
`.harness/charter.md`:

- `charter.md` — the user's rules for autonomous work. The bullets in its section 0 are
  machine-read (`autonomous: on|off`, `maxAutoTasksPerRun`, `allowedPaths`, `forbiddenPaths`,
  `forbiddenTools`, `requireRealCheck`). **New installs ship with autonomous mode ON (the owner's decision); this template repository itself keeps it `off` so nothing runs on the template by accident.** Never
  change the charter or widen these limits yourself: only the user does (to stop autonomy they set
  `- autonomous: off`). To replace the charter, use the import command below.
- `backlog.json` — tasks with status `BACKLOG → READY → IN_PROGRESS → DONE | BLOCKED`.
  Add work: `node .harness/backlog.mjs add "<title>" --goal "<details>" --files "src/x.js" --role DEV_ENGINEER --check "npm test" --status READY`.
  See it: `node .harness/backlog.mjs overview`. Unblock after a human decision: `node .harness/backlog.mjs ready <id>`.
- Roles (`.harness/roles/*.json`): `PO_ARCHITECT` (plans, read-only), `BA_ANALYST` (owns `docs/**`),
  `DEV_ENGINEER` (code), `QA_AUDITOR` (tests), `UX_DESIGNER` (style files and `docs/ux/` specs), and read-only `REVIEWER`, `SECURITY`
  and `COORDINATOR` (Session A for `/harness:sessions`). A worker's role sets its persona **and** its
  engine permissions: with Claude Code it can only edit its own targetFiles.
- Skills (`.harness/skills/<name>/SKILL.md`, frontmatter `name`, `description`, `roles`,
  `allowedTools`): rules injected into matching workers. A skill can narrow tools, never add;
  exact rules like `Bash(npm test:*)` are granted only if the role already covers them. With several skills, each
  narrows on its own and the worker gets the union (never more than the role). A lead's `skills` list in `team.json`
  is added to: every skill for its role with `autoApply: true`, and every skill for its role whose `keywords` appear in
  the task as whole words or phrases (a plural is fine; "token" does not match "tokenizer"). BA expanding a `feature` and QA running a `hunt` get skills the same way (role + keywords). A worker without a role gets
  no skills: give headless tasks one with `dispatch --role <ROLE>`. At most 2 skills reach one worker (best match first). The
  harness downloads no skills. **Bring your own:** a skill in the open `SKILL.md` format in `.agents/skills/<name>/` or
  `.claude/skills/<name>/` (where editors read it; `.github/skills/`, `.gemini/skills/`, `.cursor/skills/`, `.devin/skills/`
  and the legacy `.agent/skills/` and `.windsurf/skills/` work too) reaches harness workers once it is linked to roles:
  `node .harness/team.mjs link-skill <folder> --roles <ROLE,…> --keywords "<words>"` (or `--auto`) writes the pointer
  `.harness/skills/<name>/SKILL.md`; `node .harness/team.mjs skills` lists them with the AI apps that read each folder (Claude Code
  reads only `.claude/skills/`; Codex, Gemini CLI, Antigravity, Copilot, Cursor and Devin/Windsurf read `.agents/skills/`) and
  `doctor` names the unlinked ones and the ones only Claude Code and Copilot can see. A skill whose `roles` exclude the worker's role is never injected. Only skills in the explicit list may
  narrow a worker's tools; a skill added by keyword or `autoApply` brings its rules, never takes a tool away.
- One step now: `node .harness/daemon.mjs --tick`. Scheduled: `node .harness/daemon.mjs --autonomous`
  (only one daemon per folder). When READY items run out, the PO_ARCHITECT proposes new ones
  (≤ budget); its suggested checks are recorded, never run.
- Uploading a new backlog (.json), charter (.md) or skills folder:
  `node .harness/backlog.mjs import <path>` — the old state and unstarted inbox jobs are saved to
  `.harness/releases/release-<time>/` first; memory is kept unless `--reset-memory`.
  **Never edit or delete anything in `.harness/releases/`.**
- A failed autonomous task is BLOCKED, its files are restored, and autonomy pauses: explain
  why (session note / `failed/*.trace.txt`) and let the user decide.
- Autonomous work lands on the **`uat` branch**, never in the user's folder or on `main`:
  - Each worker commits on `harness/<task>/<worker>`.
  - The merged candidate is checked, and `uat` moves only if the check passes.
  - A failed task leaves `uat` unchanged and keeps its worker branches for review.

  Show the user `git log --oneline uat` and let **them** merge `uat` into `main`. Never merge,
  push or reset `main`/`master`/`production` yourself. For a manual task that should also go to
  `uat`, add `--branch uat` to dispatch.

## 6. Map of the harness

| Path | What it is |
|---|---|
| `AGENTS.md` · `.harness/GUIDE.md` | the short map every AI reads at the start · this full reference, opened by section (an install updates both while nobody edited them; an edited AGENTS.md is kept and the new text is written to an `AGENTS.new.md` file in the harness folder) |
| `.harness/daemon.mjs` | the controller + live screen (HUD) |
| `.harness/dispatch.mjs` | put a job in the inbox (`--help` for options) |
| `.harness/memory.mjs` | remember (`--when` scope) / scope / learn / promote / list / forget / forget-auto / context (`--goal`, `--files`) / lint / budget / sessions |
| `.harness/doctor.mjs` · `status.mjs` | setup check (incl. duplicate `agy` PATH guard & cross-tool rule parity; `--canary` asks each installed AI app for the `AGENTS.md` check word; `--guard` runs the guard self-test) · current state |
| `.harness/config.json` | engines, max cycles, timeouts, worktrees, auto git commit |
| `.harness/memory/` | `profile.md` (shared project profile), `lessons.md`, `PLAN.md` / `ROADMAP.md` / `HANDOFF.md` (committed); `me.md` (each person's own profile and hats), `auto-lessons.md`, `sessions/` (git-ignored) |
| `.harness/inbox/` → `completed/` or `failed/` | job files (`failed/` also has `.trace.txt`) |
| `.harness/staging/` | backups of scoped files while a task runs (restored on failure) |
| `docs/foundation/` | `product.md`, `domain.md`, `brand.md`: short forms for the product owner, analysts and designers (why, rules, states, brand feel, anti-patterns); passed to roles by reference, never always-loaded |
| `.harness/charter.md` · `backlog.json` | autonomous limits · task backlog |
| `.harness/backlog.mjs` | backlog list / add / ready / pop / import (with snapshot) / releases |
| `.harness/roles/` · `skills/` | role personas + tool limits · skill rules |
| `.harness/team.json` · `team.mjs` | the agent team (orchestrator → leads → workers): scopes, limits, budgets · show / validate / `sync-agents` / `adapt-scopes` |
| `.harness/visible.mjs` | the controller for the editor workflow: brief / assign / verify / judge / visual / handoff / rollback / propose / status / report |
| `.harness/lib/guard.mjs` | LLM judge gate (rubric incl. `intentFit` / `states` / `craft` and the "Done vs Good" answer, JSON verdict the controller decides on; `visible.mjs judge` → `REVIEW_BLOCKED`) and the visual gate (UI changes are not DONE until a human confirms or screenshot evidence is attached: `visible.mjs visual attach|confirm|reject`) and prompt-injection guard (a "data, not instructions" rule in every prompt; injected backlog or proposed tasks are held or rejected) |
| `.harness/hook-guard.mjs` | Multi-editor PreToolUse guard (Claude Code `.claude/settings.json`, Antigravity `.agents/hooks.json`, Codex `.codex/hooks.json`): enforces the Controller-First Gate (active delegated `visible.mjs` run + assigned files in installed projects; blocks `orchestrator`, unassigned leads, and read-only `reviewer`/`security` agents; records file & shell-write attribution to `edits.jsonl`), blocks edits & shell-write bypasses to `.env*`, `.git/**`, `.harness/releases/**`, charter `forbiddenPaths`, and (in installed projects) the harness core + hook configs, blocks destructive git / charter `forbiddenTools` (`rm -rf`, `npm publish`, mutating `git remote`), enforces headless worker read-only/scope/test-isolation env bounds (`HARNESS_WORKER_READONLY`, `HARNESS_WORKER_FILES`, `HARNESS_WORKER_NO_TESTS`), and adds Antigravity `force_ask` parity for human-approval commands |
| `.harness/hook-stop.mjs` | Multi-editor Stop gate (Claude Code & Antigravity): prevents premature completion while an active `visible.mjs` run is unverified (`DELEGATED`/`FAILED`/`REVIEW_BLOCKED`) or still awaits mandatory judge or UI visual review |
| `lib/canary.mjs` | harness canaries (1.0.72): the per-lead check word in lead and worker prompts and the check of their reports; the `AGENTS.md` check word that `doctor --canary` asks each AI app for |
| `lib/review-rules.mjs` | the project's `REVIEW.md` for reviewer prompts (root file with `@` includes, folder files above changed files, test/vendor folders skipped, committed copy only; `doctor` names the files) |
| `lib/contract.mjs` | done contract (`visible.mjs contract <run> --prompt` / `--file`: the reviewer agrees 2-8 checkable criteria before `assign`; the judge answers each) and strictness levels (`"strictness"` in `config.json`: `light`, `standard`, `strict`; a run may only be stricter; scope, verify, charter and memory safety never relax) |
| `/harness:simple` · `lib/simple.mjs` | simple mode for people who do not know how to code: `plan.mjs simple prompt "<goal>"` (the analyst's read-only prompt) and `simple add --from <file>` (its plain steps into `PLAN.md`, each with what you will see; checked for size, injection and technical words); the advisor talks in results (`brief --plain`, `HARNESS_PLAIN=1`, or me.md coding experience); the full checked run is unchanged |
| `.harness/plan.mjs` | the Markdown workflow (section 2b): `PLAN.md` steps in order, fixes and ideas captured while busy, `ROADMAP.md`, `HANDOFF.md` for cloud ↔ local (`handoff` / `pickup`); `hook` is the Claude Code prompt reminder |
| `.harness/feature.mjs` · `/harness:feature` | a big feature from a short goal: BA (read-only) grows it into the whole user workflow (`new`/`expand`/`prompt`), the owner keeps steps (`approve F1 --keep 1,2`), kept steps become READY backlog items with `dependsOn` (journey order); stored in `backlog.json` `features` |
| `.harness/hunt.mjs` · `/harness:hunt` | bug hunt: QA (no Edit/Write; may run tests) reports findings with evidence (✅ confirmed / 🟡 suspect); the owner keeps them (`approve H1 --keep 1,3`); each becomes a READY `bugfix` item fixed Red-Green; stored in `backlog.json` `hunts` |
| `.harness/lib/waiting.mjs` | the one "Needs you" list (`status`, `status --json` `needsYou`, session start): drafts, 🟡 decisions, held and BLOCKED items, failed jobs |
| `.harness/sessions.mjs` · `/harness:sessions` | session board: Session A (role COORDINATOR) runs up to 4 child sessions, one task each; `checkpoint` saves WIP, `handoff` inspects & prepares cross-engine resume (`dispatch.mjs --cwd`), merge only with the owner's yes; merged tasks are cleaned up, unfinished ones flagged HIGH RISK, never deleted |
| `.claude/agents/lead-*.md` | the named agents (generated from team.json; the user sees them working in the session) |
| `docs/WORKFLOW.md` | the workflow, the rules, the two modes, what is not guaranteed |
| `.harness/releases/` | snapshots made before every upload (git-ignored, never edit) |
<!-- docs-drift:ignore -->
| `.harness/examples/backlog.sample.json` | a BA + DEV + QA parallel sample to import |
| `.harness/state.json` · `telemetry.log` | live state · JSONL event log |
| `.harness/live.log` · `watch.mjs` | plain-text live feed of every agent action · follow it (`--job <id>` ends with the result) |
| `.harness/start.mjs` · `usage.mjs` | interactive `[1]`–`[6]` launcher + live banner (`--summary`, `--json`, `npm start`) · daily/7d/30d quota & 80% pre-flight/banner warnings (`npm run usage`) |
| `.harness/ui.mjs` | read-only local web dashboard on `127.0.0.1:4173` (`npm run ui`, `--port <n>`, `--no-open`; status, backlog, quota, visible runs, sessions, logs) |
| `.harness/lib/update-check.mjs` | tells an installed project when a newer harness is released (cached, background refresh, `HARNESS_OFFLINE=1` / `"updateCheck": false` to turn off); when it says so, tell the user and ask before running the update |
| `.harness/hook-session.mjs` | prints harness state at session start (`--agy`: Antigravity `SessionStart` JSON; `--brief`: 4–8 line read-only summary for any editor/shell). After a compaction (1.0.80; Claude Code sends `"source": "compact"`, or `--compact` by hand) the note starts with a short card read from disk: the open run, which lead owns which files, the done and interface contracts, the last failure, the next command, the plan step and the person's open fix notes, so what lived only in the chat comes back. `--pre-compact` prints what a compaction summary must keep (the person's rules and corrections in their words, rejected approaches, the run and plan step, which checks did not pass) for the `PreCompact` hook (in `.claude/settings.json` since 1.0.82; undo: remove the `"PreCompact"` entry) |
| `.agents/hooks.json` | Antigravity native lifecycle hooks (`SessionStart`, `PreToolUse` guard, `PreInvocation` plan reminder, `Stop` gate); merged by `install.mjs` and checked by `doctor.mjs` |
| `.codex/hooks.json` | Codex hooks (1.0.62): `SessionStart` note and the `PreToolUse` guard (`hook-guard.mjs --codex`; `apply_patch` paths and `Bash` are checked, and an "ask" becomes a block because Codex cannot ask). New installs get it; an older project adds it with `--codex-hooks` on the install command. Codex runs it once you trust it (`/hooks`); start Codex in the project folder. The guard fails closed (1.0.71): a call it cannot read, a missing lib file or a crash blocks the step (exit 2). Only Codex itself can block when node cannot start or the hook times out: with Codex 0.173 or newer add `--codex-on-failure block` to the install command (`continue` undoes it; `--guard-on-failure` does the same for Claude Code too); `doctor` suggests it when your Codex is new enough. No `Stop` gate yet. Not yet tried in a real Codex session |
| `.vscode/tasks.json` | buttons for the user (Run Task menu) |
| `.claude/settings.json` · `commands/harness/*.md` | Claude Code permission rules + `SessionStart`/`PreToolUse`/`Stop`/`PreCompact` hooks · `/harness:run`, `/harness:feature`, `/harness:hunt`, `/harness:auto`, `/harness:sessions`, `/harness:status`, `/harness:tick`, `/harness:team`, `/harness:doctor`, `/harness:teach` (the user must trust the folder once for the rules to apply). With Claude Code 2.1.295 or newer, `--guard-on-failure block` on the install command makes Claude Code and Codex block a step when the guard cannot run at all (node missing, stuck; a 30 s timeout is added for Claude Code); `continue` undoes it; `doctor` suggests it when your app is new enough. Deny rules also stop edits to `.env`, `.env.local` and `.git/**` when hooks are off (1.0.74): a `"disableAllHooks": true` in a person's own Claude Code settings now wins over the project (Claude Code 2.1.353) and switches the guard off with no sign, so `doctor` warns about it. **Cursor** runs these same hooks when its Third-Party Imports setting is on (the default), with `Bash` shown as `Shell`, `Edit` as `Write`, plus its own `Delete`; the guard sees it is Cursor and blocks where it would ask (Cursor does not enforce "ask" from a hook), and fails closed (1.0.74). Not yet tried in a real Cursor session |
| `test/run-tests.mjs` · `test/live-e2e.mjs` | free mock-engine tests · opt-in real-agent test (`npm run test:live`) |
| `CHANGELOG.md` | release notes, one entry per version (what changed, who is affected, config/permission/hook changes, migration); the installer prints the newer headlines on upgrade |
| `test/evals/golden.json` · `test/eval-live.mjs` | golden judge/injection cases (run by `npm test`) · opt-in live eval with a real engine: hidden checks, injection resistance, judge verdicts, regression vs the last run (`npm run eval -- --engine <name>`) |

Engines marked `"verified": false` in `config.json` have command-line flags that were not tested
against the real tool. `node .harness/doctor.mjs` probes `<tool> --help` and lists missing flags.
An engine that is missing or fails the probe is replaced by `auto` (logged as `ENGINE_FALLBACK`).
To fix one, read its `"note"`, run `<tool> --help`, and propose the change to the user before
editing the config.
