# Multi-model setup: one team, several AI engines

The harness can give each role of the agent team its own AI engine. For example, `agy` does the
research and planning, `claude` writes the code and `codex` reviews it. This guide covers how that
works, how to log in to each tool, how to check that the tools really work, and how to change the routing.

## 1. How the harness talks to an engine

There is no server, SDK or API key. Each engine is a **command-line tool installed on your own machine**,
and the harness starts it as a local subprocess, the same way you would from a terminal:

```
harness controller ──spawn──▶ claude -p --output-format json ...   (prompt piped on stdin)
                   ──spawn──▶ agy -p "<prompt>" --model <tier model>  (prompt as an argument)
                   ──spawn──▶ codex exec --sandbox workspace-write -  (prompt piped on stdin)
```

- Each tool's command line is a **profile** in `.harness/config.json` → `profiles` (binary, args, how the prompt is passed).
- The tool uses **your own login** (your subscription), exactly as when you run it by hand. The harness never sees a password or a key.
- Before using a tool, the harness runs `<tool> --help` once. It checks that every flag in the profile is listed. A tool that fails this check is skipped (*flag probe*).
- Engine names in the harness: `claude` (Claude Code), `antigravity` (the `agy` command), `codex` (OpenAI Codex CLI). Gemini CLI was removed (see [`ENGINES.md`](ENGINES.md#removed-engines)).

## 2. Log in to each tool (once per machine, per person)

Everyone who uses the harness logs in with **their own** account on **their own** machine. Do not share logins,
commit secrets, or hardcode API keys (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`) — default to local subscriptions; if a budgeted team/CI setup uses an API key, keep it in a git-ignored `.env` or machine environment (`doctor` prints a non-blocking notice when an `*_API_KEY` env var is active).

| Engine | Install (see the tool's own docs) | Log in once |
|---|---|---|
| `claude` | Claude Code | run `claude` in a terminal and log in with your subscription |
| `antigravity` | Antigravity; its terminal command is `agy` (`agy.exe` in `%LOCALAPPDATA%\agy\bin` or `~/.gemini/bin`; add it to PATH) | log in through the Antigravity app with your Google account |
| `codex` | OpenAI Codex CLI | run `codex` (or `codex login`) and sign in |

Install only the tools you have a subscription for. **One engine is enough**: the harness then gives that
engine every role.

## 3. Check that each tool really works

Run these yourself in a terminal, one at a time. Each one is read-only.

1. **Is it on your PATH?** Windows: `where claude`. macOS/Linux: `which claude`. Do the same for `agy` and `codex`.
   **Put `agy` on your PATH (once).** `agy.exe` is installed in `%LOCALAPPDATA%\agy\bin` (or `~/.gemini/bin`), which may not be on PATH by default.
   Windows (PowerShell, adds it for your user only), then open a NEW terminal:
   ```powershell
   [Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path','User') + ";$env:LOCALAPPDATA\agy\bin;$HOME\.gemini\bin", 'User')
   ```
   macOS/Linux (zsh; use `~/.bashrc` for bash):
   ```bash
   echo 'export PATH="$HOME/.gemini/bin:$PATH"' >> ~/.zshrc
   ```
   Then `agy models` must list the models (it also confirms you are signed in).
2. **Does it answer a prompt?** It should print a short reply and exit:
   ```bash
   echo "say hi" | claude -p
   ```
   ```bash
   agy -p "say hi"
   ```
   ```bash
   echo "say hi" | codex exec -
   ```
   If a tool asks you to log in instead, do step 2 for it first.
3. **Does the harness accept it?**
   ```bash
   node .harness/doctor.mjs
   ```
   Under **AI engines**, every tool you use should show `✔`:
   - `✖ … --help does NOT list: …` means the profile's flags don't match your version of the tool.
     Compare with `<tool> --help` and fix `args` for that profile in `.harness/config.json`.
   - `· not installed` means the tool is not on your PATH (and, for codex, not in the Codex desktop app either).

Today the `claude`, `antigravity` and `codex` profiles are verified end to end (codex on 2026-11-20; see
[`ENGINES.md`](ENGINES.md)). On Windows, a `codex` that came with the Codex desktop app is found even when it is not on PATH.

## 4. Smart routing: give each role the right engine

```bash
node .harness/team.mjs auto-assign --dry-run    # show the routing it would use, change nothing
```
```bash
node .harness/team.mjs auto-assign              # write it into .harness/team.json
```

It detects which of `claude`, `agy` and `codex` pass the doctor's check on this machine, then routes by role:

| Engines usable on this machine | Planning / research<br>(`orchestrator` PO_ARCHITECT, `lead-ba` BA_ANALYST) | Coding & UI styles<br>(`lead-dev` DEV_ENGINEER, `lead-ux` UX_DESIGNER) | QA / review<br>(`lead-qa` QA_AUDITOR) |
|---|---|---|---|
| 3 or more (e.g. agy + claude + codex) | `agy` | `claude` | `codex` (else `claude`) |
| 2 (e.g. agy + claude) | the research engine (`agy`) | the other one | same as coding |
| 1 (any) | that engine | that engine | that engine |
| 0 | nothing changes: every member keeps `auto` | | |

With two engines and no research engine (e.g. claude + codex), planning goes to the one that is not
`claude`, so `claude` can do the coding and QA.

- **New installs do this automatically.** `node install.mjs <your-project>` runs `auto-assign` on the
  freshly installed `team.json`. To skip it, add `--no-auto-assign`. A `team.json` your project already had is never changed.
- **Only the `"engine"` field of each member changes.** Roles, scopes, budgets and skills stay as they are. Undo with
  `git checkout -- .harness/team.json`.
- **Logged in to a new tool later?** Run `auto-assign` again.
- See the result with `node .harness/team.mjs show` (each member shows `engine: …`) or in the doctor's "Agent team" section.
- `HARNESS_ENGINES="claude,codex" node .harness/team.mjs auto-assign` skips detection and routes to exactly those engines.

### Where the routing applies

- **Headless team mode** (`node .harness/dispatch.mjs --goal "…" --hierarchy`, the background controller and
  autonomous runs): the orchestrator, each lead and that lead's workers run on the member's engine.
- An explicit `--engine <name>` on a task **overrides** the routing for that whole task.
- If a routed engine is not usable when the task runs (logged out, uninstalled), that member **falls back to
  `auto`**. You see `ENGINE_FALLBACK` in the log, and the doctor warns about it.
- **Editor mode** (`/harness:run` inside Claude Code): the named agents run inside your Claude Code session, so
  they use Claude regardless of the routing.

## 5. Customize the routing by hand

Each member in `.harness/team.json` can carry an `"engine"`, which is any profile name from `config.json`:

```json
{ "id": "lead-qa", "level": "lead", "role": "QA_AUDITOR", "engine": "codex", "scope": ["tests/**", "test/**", "__tests__/**", "src/**/*.test.*", "src/**/*.spec.*"], ... }
```

- Remove the `"engine"` field (or don't set it) to use `auto` for that member (`autoOrder` in `config.json`).
- `node .harness/team.mjs validate` (and the doctor) reject an engine name that is not a profile in `config.json`.
- After editing `team.json`, run `node .harness/team.mjs validate`.

## 6. Model tiers: the right-sized model for each job (saves tokens)

The harness doesn't send every call to the heaviest model. Before it starts the orchestrator, a lead or a
worker, the controller judges how complex that job is and picks the cheapest **tier** that fits:

| Tier | Used for |
|---|---|
| `fast` | QA / test runs, single-file small edits (1 file, short prompt), simple docs (≤ 2 doc files), the QA lead's planning |
<!-- docs-drift:ignore -->
| `medium` | standard feature work and multi-file coding, the planning of `lead-dev`, `lead-ba`, and `lead-ux` |
| `high` | multi-module architecture planning: the orchestrator, `PO_ARCHITECT`, the AI planner |

- **Inputs:** the number of `targetFiles`, the size of the job's own prompt (not the harness instructions around it), the role, and whether this is a retry.
- **Retries escalate.** If the check fails, the next cycle moves up one tier: fast → medium → high. A job that failed on a cheaper model gets a stronger one, instead of the strongest model running every time.
- **Every choice is logged.** Each spawn writes a `MODEL_TIER` line to `.harness/telemetry.log` with the tier, the model and the reason.

### Always the latest model: aliases, never pinned versions

Each profile maps the tiers to the CLI's own **aliases** in `config.json`, so a new model release is used
automatically, with nothing to edit:

```json
"claude": { "modelArgs": ["--model", "{model}"], "models": { "fast": "<alias>", "medium": "<alias>", "high": "<alias>" } }
```

Claude Code resolves its aliases to the newest release of each family itself
(`claude --help`: "Provide an alias for the latest model"). A test fails if anyone puts a pinned version
number in `models`.

- **`agy` (Antigravity):** exact model IDs from `agy models`, because `agy` has no "latest" aliases (the one exception to the alias rule):
  one ID per tier in `profiles.antigravity.models`. When Google renames or retires a model, runs stay resilient while you update `.harness/config.json`:
  - **Pre-flight check (cached):** before spawning `agy`, the controller checks the selected ID against `agy models` (cached for 6 hours in `.harness/engine-probe.json`) and automatically substitutes an available tier-matched ID if missing (`MODEL_AUTO_FALLBACK` in `.harness/telemetry.log`). If `agy models` cannot be read (e.g. offline), the run proceeds as configured without blocking.
  - **Reactive retry:** if `agy` still exits with a retired or unknown model error, the controller forces a fresh `agy models` check, excludes already-tried IDs, logs `MODEL_AUTO_FALLBACK`, and retries the agent on the replacement model.
  - **`doctor` warning & upgrade migration:** `node .harness/doctor.mjs` checks configured IDs in `profiles.antigravity.models` and `quotaFallback` against a live `agy models` run and warns with a `→ runtime auto-fallback:` suggestion when any ID is missing; running `node install.mjs <project>` automatically migrates discontinued template defaults to current defaults while keeping any custom model IDs you chose yourself.
- **`codex`:** one model (the newest listed by `codex debug models`) with the reasoning effort per tier, written
  `<name>@low` / `@medium` / `@high`; it becomes `--model <name> -c model_reasoning_effort=<effort>`. This also
  overrides a high default effort in your `~/.codex/config.toml`. When OpenAI renames it, update `profiles.codex.models`.
- **`claude` thinking effort (1.0.75, optional):** write a tier as `<alias>@<effort>` (for example the `high` alias as `<alias>@xhigh`);
  it becomes `--model <alias> --effort xhigh` through `profiles.claude.effortArgs`. Levels: `low`, `medium`, `high`, `xhigh`,
  `max`; which exist depends on the model, and it needs a Claude Code that has `--effort`. The shipped tiers set no
  effort, so Claude Code keeps its own default and nothing costs more. Why it can be worth it: in a December 2026
  benchmark of coding harnesses on 100 real tasks (surgehq.ai), higher effort helped more than any add-on harness, at
  about 3.5 times the cost of medium effort. A safe start is `@xhigh` on the `high` tier only.
- **Flag probe:** the doctor only requires `--model` in `<tool> --help` when at least one tier has an alias, so an unused model flag can never disable an engine.

### Override the tier

- **For one job:** `node .harness/dispatch.mjs --goal "…" --model high`. A tier name (`fast`, `medium`, `high`) picks that tier
  on each agent's own engine. Any other value is passed to the CLI as-is (e.g. `--model fable`).
- **For one team member:** `"model": "high"` on a member in `team.json`. It applies to that member and, for a lead, to its workers.
  `team.mjs validate` rejects a malformed value.
- **Precedence:** `--model` on the job, then the member's `"model"`, then the controller's automatic choice.

## 7. Troubleshooting

| You see | Do this |
|---|---|
| `Usable AI engines on this machine: none` | Install and log in to at least one tool (section 2), then check it (section 3). |
| A tool works in your terminal but the doctor says `not installed` | The harness looks on `PATH`. Open a new terminal after installing, or add the tool's folder to `PATH`. |
| `--help does NOT list: …` | Your tool version has different flags. Fix that profile's `args` in `.harness/config.json`. |
| `ENGINE_FALLBACK` in `.harness/telemetry.log` | A routed engine was not usable at run time. Run the doctor, log in again, then `auto-assign`. |
| `MODEL_AUTO_FALLBACK` in `.harness/telemetry.log` or `doctor` warns `model ID(s) no longer offered by agy` | An `agy` model ID was renamed or retired. Runs continue automatically on the tier-matched replacement (`→ runtime auto-fallback:` shown by `doctor`); run `agy models` and update `profiles.antigravity.models` (and `quotaFallback`) in `.harness/config.json`, or run `node install.mjs <project>` to migrate discontinued template defaults while keeping custom choices. |
| `--help does NOT list: --model` | You configured a model alias for a CLI whose version has no `--model` flag. Set its `models` back to `null`. |
| A job keeps using a strong model | Look at the `MODEL_TIER` lines in the telemetry log for the reason. A retry escalates, and a member `"model"` or `--model` forces a tier. |
