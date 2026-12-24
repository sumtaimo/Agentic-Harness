# Changelog

One entry per released version (newest first). Each entry says what changed, who is affected, any change to
config, permissions or hooks, and what to do after updating. Update a project with:

```
npx github:sumtaimo/Agentic-Harness#release .
```

The installer keeps your `config.json`, charter, team, backlog and memory; it replaces the harness core and prints
the entries newer than the version you had.

## 1.0.82 — 2026-12-24

- **Claude Code gets a `PreCompact` hook (owner's yes, 2026-12-24).** Before Claude Code compacts a long chat, the hook
  (`node .harness/hook-session.mjs --pre-compact`, from 1.0.80) tells the summary to keep the person's rules and
  corrections in their own words, decisions and rejected approaches, the open run and plan step, and which checks did
  not pass. It never blocks a compaction. New installs get it, an update adds it to an existing `.claude/settings.json`
  (the project's own hooks stay), and `doctor --fix` puts it back when it goes missing; doctor notes when it is absent.
- **Default change:** a new hook in `.claude/settings.json`. Undo: remove the `"PreCompact"` entry from
  `.claude/settings.json` (an update or `doctor --fix` adds it again; keep the change by leaving out the entry after each
  update, or tell the template owner).
- Who is affected: Claude Code users, after the next update. No config, permission or charter change. Not tried in a
  real compaction of a real Claude Code session.

**សង្ខេបជាភាសាខ្មែរ:** project មាន hook PreCompact ក្នុង `.claude/settings.json` (អ្នកយល់ព្រមថ្ងៃ 24 ធ្នូ)។ មុន compact វាប្រាប់សេចក្តីសង្ខេបឲ្យរក្សាច្បាប់ និងការសម្រេចចិត្ត។ ដកវិញ: លុប entry `"PreCompact"`។

## 1.0.81 — 2026-12-24

- **`node .harness/doctor.mjs --fix` repairs the harness's own protections.** The guard, the session note and the Stop
  gate only run while each app's hook file still names them, and the deny rules only hold while they are still in
  `.claude/settings.json`. Those files belong to the project, so a teammate, another tool or an AI can drop an entry and
  the harness then runs unguarded with no sign (doctor only warned and said to re-install). The installer now records
  what it wired up in `MANIFEST.json` (`"protect"`), and `--fix` puts back the missing harness hook entries and deny
  rules in `.claude/settings.json`, `.codex/hooks.json` and `.agents/hooks.json`, plus the PID file a dead controller
  left behind. It only adds the harness's own entries: the project's own hooks and rules stay, a file that is not valid
  JSON is not touched, and decisions stay with the person (a hook switched off with `"enabled": false`,
  `"disableAllHooks": true`, staging backups, edited core files), each with the way to do it.
- doctor's missing-hook warnings now name `--fix`. The installer and `--fix` share one list of core deny rules.
- Who is affected: every project after its next update (the record is written by the install). No config, permission,
  hook or charter default change. Codex asks you to trust a restored Codex hook once (`/hooks`). Not tried in a real
  project.

**សង្ខេបជាភាសាខ្មែរ:** `node .harness/doctor.mjs --fix` ដាក់ hook និង deny rule របស់ harness ដែលបាត់ចូលវិញ (Claude Code, Codex, Antigravity) និងលុប PID file របស់ controller ដែលស្លាប់។ វាមិនលុប ឬប្តូរអ្វីដែល project សរសេរទេ។

## 1.0.80 — 2026-12-24

Long sessions get compacted: the editor replaces the chat with a summary, and what lived only in the chat (which run is
open, who owns which file, the last failure, a rule the person said that nobody saved) is what goes missing first. Notes
from people who build agent harnesses this autumn point the same way: keep the state on disk, and rebuild the working
context from it after a compaction instead of trusting the summary.
- **After a compaction the session note starts with a card read from disk.** Claude Code runs the harness SessionStart
  hook again after a compaction (`"source": "compact"`); the note now opens with the open run (status and check cycle),
  which lead owns which files, the done and interface contracts, the last verify failure, the one command that moves the
  run on, the plan step in progress and the person's open fix notes. It also reminds the AI that a rule said only in the
  chat is not saved yet. A verified run that still waits for its reviewer counts as open here. `--compact` prints the
  same card by hand (other apps, or a person checking what an AI would see).
- **`node .harness/hook-session.mjs --pre-compact`** prints what a compaction summary must keep: the person's rules and
  corrections in their own words, decisions and rejected approaches with the reason, the run and plan step, which checks
  passed, failed or were not run, and open questions. Claude Code passes a `PreCompact` hook's output to the summarizer.
- Who is affected: Claude Code users (and Codex, which runs the same session hook) in long sessions. No config,
  permission, hook or charter change. Not tried in a real compaction of a real Claude Code session: tested with the
  hook input Claude Code documents.

**សង្ខេបជាភាសាខ្មែរ:** ពេល Claude Code បង្រួម conversation (compact) session note ឥឡូវចាប់ផ្តើមដោយកាតមួយដែលអានពី disk: run ដែលកំពុងធ្វើ lead ណាកាន់ file ណា check ចុងក្រោយ command បន្ទាប់ និងជំហាន plan។ `--pre-compact` ប្រាប់ថាសេចក្តីសង្ខេបត្រូវរក្សាអ្វីខ្លះ។

## 1.0.79 — 2026-12-23

This round installed the harness, as a new user would, into four public open-source repositories cloned into a scratch
folder (a TypeScript library with a `source/` layout, a Python CLI library with a `src/` layout and uv, a Go library with
its code at the top, and a pnpm monorepo). Nothing was sent to those projects. What it found:
- **A `doc/` folder that holds code is a code package, not documentation.** The Go library keeps its doc generators in
  `doc/*.go`, and the layout check gave that folder to `lead-ba` (the analyst, who may write docs only), so no developer
  could change it. A `doc/` or `documentation/` folder now counts as docs only when it holds no code.
- **Test folders are recognized by name.** `test-d/` (type tests), `integration-tests/`, `e2e_tests/` and the like went to
  `lead-dev` as code; they now go to `lead-qa` as test folders.
- The install line "adapted scopes … for detected project layout (…)" no longer names a folder twice.
- Who is affected: new installs, and existing projects that run `node .harness/team.mjs adapt-scopes`. No config,
  permission, hook or charter default change. Still waiting (ROADMAP R18): fixture files inside nested `__tests__/`
  folders of a monorepo stay with `lead-dev`.

**សង្ខេបជាភាសាខ្មែរ:** សាកលើ repo សាធារណៈ ៤ (TS, Python, Go, monorepo)។ folder `doc/` ដែលមាន code ឥឡូវជា code (lead-dev) មិនមែនឯកសារ។ folder test ដូចជា `test-d/` ទៅ lead-qa។

## 1.0.78 — 2026-12-23

More from the scratch-project smoke test (a Python project updated from 1.0.67):
- **A run that was only briefed no longer blocks the next one.** After a `brief` that was never assigned, every new
  `brief` or `quick` stopped with "not finished: verify or roll it back". Rolling back such a run restores files and could
  undo the person's own edits since. Now a new brief closes it (no lead had started, nothing changed) and says so. A run
  that was delegated, comes from the backlog or is autonomous still blocks, as before, and so does every run when the new brief has `--force`.
- **Python tests written as plain functions get pytest.** A project with `def test_…` files and no pytest config got
  `python3 -m unittest discover`, which finds none of them and exits 5, so every verify failed for no reason of the
  agents. When pytest is installed and no test file uses unittest, the check is now `python3 -m pytest`.
- **A check that ran no tests is diagnosed as such** (`NO_TESTS_FOUND`: "Ran 0 tests", "NO TESTS RAN", "collected 0
  items"), with the hint to fix the check or the test layout, instead of `UNKNOWN`.
- Who is affected: editor-flow users who brief and change their mind; Python projects with plain test functions (their
  automatic check changes; a check set in the task or config is untouched). No config, permission, hook or charter change.

**សង្ខេបជាភាសាខ្មែរ:** run ដែលគ្រាន់តែ brief មិនទាន់ assign លែងរារាំង run ថ្មី។ project Python ដែល test ជា function ធម្មតា ប្រើ pytest។ check ដែលរកមិនឃើញ test បង្ហាញ `NO_TESTS_FOUND`។

## 1.0.77 — 2026-12-23

- **A background worker in a Go or Python project can test its own work (ROADMAP R16).** Roles allow `npm test` and
  `node --test`, so a headless worker in a project whose check is `go test ./...` or `python3 -m pytest` could not run
  it (the controller still ran the real check afterwards). A worker whose role may run the tests now also gets the
  project's own check as an allowed command, and its prompt names it. Only a plain command is added: never one with
  `&&`, pipes, quotes, redirects or variables, and never for a role that may not run tests.
- **Calmer brief and doctor output.** `brief` no longer lists the files the installer wrote (`AGENTS.md`, `CLAUDE.md`,
  `.gitignore`, `docs/foundation/`) as code hotspots; `doctor --canary` cuts a long error at a word, not in the middle.
- Who is affected: background (headless) runs in projects whose check is not npm or node. No config, permission, hook or
  charter change. Not tried with a real Go or Python project.

**សង្ខេបជាភាសាខ្មែរ:** worker ផ្ទៃខាងក្រោយក្នុង project Go/Python ឥឡូវអាចរត់ check ពិតរបស់ project (ឧ. `go test ./...`) បាន។ brief លែងរាប់ file ដែល installer សរសេរថាជា hotspot។

## 1.0.76 — 2026-12-23

This round started with an end-to-end smoke test: the harness installed as a new user would into fresh scratch projects
(Node, Python, Go), the whole editor flow walked (doctor, brief, done contract, verify at light, standard and strict,
browser and human evidence, handoff, pickup --check, memory lint and budget, the guard in each app's call shape) and an
update from the released 1.0.67. These are scratch projects, not a real product, a real Cursor or a real Codex session.

- **Handoff no longer cuts the first letter off a changed file.** `HANDOFF.md` listed `src/math.js` as `rc/math.js`
  when a changed tracked file came first in `git status` (the output was trimmed, which ate the leading space). It now
  reads git the same way the rest of the harness does, so the other side sees the real file names.
- **An update refreshes the slash commands nobody edited.** The installer knew an untouched command only from a hand-kept
  list of old fingerprints, and that list missed the released 1.0.67 `run.md` and `simple.md`: an update kept the old
  files and called them "customized", so projects never got the 1.0.72 report wording. The missing fingerprints are
  added, and `MANIFEST.json` now records the fingerprint of every command it installs (`"stock"`), so from now on an
  untouched command is recognized without the list.
- **An update says it is an update.** It prints `Updated the agentic harness … (1.0.67 → 1.0.76)` and a two-line tail
  (run doctor, commit the updated files) instead of the first-install headline and steps (`--verbose` shows them). The
  first install now also says to commit the new harness files.
- **doctor is calmer and more exact.** Right after an install or update, the harness's own uncommitted files (such as
  `.gitignore`, `AGENTS.md`, `.claude/`) are a note to commit them, not a warning; a warning about your own uncommitted
  work now names the files. A project installed from the lab, newer than the latest release, is told so instead of
  "is the latest release".
- **A scope violation is diagnosed as one.** When a lead changed files outside its assignment, the report said
  "Category: UNKNOWN … read the failing command output", though no check had run. It now says `SCOPE_VIOLATION` and
  what to do (restore the files, or move the work to the lead that owns them).
- **Top-level Go and Python code gets an owner.** A project with `main.go`, `app.py` or `manage.py` at the top had no lead
  that owned them, so nothing could be delegated (assign refused, `team.mjs adapt-scopes` saw nothing to change). The
  layout check now gives each top-level code file, by its exact name, to `lead-dev` (tests such as `main_test.go` or
  `test_app.py` to `lead-qa`) and adds it to the charter's `allowedPaths`. Config and packaging files (`*.config.*`,
  `setup.py`, …) stay unowned. New installs get this at once; an existing project previews it with
  `node .harness/team.mjs adapt-scopes` and the owner applies it with `--apply`. `brief` now warns about any allowed file
  that no lead owns.
- **Leads are told the project's real check.** A lead prompt always said "check your work with `npm test`", even in a
  Go or Python project; it now names the run's own check (`go test ./...`, `python3 -m unittest discover`, …).
- **Guard self-test: `node .harness/doctor.mjs --guard` (from today's reading).** Forum reports from Cursor users
  (Sep–Oct 2026, forum.cursor.com) show hooks receiving a different call shape than Claude Code sends (`Shell`, an empty
  `cwd`, the folder only in `workspace_roots`), which made other people's pre-tool gates fail open. The self-test sends
  the guard eight calls in each app's own shape and shows each blocked step (and `git status` let through); a guard that
  cannot run is a failure. No AI is asked, no quota is spent. It shows the guard works in this project; `--canary` and a
  first real session show that the app calls it. The guard also takes the project folder from `workspace_roots` or
  `CURSOR_PROJECT_DIR` when Cursor sends an empty `cwd`.
- **Clean-up.** New installs no longer get the three `.gitignore` lines of the removed Skill Foundry caches (an update
  already deletes those files); one unused export removed.
- Who is affected: everyone who updates. Config, permission and hook defaults: unchanged. Charter: in a new project with
  top-level code files, `allowedPaths` now names them (undo: remove them from `- allowedPaths:` in `.harness/charter.md`). `MANIFEST.json` gains
  a `"stock"` field (written by the installer, read only by the next update). Not tried in a real project or a real
  Cursor, Codex or Antigravity session.

**សង្ខេបជាភាសាខ្មែរ:** សាក harness ពីដើមដល់ចប់ក្នុង project គំរូ (Node, Python, Go) ហើយជួសជុល ៧ ចំណុច: HANDOFF លែងកាត់អក្សរដំបូងនៃឈ្មោះ file,
update ប្តូរ slash command ដែលគ្មាននរណាកែ, update និយាយថា "Updated", doctor ស្ងាត់ជាង, scope violation បង្ហាញត្រឹមត្រូវ,
code នៅខាងលើ project (main.go, app.py) មាន lead ម្ចាស់, lead ដឹង check ពិតរបស់ project។ ថ្មី: `doctor --guard` សាក guard តាមទម្រង់ app នីមួយៗ ដោយមិនចំណាយ quota។

## 1.0.75 — 2026-12-22

- **Thinking effort per tier for Claude Code workers.** A model in `profiles.claude.models` can now carry an effort, like
  Codex already could: `"high": "<alias>@xhigh"` runs `claude ... --model <alias> --effort xhigh` (`--effort` takes `low`,
  `medium`, `high`, `xhigh`, `max`; code.claude.com/docs/en/cli-reference). It also works for one job
  (`dispatch.mjs --model <alias>@xhigh`) and for one team member (`"model": "<alias>@xhigh"` in `team.json`). Without `@effort`
  no flag is passed. Why: a December 2026 benchmark of coding harnesses on 100 real tasks (surgehq.ai) found that more
  thinking effort helped more than any add-on harness, at about 3.5 times the cost of medium effort.
- Who is affected: nobody until they write `@effort`. Config change: the shipped Claude profile gets `effortArgs`
  (`["--effort", "{effort}"]`) and an `effortNote`; an update adds both to existing projects and keeps their own
  `modelArgs` and models. The shipped tiers set no effort, so nothing costs more. Undo: remove `@effort` from a model
  (or delete `effortArgs`).

**សង្ខេបជាភាសាខ្មែរ:** ឥឡូវអាចដាក់កម្រិតគិត (effort) សម្រាប់ Claude Code តាម tier ដូចជា `<alias>@xhigh`។ default មិនប្តូរ ដូច្នេះមិនចំណាយបន្ថែមទេ។

## 1.0.74 — 2026-12-22

- **Cursor gets the harness guard.** Cursor runs the Claude Code hooks in `.claude/settings.json` when its Third-Party
  Imports setting is on, which is the default (cursor.com/docs/reference/third-party-hooks), so the harness guard
  already ran there, but it missed Cursor's tool names (`Shell`, and its own `Delete`) and its "ask" answers were not
  enforced (Cursor accepts "ask" from a pre-tool hook but does not act on it, cursor.com/docs/hooks). The guard now
  checks `Shell`, `Write` and `Delete` calls, sees when Cursor is the caller (the `cursor_version` / `workspace_roots`
  fields, or the `CURSOR_*` variables when Claude Code itself is not the caller), turns every "ask" into a block that
  tells the person to do the step themselves (as for Codex), and blocks when it cannot read the call. Claude Code
  started from a Cursor terminal keeps Claude Code's behaviour. Not yet tried in a real Cursor session.
- **A safety net when hooks are off.** Since Claude Code 2.1.353 a `"disableAllHooks": true` in a person's own settings
  wins over the project's `.claude/settings.json`, which switches the guard off with no sign. `doctor` now warns when
  that line is in your own settings (`~/.claude/settings.json`, or `CLAUDE_CONFIG_DIR`), `.claude/settings.local.json`
  or `.claude/settings.json`, and `.claude/settings.json` has three new deny rules that hold without hooks:
  `Edit(.env)`, `Edit(.env.local)`, `Edit(.git/**)`.
- Who is affected: every project, on update. The installer adds the three deny rules and adds `Delete` to an untouched
  guard matcher in `.claude/settings.json`. Permission change: those three deny rules (undo: remove them from
  `.claude/settings.json`; the guard already blocked these edits, so nothing that worked before stops working). No
  config or charter change.

**សង្ខេបជាភាសាខ្មែរ:** Cursor រត់ hook របស់ Claude Code រួចហើយ ឥឡូវ guard ស្គាល់ឈ្មោះ tool របស់ Cursor (`Shell`, `Delete`) ហើយទប់ជំនួស
"សួរ" ព្រោះ Cursor មិនសួរពី hook។ doctor ព្រមាន ពេល `disableAllHooks` បិទ guard ហើយមាន deny rule ថ្មីសម្រាប់ `.env` និង `.git`។

## 1.0.73 — 2026-12-22

- **New, opt-in: `--guard-on-failure block`** on the install command does for Claude Code what 1.0.71 did for Codex: it
  sets `"onFailure": "block"` on the harness guard in `.claude/settings.json` (and in `.codex/hooks.json`), so Claude
  Code 2.1.295 or newer blocks a step when the guard cannot run at all (node missing, a hang), instead of letting it
  through. It also gives the Claude Code guard a 30-second timeout, so a stuck guard blocks soon rather than after
  Claude Code's default of 10 minutes. `--guard-on-failure continue` undoes it; `--codex-on-failure` still works for
  Codex alone. `doctor` says when it is on, and suggests it when the Claude Code on your machine is 2.1.295 or newer.
- Why opt-in and not the default: the field is documented by Claude Code (code.claude.com/docs/en/hooks, "Requires
  Claude Code v2.1.295 or later"), but what an older Claude Code does with it is not, and `.claude/settings.json` also
  holds the deny rules. My pick is to make it the default once a real project shows an older version still starts.
- Who is affected: nobody until they use the flag. No config or permission change.

**សង្ខេបជាភាសាខ្មែរ:** `--guard-on-failure block` ធ្វើឲ្យ Claude Code (2.1.295 ឡើងទៅ) និង Codex ទប់ជំហាន ពេល guard មិនអាចដំណើរការ
សោះ (គ្មាន node ឬគាំង) ហើយ guard របស់ Claude Code មាន timeout 30 វិនាទី។ វាជាជម្រើស មិនមែន default ទេ។ doctor ប្រាប់ពេល app របស់អ្នកថ្មីគ្រប់គ្រាន់។

## 1.0.72 — 2026-12-22

- **Canaries: a cheap sign that an agent skipped its instructions.** Every lead prompt (editor flow) and worker prompt
  (headless) now asks the report to start with a check word made from the run and the lead (`hc-1a2b3c`). When a report
  lacks it, `verify` says so ("Check word missing: lead-qa …"), records it in `run.json`, and the reviewer prompt tells
  the reviewer to read that lead's files more closely; headless runs log `CANARY_MISSING`. It never fails a run: in
  "Canaries in the Harness" (Treude, arXiv 2612.30697, ICSE 2027; one model, 311 runs) runs that missed the canary also
  skipped commits far more often (85% vs 39%), with little or no difference for other rules. The orchestrator now passes
  "the first line of their report, as they wrote it" to `verify --reports`.
- **`doctor --canary`: which AI apps really load the harness rules.** `AGENTS.md` now ends with a check word. With
  `--canary`, doctor asks Claude Code, Codex and Gemini CLI (when installed) for it without opening files: one that
  answers loads the rules; one that does not may not read `AGENTS.md` there (wrong folder, file cut short); one that
  cannot run is named with its own error. For Cursor, Copilot, Antigravity and Windsurf it prints the question to ask
  once. Plain `doctor` only mentions the option; nothing is asked and no quota is used without `--canary`.
- Default change: worker canaries are on. Why: they cost a few words per prompt and help on every project. Undo for one
  project: `"canary": { "workers": false }` in `.harness/config.json`. `AGENTS.md` gains two lines; an installed
  project gets them on update when nobody edited its harness section.
- Who is affected: everyone using the editor flow or headless runs; Codex, Gemini CLI and Claude Code users for
  `--canary`. Not yet tried in a real project or against a real Codex or Gemini CLI (the test uses stand-in apps).

**សង្ខេបជាភាសាខ្មែរ:** prompt របស់ lead នីមួយៗឥឡូវសុំឲ្យរបាយការណ៍ចាប់ផ្តើមដោយ "check word" មួយ។ បើរបាយការណ៍គ្មានពាក្យនោះ verify និង
reviewer ប្រាប់ឲ្យពិនិត្យ file របស់ lead នោះឲ្យដិតដល់ (ជាសញ្ញាប៉ុណ្ណោះ មិនធ្វើឲ្យ run ធ្លាក់ទេ)។ `node .harness/doctor.mjs --canary`
សួរ Claude Code, Codex និង Gemini CLI រកពាក្យក្នុង AGENTS.md ដើម្បីដឹងថា app ណាពិតជាអានច្បាប់ harness។ បិទបានដោយ
`"canary": { "workers": false }` ក្នុង config.json។

## 1.0.71 — 2026-12-22

- **The Codex guard now blocks a step when it cannot check it.** Before, three ways for the guard to break let the step
  run unchecked in Codex: a tool call it could not read (not JSON), a missing or broken harness lib file (node stopped
  before any guard code ran), and an internal error answered with a JSON decision that some Codex versions may not
  accept. Now all three block with exit 2 and the reason on stderr, the one block every Codex version honours. Claude
  Code asks and Antigravity asks (`force_ask`) when a lib file is missing, as they already did for a crash; a call that
  is not JSON is unchanged for them.
- **New, opt-in: `--codex-on-failure block`** on the install command sets `"onFailure": "block"` on the harness guard in
  `.codex/hooks.json`. Codex 0.173 and newer then also block when the guard cannot run at all (node missing, a timeout),
  which no script can catch itself. It is opt-in because the official Codex hooks page does not document the field yet,
  older Codex versions may not accept it, and the hooks file is shared with teammates. `doctor` suggests it when the
  Codex on your machine is 0.173 or newer, and says when it is on. Codex asks you to trust the changed hook once
  (`/hooks`).
- Sources: the Codex 0.173 notes and the failure cases in codex.danielvaughan.com (Dec 2-3, 2026); the hooks
  comparison in developersdigest.tech (Claude Code 2.1.295 and Cursor have similar switches, now ROADMAP R13).
- Who is affected: Codex users. Undo for one project: `--codex-on-failure continue`. Not yet tried in a real Codex
  session. No config or permission change; the hook command is the same, so Codex does not ask to re-trust it unless
  you use the new flag.

**សង្ខេបជាភាសាខ្មែរ:** guard របស់ Codex ឥឡូវទប់ជំហាន ពេលវាខ្លួនឯងពិនិត្យមិនបាន (អានមិនបាន, file របស់ harness បាត់, ឬខូចខាងក្នុង)
ជំនួសឲ្យការឲ្យជំហាននោះទៅមុខ។ អ្នកដែលមាន Codex 0.173 ឡើងទៅ អាចបន្ថែម `--codex-on-failure block` ឲ្យ Codex ទប់ផងដែរ ពេល guard
មិនអាចដំណើរការសោះ (គ្មាន node ឬយូរពេក)។ doctor ប្រាប់ពេល Codex របស់អ្នកថ្មីគ្រប់គ្រាន់។

## 1.0.70 — 2026-12-22

- **An update now removes harness files that are no longer used.** Before, updating left behind core files a newer
  harness had dropped (Skill Foundry's `.harness/lib/skill-fetch.mjs` and `.harness/lib/foundry-check.mjs` since
  1.0.59), and the new `MANIFEST.json` then counted them as harness core. Now the installer removes such a file when the
  last install recorded it and nobody changed it since (its fingerprint still matches), and says so (`removed …`). A
  file that was changed is kept and named (`! kept …`), and it is no longer recorded as harness core, so `doctor` shows
  it as not part of the harness. The old Skill Foundry caches `.harness/skill-registry.json`, `.harness/skill-fetch.lock`
  and `.harness/foundry-check.json` (git-ignored, nothing reads them) are deleted too. Nothing else of the project is
  touched; the `.gitignore` lines stay, so old caches elsewhere stay ignored.
- **Dead code removed:** `ALWAYS_STRICT` in `.harness/lib/contract.mjs` was never used (the brief and `doctor` say the
  same thing in their own words).
- Who is affected: projects updated from 1.0.58 or older. To undo for one project, restore the files from git; to undo
  in the template, revert this commit. No config, permission or hook change.

**សង្ខេបជាភាសាខ្មែរ:** ពេល update ឥឡូវ harness ដក file ចាស់ៗដែលលែងប្រើ (ឧ. file របស់ Skill Foundry) ប្រសិនបើគ្មាននរណាកែវា ហើយទុក file ដែលបានកែ
ព្រមទាំងប្រាប់ឈ្មោះ។ Cache ចាស់របស់ Skill Foundry ក៏ត្រូវលុបដែរ។ គ្មាន file ផ្សេងរបស់ project ត្រូវប៉ះទេ។

## 1.0.69 — 2026-12-22

- **Wording hints for the rules you teach.** `node .harness/memory.mjs lint` and `remember` now also hint when a rule is
  written in a way agents follow less often: a rule that starts with a condition ("If you add a function, add a test")
  was followed less than the same rule written directly in every tool and model pair where wording made a difference
  (arXiv 2611.04367, Nov 2026); the hint offers a direct wording, or `memory.mjs scope L7 "<area>"` when the condition
  is an area of work. A rule that leans on capitals ("IMPORTANT", "MUST"), "be extra careful" or "!!!" gets a hint too:
  emphasis does not make current agents follow a rule more and can make them over-apply it (Anthropic, "Unhobbling agent
  harnesses", Dec 2026); a rule that must never break is better as a check (charter, test or hook). Hints are optional
  and marked `~`; `doctor` and session start do not count them, and only the person rewords a rule.
- **The harness's own instructions follow the same advice.** Two capital-letter boosters in `.harness/GUIDE.md` became
  plain words, and a test keeps capital boosters out of AGENTS.md, GUIDE.md, the roles, the editor agents and commands.
- Who is affected: projects with taught rules (`lessons.md`). Reports only; no config, permission or hook change.

**សង្ខេបជាភាសាខ្មែរ:** `memory.mjs lint` និង `remember` ប្រាប់ (ជាការណែនាំ មិនមែនការព្រមាន) ពេលច្បាប់ចាប់ផ្តើមដោយលក្ខខណ្ឌ ("If …, …") ឬប្រើអក្សរធំ
ដូចជា IMPORTANT/MUST ដើម្បីសង្កត់ធ្ងន់ ព្រោះ agent ធ្វើតាមច្បាប់បែបនេះតិចជាង។ មានតែអ្នកទេដែលប្តូរពាក្យច្បាប់។

## 1.0.68 — 2026-12-22

- **One file for review rules: `REVIEW.md`.** The harness reviewer (and its lenses, the security reviewer and the
  headless judge) now reads the project's `REVIEW.md`, the file Claude Code's Code Review and local `/code-review` read
  since December 2026: what your project wants flagged, at what severity, and what to skip. It follows the same layout:
  the root file with its `@file` lines filled in (files beside `REVIEW.md`, or `.claude/skills/<folder>/SKILL.md`, at
  most 8), plus a `REVIEW.md` in the folders above each changed file, except in or below test, example, generated and
  third-party folders; each part at most 150,000 bytes, and a file past the limit is left out whole and named. So one
  file now steers GitHub Code Review, `/code-review` and the harness's own reviewer. CLAUDE.md and AGENTS.md stay the
  project-wide rules. (code.claude.com/docs/en/code-review-customize.)
- **Never the rules a change wrote itself.** The judge reads the committed copy, from the commit the run started from,
  never the run's own edits. A run that edits a `REVIEW.md` is told its new rules count only after commit; a `REVIEW.md`
  that is not committed yet is not used, and `doctor` says so. The rules can change what the reviewer flags; they never
  loosen the controller's gate (a high finding or a score below 3 still blocks) and never make a reviewer edit files.
- `doctor` names the review rule files it found. No `REVIEW.md`: nothing changes.
- **Windows fix (17ffd37, already released):** the install report now shows paths with forward slashes on Windows too
  (`.harness/backlog.json`, not `.harness\backlog.json`). CI now raises only real failures and is checked on Linux,
  macOS and Windows after each push.
- Who is affected: projects with a `REVIEW.md`, and teams that use Claude Code's Code Review. No config, permission or
  hook change.

**សង្ខេបជាភាសាខ្មែរ:** reviewer របស់ harness ឥឡូវអាន `REVIEW.md` របស់ project ដូច Code Review របស់ Claude Code ដែរ ដូច្នេះ file មួយកំណត់ថា
ការពិនិត្យត្រូវចាប់អ្វី កម្រិតណា និងរំលងអ្វី។ វាអានតែច្បាប់ដែល commit រួច មិនមែនច្បាប់ដែលការកែនោះសរសេរខ្លួនឯងទេ ហើយវាមិនបន្ធូរ gate ទេ។
បន្ថែម: របាយការណ៍ install លើ Windows បង្ហាញ path ដោយ `/` (17ffd37)។

## 1.0.67 — 2026-12-21

- **Start from a known state after a handoff.** `node .harness/plan.mjs pickup --check` reads the handoff as before and
  then runs the project's check once (the same command `verify` would pick), before any new work. PASS: you start from
  working code. FAIL (exit 3): the code was already red when it was handed over; the agent tells the person and fixes it,
  or asks the other side, before starting the next step, instead of taking the old failure for its own new bug. Without
  `--check`, `pickup` says how to run it. Session start and AGENTS.md now point to `pickup --check`. (Anthropic's
  long-running harness runs a basic test at the start of every session for the same reason.)
- Who is affected: anyone handing work between a cloud and a local agent. No config, permission or hook change; `pickup`
  without `--check` runs nothing.

**សង្ខេបជាភាសាខ្មែរ:** `plan.mjs pickup --check` រត់ check របស់ project ម្តង បន្ទាប់ពីអាន handoff និងមុនការងារថ្មី។ ប្រសិនបើវាខូចរួចហើយ
agent ដឹងថានោះជាអ្វីដែលគេប្រគល់មក មិនមែនកំហុសថ្មីរបស់ខ្លួនទេ ហើយប្រាប់អ្នកមុន។

## 1.0.66 — 2026-12-21

- **Rules that disagree are found and asked about.** `node .harness/memory.mjs lint` checks the rules you taught
  (lessons.md) with plain code: two rules that seem to say opposite things ("always … / never …" about the same thing), two
  that say nearly the same thing, a rule asking for another answer language than your own `me.md`, a rule naming a file
  that no longer exists, and a "never edit `path`" rule that the charter does not enforce yet. Until you answer, the newer
  rule wins; a rule is changed or forgotten only with your yes. Rules scoped to different areas (`--when`) never clash.
  Models given two rules that disagree tend to pick one side without saying so (ConInstruct), so the harness says it.
- **Said at the right moment.** `memory.mjs remember` warns at once when the new rule clashes with an older one, while you
  are still there to answer. `doctor` and session start mention open clashes (session start leaves out duplicates).
- **From a sentence to a check.** A "never edit `docs/legal/terms.md`" rule is a sentence an AI can miss; the lint suggests
  adding the path to `forbiddenPaths` in `.harness/charter.md`, which the guard enforces. It only suggests: the charter
  stays the owner's to edit (Thoughtworks Technology Radar: enforce what you can with hooks and checks).
- Who is affected: projects with taught rules. Reports only; no config, permission or hook change.

**សង្ខេបជាភាសាខ្មែរ:** `memory.mjs lint` រកច្បាប់ក្នុង lessons.md ដែលផ្ទុយគ្នា ស្ទួនគ្នា ឬផ្ទុយភាសាក្នុង me.md ឬលើក file ដែលលែងមាន។
`remember` ព្រមានភ្លាមៗ ពេលច្បាប់ថ្មីផ្ទុយច្បាប់ចាស់។ មុនអ្នកឆ្លើយ ច្បាប់ថ្មីជាងឈ្នះ។ ច្បាប់ប្តូរ ឬលុបតែពេលអ្នកយល់ព្រមប៉ុណ្ណោះ។

## 1.0.65 — 2026-12-21

- **A context budget for what an AI reads at session start.** `node .harness/memory.mjs budget` shows about how many
  tokens an AI reads before your first word (CLAUDE.md and what it imports, AGENTS.md, profile, me, lessons, people,
  HANDOFF and the session-start note; other scripts such as Khmer or Korean are counted per character), the biggest files,
  and how full each worker's memory is. Past the budget, `doctor` and session start say so once and suggest how to trim.
  Long, piled-up instruction files are followed less well and cost every turn (Thoughtworks Technology Radar, "agent
  instruction bloat"; ETH Zurich's study of AGENTS.md files; Vercel's compact AGENTS.md index). Nothing is ever cut from a
  file, and a rule you taught is removed only with your yes.
- **Rules for one area reach only the tasks that need them.** `memory.mjs remember "<rule>" --when "ui,motion"` (or
  `memory.mjs scope L7 "ui,motion"` for a rule you already have; `--global` undoes it) saves it as `{when: ui, motion}`.
  Worker prompts and `memory.mjs context --goal/--files` include it only when the goal or a file path mentions one of the
  words; rules without a scope still go to every task, as before. A chat AI that imports `lessons.md` still sees every
  rule, with its scope next to it.
- **The user's rules are kept whole when worker memory is full.** Before, a memory block over `memory.maxContextChars` was
  cut at the end; now the harness's own lessons are left out first (with a note saying so).
- **Config:** a new setting `memory.startupBudgetTokens` (default 8000). It only decides when to warn; nothing else
  changes. Existing projects keep their config.json and get the same default from the code; to stop the warning, raise
  the number.

**សង្ខេបជាភាសាខ្មែរ:** `memory.mjs budget` បង្ហាញថា AI អានប៉ុន្មាន token ពេលចាប់ផ្តើម session ហើយ doctor និង session start
ព្រមានពេលលើស budget (8000 តាមលំនាំដើម)។ ច្បាប់សម្រាប់តែផ្នែកមួយ (`--when "ui,motion"`) ទៅដល់តែ task ដែលពាក់ព័ន្ធ។ ពេល memory
របស់ worker ពេញ ច្បាប់របស់អ្នកនៅដដែល។ គ្មានអ្វីត្រូវបានលុបចេញពី file ទេ។

## 1.0.64 — 2026-12-21

- **Newest evidence wins over an old note.** `plan.mjs pickup`, session start and the new `node .harness/plan.mjs check`
  compare `HANDOFF.md` with git and `PLAN.md`, with plain code and no model, and list what is out of date before the
  handoff text: commits that changed the project after the handoff was written (its own commit does not count), a plan
  step it calls current that `PLAN.md` now shows done or dropped, commits it names that this folder does not have (pull
  first), files it names in backticks that were removed or renamed since, and a handoff older than 7 days that nobody
  picked up. Under it, one line says where things stand now, from git. The order is fixed: git now, then the newer of
  `PLAN.md` and `HANDOFF.md`, then the older note.
- **`PLAN.md` is checked against itself** after hand edits: two steps in progress, or a step marked done that still has an
  open fix from the user. Session start says so.
- A new handoff records the plan step it was written in (header), so the check is exact; older handoffs are read from
  their "Plan:" line. Outside practice this follows: Anthropic's long-running harness article (each session starts from
  git log and the progress file), "freshness guards" for coding agents (repo fingerprint, drift classified by code, not by
  the model), and the Handover protocol's claim-staleness check.
- Who is affected: anyone using `HANDOFF.md` between a cloud and a local agent (Motion Builder's "Start here" notes
  included). Nothing is rewritten; it only reports. No config, permission or hook change.

**សង្ខេបជាភាសាខ្មែរ:** ពេល pickup, ពេលចាប់ផ្តើម session និង `plan.mjs check` harness ប្រៀបធៀប HANDOFF.md ជាមួយ git និង PLAN.md
ហើយប្រាប់អ្វីដែលហួសសម័យ: commit ថ្មីបន្ទាប់ពី handoff, ជំហាន PLAN ដែលបានរួចហើយ, commit ឬ file ដែលវាលើកឡើងតែលែងមាន។ ភស្តុតាងថ្មីបំផុតឈ្នះ:
git ឥឡូវ, បន្ទាប់មក PLAN.md ឬ HANDOFF.md មួយណាថ្មីជាង។ វាគ្រាន់តែរាយការណ៍ មិនកែអ្វីទេ។

## 1.0.63 — 2026-12-21

- **Evidence types in the done contract.** Each criterion may now say what its "met" must rest on: `"evidence": "test"`
  (an automatic test names it, traced like a criterion checked by "test"), `"browser"` (seen on a real page: a screenshot
  taken after the change, a passing browser test that names its id, or a person) or `"human"` (a person looked and said
  yes). The reviewer's contract prompt asks for it, and leads are told never to call such a criterion seen or working
  unless they opened the page in a real browser.
- **A passing check or the reviewer's word no longer closes a browser or human criterion.** `verify` lists each one as
  "not checked in a browser" or "not looked at by a person", the judge's "met" shows as `?`, and the run is not DONE
  (the backlog item stays IN_PROGRESS with `awaitingEvidence`) until `visual attach <run> --screenshot <png> --note "…"
  [--criteria C2]` or a person's `visual confirm <run> --by "<name>"` gives the evidence. A screenshot never closes a
  "human" criterion.
- **Cloud agents hand these checks to the local side.** The harness treats a cloud agent (Claude Code on the web,
  Codespaces, Gitpod, Cloud Shell, GitHub Actions, or `HARNESS_SIDE=cloud`) as having no browser; `HARNESS_BROWSER=yes|no`
  overrides the guess. There, `verify` adds the open checks to a "Waiting for a browser or a person" list in
  `.harness/memory/HANDOFF.md`, and the Stop hook lets the agent stop. The local agent sees the list at session start and
  at `plan.mjs pickup`, opens the page, and runs `node .harness/plan.mjs checked <run>/<id> --screenshot <png> --note "…"`
  (a person: `--by "<name>"`, in their own terminal; an AI in Claude Code is refused). Once the results are pulled back,
  the run counts them and becomes DONE. The list survives later handoffs while an item is open.
- **Old contracts are unchanged.** A criterion without evidence works as before; saving one checked by "look" without
  evidence prints a hint. Under `strictness: strict`, a "look" criterion without evidence needs a person (in the strict
  summary). Light has no done contract, so nothing changes there. No config, permission or hook change.
- Who is affected: runs with a done contract (standard and strict). Motion Builder's case: cloud threads that reported
  motion work done without a browser now leave it on the local agent's list instead.

**សង្ខេបជាភាសាខ្មែរ:** done contract ឥឡូវអាចប្រាប់ថាលក្ខខណ្ឌនីមួយៗត្រូវការភស្តុតាងប្រភេទណា: test, browser ឬ human (មនុស្សមើល)។
Check ជាប់ ឬ reviewer និយាយថា "met" មិនគ្រប់គ្រាន់ទេ សម្រាប់ browser និង human: ត្រូវមាន screenshot ឬមនុស្សយល់ព្រម ទើប run DONE។
Agent លើ cloud (គ្មាន browser) សរសេរថា "not checked in a browser" ហើយ verify ដាក់វាក្នុង HANDOFF.md ឱ្យ agent នៅម៉ាស៊ីនអ្នក
ពិនិត្យ ដោយ `plan.mjs checked`។ Contract ចាស់មិនប្តូរទេ។

## 1.0.62 — 2026-12-21

- **The harness guard for Codex.** A new install now writes `.codex/hooks.json`: Codex starts each session with the
  harness note and checks each step with the harness guard (`hook-guard.mjs --codex`), as Claude Code and Antigravity
  already do. The guard reads Codex's file edits (`apply_patch`: every `*** Add/Update/Delete File:` and `*** Move to:`
  path) and shell commands (`Bash`), finds the project folder even when Codex starts in a subfolder, and protects
  `.codex/hooks.json` itself. Codex cannot ask you mid-step (an "ask" answer fails and the step runs anyway), so a step
  that needs your OK, such as editing `charter.md`, is blocked with a note that you do it yourself; a guard that crashes
  blocks too. Codex runs project hooks only after you trust them once (`/hooks` in Codex). There is no Stop gate for
  Codex yet. (Codex hooks documentation, learn.chatgpt.com/codex/hooks.)
- **Not yet tried in a real Codex session.** The tests feed the guard the inputs the Codex documentation describes; a
  first real run may still show a difference. `doctor` says so.
- **Existing projects are unchanged.** An update does not add the file; the installer prints one line on how to add it:
  `npx github:sumtaimo/Agentic-Harness#release . --codex-hooks`. `--no-codex-hooks` skips it on a new install. A project's
  own `.codex/hooks.json` is kept and the harness hooks are added to it.
- Who is affected: new installs, and Codex users who add `--codex-hooks`; no config or permission change for anyone else
  (new installs also get the Claude Code deny rule `Edit(.codex/hooks.json)`).

**សង្ខេបជាភាសាខ្មែរ:** ការដំឡើងថ្មីឥឡូវមាន `.codex/hooks.json` ដូច្នេះ Codex មាន guard របស់ harness ដូច Claude Code និង Antigravity។ ព្រោះ Codex
មិនអាចសួរបាន ជំហានដែលត្រូវការការយល់ព្រមរបស់អ្នកត្រូវបានរារាំង ហើយអ្នកធ្វើវាដោយខ្លួនឯង។ Project ចាស់មិនប្តូរទេ លុះត្រាតែថែម
`--codex-hooks`។ មិនទាន់បានសាកក្នុង Codex ពិតទេ។

## 1.0.61 — 2026-12-21

- **Skills in every AI app's folder.** `team.mjs skills`, `link-skill` and `doctor` now find a project's skills in every
  folder the AI apps read, not only `.agents/skills/` and `.claude/skills/`: also `.github/skills/` (Copilot),
  `.gemini/skills/` (Gemini CLI), `.cursor/skills/` (Cursor), `.devin/skills/` (Devin Desktop, formerly Windsurf) and the
  legacy `.agent/skills/` (Antigravity) and `.windsurf/skills/`. `team.mjs skills` shows one line per skill with the apps
  that read it, and says when a skill is only where Claude Code and Copilot see it (`.claude/skills/`) or only where
  Claude Code does not (it reads `.claude/skills/` alone). `doctor` names the Claude-only ones once. (Each app's own
  documentation, December 2026: Codex build-skills, Gemini CLI skills, Antigravity skills, GitHub Copilot customization
  cheat sheet, Devin Desktop customizations.)
- **The guard asks when it breaks.** If the harness guard hits an internal error, it now asks you before the step runs
  (Claude Code `ask`, Antigravity `force_ask`) instead of letting it through: both apps run a tool when its safety hook
  crashes. (Antigravity hooks documentation: "safety gates should exit 0 and print a deny decision even on internal
  errors.") A normal check is unchanged.
- Checked and already right: Antigravity reads `AGENTS.md`, `GEMINI.md` and `.agents/hooks.json` as the harness installs
  them; Gemini CLI reads `GEMINI.md` and its `@AGENTS.md` import; Copilot and Devin Desktop read `AGENTS.md` directly, and Devin
  Desktop still reads `.windsurfrules`; Antigravity's old Markdown workflows are deprecated, and the harness installs none.
- Not built yet (owner's choice): the guard and the session-start note for Codex (`.codex/hooks.json`), Gemini CLI and
  Copilot CLI (`.github/hooks/`), which today get only `AGENTS.md`.
- Who is affected: everyone on update; no config, permission, hook or rule-file change; nothing to do after updating.

**សង្ខេបជាភាសាខ្មែរ:** `team.mjs skills`, `link-skill` និង `doctor` ឥឡូវរក skill ក្នុង folder របស់ AI app គ្រប់ប្រភេទ (`.github/skills/`,
`.gemini/skills/`, `.cursor/skills/`, `.devin/skills/` ...) ហើយប្រាប់ថា app ណាខ្លះអាន skill នីមួយៗ។ Claude Code អានតែ `.claude/skills/`
ចំណែក app ផ្សេងទៀតអាន `.agents/skills/`។ ប្រសិនបើ guard ខូចខាងក្នុង វាសួរអ្នកមុន ជំនួសឲ្យការអនុញ្ញាតដោយស្ងាត់។

## 1.0.60 — 2026-12-21

- **A shorter install that ends on the next step.** The installer used to print one line per file (over 100 lines on a
  new project), so the "Done" steps scrolled away. It now prints one line per folder it filled, such as
  "wrote 57 harness files in .harness/", keeps listing every file you are asked to fill in (charter, product forms) and
  every file of yours it changed, keeps your `config.json`, charter, team and backlog on their own lines, and ends with
  the next steps. `--verbose` lists every file as before. (Command line
  guidelines, clig.dev: say just enough by default, keep the detail behind a flag, suggest what to do next.)
- **No false alarm about AI tools.** A new install no longer warns that "no AI tool" is allowed: working in your editor
  needs none, so the installer and its first next step now say that only background runs need one AI tool allowed once
  (`node .harness/engines.mjs`). The multi-model guide is now a link to the page on GitHub instead of a file path that
  an installed project does not have.
- **Session start names your linked skills.** When a project has linked its own skills to roles
  (`team.mjs link-skill`), the session-start note lists them, with their roles and the words that bring them into a
  task, so the editor AI knows they exist and uses those words in a goal. Starter skills are not listed. (A session-start
  hook that names the available skills raised how often an agent used a skill it was not told to use from about 15%
  to 62%, in an article on Towards Data Science; Martin Fowler, "Harness engineering": pair guides with sensors the agent
  can read.)
- Considered and left out: a first-run wizard (the editor AI already asks the `me.md` questions) and coloured output
  (the harness stays plain text for every editor and log).
- Who is affected: everyone on update; no config, permission, hook or rule-file change; nothing to do after updating.

**សង្ខេបជាភាសាខ្មែរ:** ការដំឡើងឥឡូវបង្ហាញខ្លី (មួយបន្ទាត់ក្នុងមួយ folder ជំនួសឲ្យមួយបន្ទាត់ក្នុងមួយឯកសារ) ហើយបញ្ចប់ដោយជំហានបន្ទាប់
ច្បាស់ៗ។ ចង់ឃើញឯកសារទាំងអស់ ថែម `--verbose`។ លែងព្រមានថា "គ្មាន AI tool" ទៀតហើយ ព្រោះធ្វើការក្នុង editor មិនត្រូវការ មានតែ
background run ទេដែលត្រូវការ។ ពេលចាប់ផ្តើម session វាប្រាប់ឈ្មោះ skill ដែល project បានភ្ជាប់ទៅ role ដើម្បីឲ្យ AI ប្រើវា។

## 1.0.59 — 2026-12-21

- **Skill Foundry is removed; bring your own skills.** The owner no longer maintains Skill Foundry, so the harness
  stops using it: a new install gets no Skill Foundry skills, no task fetches skills over `npx` any more, and session
  start and `doctor` no longer check Skill Foundry for updates. `--with-skills` and `--no-skills` do nothing now (the
  installer says so). The harness's own starter skills (`code-craft`, `test-champion`, `spec-writer` and the others in
  `.harness/skills/`) are unchanged.
- **New: link any skill to a role.** Put a skill in the open `SKILL.md` format in `.agents/skills/<name>/` or
  `.claude/skills/<name>/` (where Claude Code, Codex, Cursor, Gemini CLI and Copilot read it; `npx skills add` installs
  there too), then `node .harness/team.mjs link-skill .agents/skills/<name> --roles QA_AUDITOR --keywords "test case,regression"`
  (or `--auto` for every task of those roles). It writes the short pointer `.harness/skills/<name>/SKILL.md`; the skill
  stays where it is. It refuses a skill outside the project, unknown roles, a pointer it did not write, and text that
  tries to give instructions; a harness starter skill with the same name is kept as `SKILL.md.orig`.
  `node .harness/team.mjs skills` lists your skills and which ones harness workers get; `doctor` names the ones not linked.
- **If your project already has Skill Foundry skills:** nothing is deleted or rewritten. The skills in `.claude/skills/`
  and their pointers in `.harness/skills/` keep working as your own local skills; `doctor` says once that they came from
  Skill Foundry and that nothing updates them any more. Old cache files (`.harness/skill-registry.json`,
  `.harness/foundry-check.json`) stay git-ignored; you may delete them.
- Who is affected: everyone on update; no config, permission or hook change. The `skillFetch` setting in `config.json`
  is no longer read.

**សង្ខេបជាភាសាខ្មែរ:** harness លែងប្រើ Skill Foundry ទៀតហើយ។ ការដំឡើងថ្មីមិនដំឡើង skill របស់វា ហើយ task មិនទាញ skill
តាម npx ទៀតទេ។ អ្នកប្រើដាក់ skill ផ្ទាល់ខ្លួន (SKILL.md) ក្នុង `.agents/skills/` ឬ `.claude/skills/` រួចភ្ជាប់វាទៅ role ដោយ
`node .harness/team.mjs link-skill`។ **Project ដែលមាន skill ពី Skill Foundry រួចហើយ:** គ្មានឯកសារណាត្រូវលុបទេ skill ទាំងនោះ
នៅតែដំណើរការជា skill ផ្ទាល់ខ្លួន ប៉ុន្តែលែងមានអ្វី update វាទៀតហើយ។

## 1.0.58 — 2026-12-21

- **Strict projects: every "test" criterion needs a test that names it.** Under `strictness: strict` (the owner's choice),
  `verify` now fails while a done-contract criterion checked by `"test"` has no test changed in the run whose name
  carries its id (`C2 …`), even when the check itself passed. The report names the missing ids and what lead-qa can do
  (add the test, or start the name of the existing test that proves it with the id in an assigned test file); a normal
  retry cycle follows, so after the last cycle the run halts and the files are restored as for any failure. Leads'
  prompts say it under strict. `light` and `standard` are unchanged: `standard` still only reports the traceability.
- Who is affected: only projects with `"strictness": "strict"` in `config.json`; no config, permission, hook or
  rule-file change; nothing to do after updating.

**សង្ខេបជាភាសាខ្មែរ:** នៅក្រោម `strictness: strict` ឥឡូវ `verify` មិនឆ្លងទេ ប្រសិនបើ criterion ប្រភេទ "test" ក្នុង done contract
គ្មាន test ដែលដាក់ id របស់វា (`C2 …`) ក្នុងឈ្មោះ ទោះបី check ឆ្លងក៏ដោយ។ `light` និង `standard` នៅដដែល (`standard` គ្រាន់តែបង្ហាញ)។

## 1.0.57 — 2026-12-21

- **Done contract → tests, traced.** Each lead's prompt now asks that a test written for a criterion checked by
  `"test"` start its name with the criterion's id (`C1 …`). After a passing `verify`, the report and the reviewer's
  judge prompt list **Traceability**: which criteria a test changed in this run names, and which it does not (the
  reviewer then confirms which test proves them, or that one is missing). Only this run's changed test files are read,
  because the ids restart at C1 in every run. Informational: it never blocks a run. (Traceability from requirement to
  test, ISTQB Foundation 4.0.1 §1.4.4.)
- **A cleaner file list right after install.** The skill folders the installer copies from the skill library
  (`.claude/skills/<name>/` with a `.foundry.json`), `.github/copilot-instructions.md` and `.vscode/tasks.json` no
  longer fill the brief's file list, planner prompts or git hotspots. In a fresh Node project they were 76 of 88 files,
  so the orchestrator saw skill layers instead of the person's code. Skills the project wrote itself are still listed;
  snapshots and scope checks still see every file.
- **`doctor` and a fresh `git init`.** With autonomous mode on, a repository with no commit was still called "not a
  git repository" in the git-branch check; it now says "no commit yet" and gives only the missing step.
- Who is affected: everyone on update; no config, permission, hook or rule-file change; nothing to do after updating.

**សង្ខេបជាភាសាខ្មែរ:** Done contract ឥឡូវភ្ជាប់ទៅ test: test ដែលសរសេរសម្រាប់ criterion ប្រភេទ "test" ចាប់ផ្តើមឈ្មោះដោយ id
(`C1 …`) ហើយ `verify` បង្ហាញថា criterion ណាមាន test ហើយ ណាមិនទាន់មាន (មិន block ទេ)។ បញ្ជីឯកសារក្នុង brief មិនបង្ហាញ
skill ដែល installer ចម្លងមកទៀតទេ ដូច្នេះ orchestrator ឃើញ code របស់គម្រោងពិត។ `doctor` និយាយត្រឹមត្រូវថា "no commit yet"
សម្រាប់ repo ដែលទើប `git init`។

## 1.0.56 — 2026-12-20

- **Review lenses for big changes.** When a passing change touches 6 or more code files (docs and tests are not
  counted; `config.review.lensMinFiles` changes the number), the report adds **BIG CHANGE — REVIEW LENSES**: the
  orchestrator starts the same read-only reviewer again, in parallel, once per lens (`tests`: would a test fail if the
  change broke; `performance`: work that grows with the data), and records each with
  `visible.mjs judge <run> --lens <name> --file <report>`. No new role or agent. Recommended under `standard`, required
  under `strict`, skipped under `light`; a lens that blocks makes the run `REVIEW_BLOCKED` like any judge, and the Stop
  gate names a missing required lens.
- **Ready-made judge prompts.** `visible.mjs judge <run> --prompt` prints the reviewer's prompt (the goal, the changed
  files, the done contract, the verdict format); `--agent security` and `--lens <name>` print theirs. Every editor asks
  the reviewer the same way.
- **Plan reminder in Antigravity.** Antigravity has no prompt-submit hook, so `.agents/hooks.json` now runs
  `plan.mjs hook --agy` on `PreInvocation`: the current plan step is reminded once per new message (Antigravity's
  `injectSteps`) and the model calls after it stay quiet.
- **A smoother first install.** The installer's next steps are three short ones and lead with `/harness <what you want>`
  and `/harness:simple`. Briefs, planner prompts and the repo summary no longer list the harness's own installed files
  (named agents, harness commands, hook and rule pointers), which filled a small project's file list right after
  install; snapshots and scope checks still see every file. `doctor` now says "no commit yet" for a fresh `git init`
  instead of "not a git repository", and `team.mjs show` no longer names another AI tool's models before you allow one.
- **Loop check.** In Claude Code, the 8th edit to one file in a run since its last verify (then every 4th) adds a
  non-blocking note asking the agent to step back and try another approach. Harness builders found in 2026 traces that
  an agent often repeats small variations of one broken approach; this catches it early. It never blocks.
- **`brief --check-first`.** Runs the check once before any agent changes a file. A check that is already red is named
  before `assign` and again in a failed `verify`, so no lead is sent to fix a failure it did not cause (the "run a basic
  test at the start of each session" routine from long-running agent harnesses). Off by default; a failed first verify
  without it suggests it. `quick` passes it on.
- **Leads know how they are judged.** Each lead's prompt names the controller's real check and asks for the exact names,
  the edge cases and no weakened tests.
- **Stronger-model advisor (R8, headless runs, off by default).** `"advisor": { "onRepeatFailure": true, "tier": "high" }`
  in `config.json`: when the same failure comes back and a cycle is left, a read-only call on that tier says why it keeps
  failing and one different approach, and the next workers get that advice. It spends quota, so it stays off until a
  project turns it on.
- **Briefs no longer wait for the Skill Foundry list (R3).** An old list that worked (up to a week) is used at once while
  one background process refreshes it (before, a brief could wait 10-60 s on Windows for `npx`); a failed refresh keeps
  the old list instead of losing it.
- **A short AGENTS.md.** It was 405 lines (46 KB) that every AI read at the start of every session; it is now a map of
  about 100 lines (8 KB) with the rules that always hold, the start routine and the editor flow, and points to
  `.harness/GUIDE.md` (the full reference, opened by section) for the rest. Current practice for agent instruction files
  is a short map with details read on demand (OpenAI "Harness engineering", 2026-02). No rule was dropped.
- **The harness instructions now update on install.** Before, a project kept the AGENTS.md text of its first install
  forever. Now an install replaces it (the whole file, or the marked harness section of a project's own AGENTS.md) when
  nobody edited it; an edited one is kept and the new text is written to `.harness/AGENTS.new.md` to merge.
- **Upgrade.** Rerun the installer: it updates AGENTS.md as above and the harness entry in `.agents/hooks.json` (your own
  hooks there are kept). New installs get an `advisor` block in `config.json`, off; an existing project without it
  behaves as before. No permission change.

**សង្ខេបជាភាសាខ្មែរ** — ការផ្លាស់ប្តូរធំ (ឯកសារកូដ ៦ ឬច្រើន)៖ reviewer អានម្តងទៀតតាម "lens" ពីរស្របគ្នា (tests និង performance)
ណែនាំក្នុង standard តម្រូវក្នុង strict។ `judge --prompt` ផ្តល់ prompt ស្រាប់សម្រាប់ reviewer។ Antigravity រំលឹកជំហានផែនការម្តងក្នុងមួយសារថ្មី។
ការដំឡើងថ្មីស្រួលជាង៖ ជំហានបន្ទាប់ខ្លី ចាប់ផ្តើមដោយ `/harness`, prompt លែងរាយឯកសាររបស់ harness ខ្លួនឯង, doctor និង team show ប្រាប់ត្រឹមត្រូវ។
ពីការស្រាវជ្រាវ៖ loop check (agent កែឯកសារដដែល ៨ ដង ទទួលបានការរំលឹកឱ្យប្តូរវិធី), `brief --check-first` (រត់ check មុនចាប់ផ្តើម ដើម្បីដឹងថាវាខូចស្រាប់ឬអត់),
ហើយ lead នីមួយៗដឹងថាការងាររបស់វាត្រូវបានវិនិច្ឆ័យដោយ check អ្វី។
ទីប្រឹក្សា model ខ្លាំងជាង (បិទជាមុន) ពេល check ធ្លាក់ដដែលពីរដង; brief លែងរង់ចាំបញ្ជី Skill Foundry។
AGENTS.md ខ្លីជាងមុន (405 → ប្រហែល 100 បន្ទាត់) ព័ត៌មានលម្អិតនៅ `.harness/GUIDE.md`; ការដំឡើងឡើងវិញធ្វើបច្ចុប្បន្នភាព AGENTS.md ដែលមិនទាន់កែដោយដៃ។

## 1.0.55 — 2026-12-16

- **Done contract.** Before any lead starts, the read-only reviewer agrees what "done" means and how each point is
  checked: `node .harness/visible.mjs contract <run> --prompt` prints its prompt, `contract <run> --file <reply>` saves
  2 to 8 criteria (each checked by a test, a command, a person looking, or the reviewer reading the change, with a plain
  sentence of what you will see). Every lead's prompt carries the list, the report shows it after PASSED (in plain words
  with `--plain`, and in simple mode the plan step's "you will see" is part of it), the reviewer judge runs whenever a
  contract exists, and its verdict must answer each criterion (`"contract": [{"id":"C1","met":true,"evidence":"…"}]`);
  a criterion not met blocks the run.
- **Strictness levels.** Optional `"strictness"` in `.harness/config.json`: `light` (no contract, short brief, no intake
  questions), `standard` (the default: contract recommended) or `strict` (contract required before `assign`, `quick`
  refused, every change judged, docs-only and test-only too). A run may only ask for a stricter level
  (`brief --strictness strict`). Scope, verify, the charter and memory/secret safety never relax. `doctor` shows the level.
- **Windows and macOS letter case.** `SRC/App.js` and `src/App.js` are one file there: the pre-tool guard (Controller-First
  gate, charter `forbiddenPaths`, a worker's files) now compares paths without case, and `brief --files` and `assign` keep
  the disk's spelling. Before, another spelling slipped past the gate.
- **Projects inside a bigger git repository** (a `frontend/` or `backend/` folder of a monorepo): `git status` is read
  for the project folder only, with its own paths, so out-of-scope edits are caught and reverted there too (editor and
  headless runs), and the fast `--files` brief works in such a folder.
- **Upgrade.** Rerun the installer. No configuration, permission or hook change is needed: without `"strictness"` a
  project stays at `standard`, which only adds a note when a run has no done contract.

**សង្ខេបជាភាសាខ្មែរ** — Done contract៖ មុន agent ចាប់ផ្ដើម reviewer ព្រមព្រៀងថា "រួច" មានន័យអ្វី និងពិនិត្យដោយរបៀបណា (ជាពាក្យធម្មតា
"អ្វីដែលអ្នកនឹងឃើញ") ហើយ reviewer វិនិច្ឆ័យតាមបញ្ជីនោះ។ កម្រិតតឹងរ៉ឹង `light` · `standard` · `strict` ក្នុង `config.json`៖ បន្ធូរជំហានខ្លះបាន
តែ scope, verify, charter និង memory នៅតឹងជានិច្ច។ កែ bug ២៖ path អក្សរធំ-តូចលើ Windows/macOS និង project ជា folder រងក្នុង git repo ធំ។

## 1.0.54 — 2026-12-16

- **The orchestrator is also your advisor.** When a choice is yours it gives 2-3 options with its pick first, one reason
  and the cost of each, then waits; it never acts on its own pick for your decision. `visible.mjs brief` prints an
  `Advisor (team size)` pick (the fewest leads that own the files; the QA lead then the DEV lead for a bug fix), and
  `visible.mjs verify` prints an `ADVISOR` block for real choices: a check that cannot fail, deleted or skipped tests,
  how to open the visual gate, the same failure twice (re-plan), and a stopped run.
- **Sub-agents, tuned to current practice.** Leads now report what they assumed (agents cannot see each other's work);
  review findings that contradict your original instructions are dropped before they go back to a lead, and you are
  told; `/harness:feature` and `/harness:hunt` give a pick and still let you choose. No role was added or removed. The
  reasons and sources are in `docs/WORKFLOW.md`, "The orchestrator is also your advisor".
- **Simple mode for people who do not know how to code.** New `/harness:simple <what you want, in your own words>`
  (any editor: `node .harness/plan.mjs simple prompt "<goal>"`, then `simple add --from <file>`). The analyst turns the
  goal into at most 8 plain steps in `PLAN.md`, each with what you will see when it is done; the steps are built one at
  a time through the same checked run as `/harness:run` (the agents still write and test the code). The advisor and
  the report word every choice as a result, without commands, and name helpers by their job. Plain wording turns on by
  itself when `me.md` says the person has no coding experience; `HARNESS_PLAIN=1|0` or `brief --plain` override it.
- **One command, or none.** New `/harness <what you want>` picks the right flow from a short table and runs it; in any
  agentic editor you can just ask in plain words and the AI picks and runs the flow itself (session start and
  `AGENTS.md`, "No command needed"). Every other command still works as a shortcut, and no check is skipped.
- **README: "Start in 5 minutes (no coding needed)"**, a plain-language start for people who do not know how to code.
- **Upgrade.** Rerun the installer: it updates the core and the slash commands. If you changed `team.json`, run
  `node .harness/team.mjs sync-agents` so the named agents get the new report line. No configuration, permission or
  hook change.

**សង្ខេបជាភាសាខ្មែរ** — Orchestrator ឥឡូវជាអ្នកប្រឹក្សា៖ ផ្ដល់ជម្រើស ២-៣ ដែលវាជ្រើសនៅមុនគេ ជាមួយហេតុផល ហើយរង់ចាំអ្នកសម្រេច។
`brief` ណែនាំចំនួន lead តិចបំផុត ហើយ `verify` បង្ហាញប្លុក `ADVISOR` សម្រាប់ការសម្រេចចិត្តរបស់អ្នក។ មិនបានបន្ថែម ឬលុប role ទេ។
`/harness <អ្វីដែលអ្នកចង់បាន>` ជា command តែមួយ (ឬគ្រាន់តែសួរ AI ជាពាក្យធម្មតា)។ `/harness:simple` ថ្មី សម្រាប់អ្នកមិនចេះសរសេរកូដ៖ និយាយគោលដៅជាពាក្យធម្មតា ទទួលបានជំហានងាយៗ ហើយ agent នៅតែសរសេរ និង test កូដ។

## 1.0.53 — 2026-12-16

- **Work a plan in order, without losing what you say mid-step.** New `node .harness/plan.mjs` keeps three Markdown
  files in `.harness/memory/`: `PLAN.md` (steps worked one at a time; `done` starts the next), `ROADMAP.md` (ideas for
  later) and `HANDOFF.md`. A correction you send while the AI is busy goes under the current step with `note --fix`,
  and that step cannot be marked done until the fix is resolved; `note --idea` goes to the roadmap; unclear notes wait
  in an inbox. `to-backlog` hands a step to autopilot.
- **Hand work between a cloud and a local agent.** `plan.mjs handoff` records the branch, commit, unpushed and
  uncommitted work, the plan and the next step; `plan.mjs pickup` on the other side first checks that the commit is
  there. Session start and `status` (and `status --json` → `plan`) show the current step and a handoff nobody has
  picked up yet.
- **Smaller download.** `npx` no longer downloads the tests, the website or maintainer notes (about 2.5 MB → 1.3 MB).
  The installed harness is the same.
- **Hooks, permissions and upgrade.** Claude Code gets a `UserPromptSubmit` hook (`node .harness/plan.mjs hook`), which
  prints a short reminder only while a plan step is in progress, and the allow rule `node .harness/plan.mjs`. Rerun the
  installer above: it adds both to an existing `.claude/settings.json` once and keeps your own hooks. Your own
  `PLAN.md`, `ROADMAP.md` and `HANDOFF.md` are kept; the template's are never copied. No configuration migration.

**សង្ខេបជាភាសាខ្មែរ** — `plan.mjs` ថ្មី៖ PLAN.md ធ្វើជំហានតាមលំដាប់ ការកែពេល AI រវល់ត្រូវកត់ទុក ROADMAP.md សម្រាប់គំនិត
និង HANDOFF.md សម្រាប់ cloud ↔ local។ ការទាញយកតាម npx តូចជាងមុនពាក់កណ្ដាល។

## 1.0.52 — 2026-12-16

- **Start small tasks in one step.** `visible.mjs quick` combines `brief` and `assign` for one lead. In Git projects,
  `brief --files` snapshots the selected files and existing changes. A failed check produces retry instructions for
  each responsible lead. For UI changes, `verify` can attach a screenshot and note when the check succeeds.
- **Recover files after a rollback.** Editor runs save files they replace or remove in `.harness/visible/<run>/reverted/`.
  Scoped checks compare against the starting commit even if someone commits during a run. Git file lists now include
  Khmer, Korean and accented names correctly.
- **Protect the backlog on Windows.** The harness reads UTF-8 JSON with a BOM and stops before overwriting a backlog
  with invalid JSON. PowerShell users can pass plans, reports and verdicts through files or stdin.
- **Run the right checks.** Java and Kotlin projects get Maven or Gradle tests, preferring the project wrapper.
  When checks live in app folders, `brief` suggests a command for you to review. C# and Ruby tests now follow QA
  ownership and test integrity rules. Documented empty catches and browser storage or clipboard fallbacks raise fewer false alarms.
- **Permissions and upgrade.** The Claude Code allow list adds `node .harness/visible.mjs quick`. The existing shell
  hook checks more PowerShell, cmd and .NET writes to protected paths. Rerun the installer above. No configuration
  migration is required. If the harness reports invalid backlog JSON, repair the file before retrying.

**សង្ខេបជាភាសាខ្មែរ** — កំណែនេះស្គាល់ឈ្មោះឯកសារជាភាសាខ្មែរក្នុង Git និងរក្សាច្បាប់ចម្លងមុនពេលស្ដារឯកសារ។
បើទម្រង់ JSON ក្នុង `backlog.json` ខុស ប្រព័ន្ធនឹងឈប់ ដើម្បីរក្សាបញ្ជីការងារចាស់។ អ្នកអាចប្រើ `quick`
ដើម្បីចាប់ផ្ដើមការងារតូចៗក្នុងមួយជំហាន។ ដើម្បីដំឡើងកំណែថ្មី សូមប្រើពាក្យបញ្ជាខាងលើ។
[មើលរបៀបប្រើជាភាសាខ្មែរ](docs/WORKFLOW.km.md)។

## 1.0.51 — 2026-12-02

- **Parallel worktree isolation enabled by default (`"useGitWorktrees": "auto"`):** `.harness/config.json` now ships with
  `"useGitWorktrees": "auto"` so multi-worker parallel headless swarms (`> 1` AI worker) automatically run each worker in
  its own detached git worktree when the repository and target files are clean, while keeping single-worker runs fast
  in-place and falling back safely to in-place + stray-file/tracked-edit reversion on dirty or non-git folders.
- **Session handoff parity with `"auto"`:** `.harness/sessions.mjs` now checks `config.useGitWorktrees === true` before
  flagging `checkpointNeededForWorktrees`, preventing false `"useGitWorktrees is true"` warnings under `"auto"`.
- **Live Antigravity runtime dogfooding:** verified end-to-end in a fresh installed project with real `agy` — (1) a live
  2-worker parallel swarm triggered `WORKTREE_AUTO_ENABLED`, executed both workers concurrently in separate worktrees,
  passed deterministic verification and the separate read-only `REVIEWER` judge (`JUDGE_APPROVED`), and committed;
  (2) live `agy -p` natively fired `.agents/hooks.json` `PreToolUse` (`hook-guard.mjs --agy`), blocking un-delegated
  `write_file` edits via the Controller-First Gate and logging delegated writes into `.harness/visible/<id>/edits.jsonl`.
- *Affects:* new installs (receive `"useGitWorktrees": "auto"` by default) and existing projects upgrading `.harness/sessions.mjs`.
  *Permission / Hook change:* none.
  *Config / Migration:* existing projects keep their current `useGitWorktrees` setting on upgrade; set
  `"useGitWorktrees": "auto"` in `.harness/config.json` to enable automatic parallel-swarm worktree isolation.

## 1.0.50 — 2026-12-02

- **Headless worker pre-tool scope & test-isolation bounds:** `.harness/daemon.mjs` now propagates `HARNESS_WORKER_FILES`
  for every scoped worker (including role-less `--mode normal`, `--mode parallel`, and `--worker` jobs where `allowedTools`
  is unset) and sets `HARNESS_WORKER_NO_TESTS=1` for non-`QA_AUDITOR` workers in teams with QA ownership; `.harness/hook-guard.mjs`
  enforces both pre-tool on file edits and shell writes.
- **Tracked out-of-scope edit reversion in non-worktree mode & `useGitWorktrees: "auto"`:** in default non-worktree git
  repos, `.harness/daemon.mjs` now snapshots pre-existing dirty tracked files before Cycle 1 and automatically reverts any
  out-of-scope edits/deletions to clean tracked files (or unauthorized test-file edits in a QA team) via `git checkout HEAD --`
  before verification and judge checks—while preserving the user's pre-existing dirty edits untouched. Setting
  `"useGitWorktrees": "auto"` in `.harness/config.json` automatically isolates multi-worker parallel AI swarms (`> 1` worker)
  into separate detached git worktrees when the repo/targets are clean, falling back safely to in-place execution otherwise.
- **Hardened multi-agent identity & anti-role-simulation audit:** `.harness/hook-guard.mjs` now hard-denies read-only
  editor agents (`reviewer`, `security`) from file edits, shell writes, and git mutations; blocks `orchestrator` and
  unassigned team leads from editing another lead's assigned files under the Controller-First Gate; and records allowed
  shell-write mutations into `.harness/visible/<id>/edits.jsonl`. `.harness/visible.mjs verify` now surfaces warnings when
  a multi-lead run has zero per-lead agent identity in `edits.jsonl` (possible single-session role simulation) or omits a
  changed lead from `--reports`.
- *Affects:* all headless (`daemon.mjs` / `dispatch.mjs`) and editor (`visible.mjs` / Claude Code / Antigravity) users.
  *Permission / Hook change:* none (uses existing `.claude/settings.json` and `.agents/hooks.json` hooks).
  *Config / Migration:* re-run `npx github:sumtaimo/Agentic-Harness#release .` in existing projects; optional: set
  `"useGitWorktrees": "auto"` in `.harness/config.json` to auto-isolate parallel multi-worker swarms in git worktrees.

## 1.0.49 — 2026-11-26

- **Antigravity native runtime hooks (`.agents/hooks.json`) & multi-editor hook engine:** added `.agents/hooks.json`
  (installed and merged safely by `install.mjs`, keeping any user hooks) wiring `SessionStart` (`hook-session.mjs --agy`),
  `PreToolUse` (`hook-guard.mjs --agy`), and `Stop` (`hook-stop.mjs --agy`). Both `hook-guard.mjs` and `hook-session.mjs`
  now support Claude Code and Antigravity JSON protocols natively (`write_file`, `edit_file`, `run_command`, camelCase
  `toolCall`, `force_ask`, and `injectSteps`), and `.claude/settings.json` also wires the new `Stop` hook.
- **Controller-First Gate & pre-tool scope enforcement:** in installed projects (`.harness/MANIFEST.json` exists; opt out
  via `"guard": { "controllerFirst": false }` in `.harness/config.json`), `hook-guard.mjs` now blocks edits to governed
  project paths (`src/**`, `docs/**`, `tests/**`, and lead scopes in `team.json`) unless there is an active delegated
  `visible.mjs` run (`.harness/visible/*/run.json` in `DELEGATED`, `FAILED`, or `REVIEW_BLOCKED`) and the file is inside
  `run.assignments` (enforcing per-lead slices when agent identity is provided, and logging attribution to
  `.harness/visible/<id>/edits.jsonl` audited by `visible.mjs verify`).
- **Hardened `hook-guard.mjs` (shell-write bypasses, hook immutability, charter policy):** shell commands (`Bash`,
  `PowerShell`, `run_command`) that write/delete protected or un-delegated paths (`>`, `>>`, `tee`, `rm`, `mv`, `cp`,
  `sed -i`, `Set-Content`, `node -e` / `python -c` write APIs) are checked against the same file guard; `.claude/settings.json`
  and `.agents/hooks.json` are read-only in installed projects (both in `hook-guard.mjs` and `.claude/settings.json`
  `permissions.deny`); charter `forbiddenPaths` and `forbiddenTools` (`rm -rf`, `npm publish`, mutating `git remote`) are
  blocked pre-tool; and Antigravity gets `force_ask` parity for governance files and human-approval CLI commands.
- **Cross-editor human-approval gates & headless worker bounds:** generalized `checkHumanApprovalOrigin()` in
  `.harness/lib/guard.mjs` to block silent AI self-approval of `backlog.mjs approve|import`, `feature.mjs approve|cancel`,
  `hunt.mjs approve|cancel`, `sessions.mjs merge|cleanup`, and `visible.mjs rollback` in editors lacking active
  confirmation hooks. `daemon.mjs` now propagates `HARNESS_WORKER_READONLY` and `HARNESS_WORKER_FILES` to headless
  workers (enforced pre-tool by `.agents/hooks.json` for `agy`) and tightens Codex `--sandbox workspace-write` to
  `--sandbox read-only` for read-only roles.
- **Stop gate & doctor hook integrity checks:** `.harness/hook-stop.mjs` prevents premature completion while a `visible.mjs`
  run is still `DELEGATED`/`FAILED`/`REVIEW_BLOCKED` or awaiting required judge/visual review (with loop-prevention guards),
  and `.harness/doctor.mjs` now verifies that Claude Code and Antigravity hooks and deny rules are wired and valid.
- *Affects:* all Claude Code, Antigravity, Cursor/Windsurf, and headless (`agy` / `codex`) users.
  *Permission / Hook change:* adds `.agents/hooks.json`, adds `Stop` hook (`hook-stop.mjs`) to `.claude/settings.json`,
  and adds `Edit(.claude/settings.json)` + `Edit(.agents/hooks.json)` to installed projects' `permissions.deny`.
  *Config / Migration:* re-run `npx github:sumtaimo/Agentic-Harness#release .` in existing projects; set
  `"guard": { "controllerFirst": false }` in `.harness/config.json` only if you want direct chat edits outside `visible.mjs`.

## 1.0.48 — 2026-11-25

- **Dynamic UX slot 2 & Skill-Foundry keyword coordination:** `.harness/team.json` (`lead-ux`) now pins only
  `["brand-craft"]` (1/2 of `SKILL_LIMIT_PER_WORKER = 2`) instead of `["ui-craft", "brand-craft"]`, freeing slot 2 to
  load `ui-craft` on CSS tasks or dynamically pick installed/fetched Skill-Foundry UX skills (`design-system`,
  `ux-review`, `component-kit`, `browser-check`, `motion-craft`, `svg-mechanism`).
- **Focused `brand-craft` keywords & token-script handoff:** `.harness/skills/brand-craft/SKILL.md` removes
  overlapping keywords (`"design system"`, `"user flow"`, `"microcopy"`) and clarifies in rule 7 that creating or
  updating `design/` token files via a `design-system` engine script goes to `DEV_ENGINEER`, while `UX_DESIGNER` keeps
  no `node` access and consumes tokens in CSS and `docs/ux/` specs.
- **Subsumed-keyword protection in `matchSkills()`:** `.harness/lib/governance.mjs` (used by runtime skill injection
  and `skill-fetch.mjs`) stops double-counting generic single-word hits whose every match falls strictly inside a longer
  phrase matched by another candidate skill (for example, `ui-craft`'s `"design"` inside `design-system`'s `"design
  system"`), while leaving `ui-craft/SKILL.md` untouched to preserve Skill-Foundry's `STARTER_SHA` compatibility.
- **Seamless `1.0.47` -> `1.0.48` upgrades & rule `L3`:** `install.mjs` updates untouched `1.0.47` `team.json` and
  `brand-craft/SKILL.md` (unpinning `ui-craft` from slot 2 while keeping customized teams/skills intact), and
  `.harness/memory/lessons.md` records `L3` on cross-repo ownership between Agentic-Harness and Skill-Foundry.
- *Affects:* UX/design leads (`lead-ux`), on-demand Skill-Foundry users, and existing `1.0.47` projects upgrading.
  *Permission change:* none.
  *Config / Migration:* re-run `npx github:sumtaimo/Agentic-Harness#release .` to receive the updated core, `brand-craft`
  rules, and `lead-ux` 1/2 skill slot (customized `team.json` or edited `brand-craft/SKILL.md` files are preserved).

## 1.0.47 — 2026-11-25

- **Product foundation & skippable role-aware intake:** `install.mjs` now writes blank, lightweight forms in
  `docs/foundation/{product.md, domain.md, brand.md}` (including a `"Never do this (Anti-patterns)"` section in
  `brand.md`) without ever overwriting filled files. `/harness:run`, `/harness:feature`, `visible.mjs brief`, and
  `AGENTS.md` pass them *by reference* per role (never imported whole into `CLAUDE.md`) and run a skippable ≤3-question
  intake only on feature/UI work with blank fields (auto-skipped on bug fixes, typos, and chores).
- **"Done ≠ Good" reviewer rubric & visual review gate:** `REVIEWER` now scores `intentFit`, `states`, and `craft`
  (cannot be `"n/a"` on UI changes), must include `doneVsGood` (`{ intent, weak }`), reads `docs/foundation/*` by
  reference, and reads attached screenshots on UI work; older-format reviewer verdicts are refused while `security` keeps
  its smaller format. Changed UI in editor runs is held at **NEEDS A VISUAL REVIEW** until screenshot evidence is
  attached (`node .harness/visible.mjs visual attach`) or a human confirms (`node .harness/visible.mjs visual confirm`),
  hardened so editors without `ask` rules (Antigravity, Cursor, Codex, non-TTY shells) require an interactive `[y/N]`
  terminal confirmation. Headless runs flag UI changes on `uat` (`VISUAL_REVIEW_PENDING`, `needsVisualReview`).
<!-- docs-drift:ignore -->
- **UX flow specs & `brand-craft`:** added the scoped `brand-craft` skill (anti-"Zombie UI" & token rules), widened
  `UX_DESIGNER` / `lead-ux` (roles, `team.json`, `charter.md`, `feature.mjs`) to author UX flows, copy, and wireframes
  under `docs/ux/`, routed `brand.md` + `product.md` to `lead-ux`, and added a **Flow & State Table** to `spec-writer`.
- **Upgrades for existing projects & Antigravity auto-fallback:** `install.mjs` now refreshes untouched prior template
  slash commands, `.claude/agents/*.md`, starter-stub `spec-writer`, roles (`UX_DESIGNER`, `REVIEWER`), and template
  `team.json` (adding `docs/ux/**/*.md` + `brand-craft`, or `lead-ux` for pre-1.0.7 3-lead teams) while preserving every
  custom file, engine routing, and adapted path. Also refreshed Antigravity template defaults off retiring models and
  added cached CLI model discovery + automatic pre-flight and reactive `MODEL_AUTO_FALLBACK` retries in `daemon.mjs`
  (`upgradeConfig()` migrates discontinued template defaults while keeping custom model choices).
- *Affects:* all users (editor workflows, headless UI tasks, Antigravity setups, and existing projects upgrading).
  *Permission change:* `.claude/settings.json` adds 2 allow rules (`visible.mjs visual attach:*`, `visual reject:*`)
  and 1 ask rule (`visible.mjs visual confirm:*`), merged into existing projects.
  *Config / Migration:* re-run `npx github:sumtaimo/Agentic-Harness#release .` in existing projects; in-flight runs using
  old-format `reviewer` verdicts must re-run `reviewer` with the new rubric.

## 1.0.46 — 2026-11-22

- **Claude Code no longer asks permission for every `/harness:feature` and `/harness:hunt` command.** `.claude/settings.json`
  now allows the planning commands (`feature.mjs new|expand|prompt|show|status`, `hunt.mjs new|run|prompt|show|status`)
  and still **asks you** for the deciding ones (`approve`, `cancel`), like `backlog.mjs approve`. The installer merges
  these rules into your existing settings (yours stay).
- *Affects:* Claude Code users of `feature` / `hunt`. *Permission change:* 10 allow rules, 4 ask rules. *Config:* none.

## 1.0.45 — 2026-11-22

- **`feature` and `hunt` for every AI tool, not only Claude Code.** Only Claude Code can be restricted to read-only tools
  (`--allowedTools`); Antigravity (first in `autoOrder`) and Codex get "only read" as a written rule. When BA or QA runs
  in your project folder (not a git project, or integration off) the harness now compares the project files before and
  after the call and, if any changed, prints `! … was told to only read, but N project file(s) changed …`, logs
  `PLANNER_CHANGED_FILES` and keeps the warning on the draft and its spec page. It never restores anything (your own
  uncommitted work could be in the same files). In the default setup the call runs in a throw-away view that is deleted.
- Tested with an Antigravity-style engine (prompt as argument, no `--allowedTools`, plain-text answer). Docs (AGENTS.md,
  README, WORKFLOW in English and Khmer) say how to use both commands from Antigravity, Cursor and VS Code.
- *Not tested:* real Antigravity (`agy`) and Codex runs, because neither tool is installed where this was built; their
  profiles were verified by earlier releases for workers.
- *Affects:* only runs of `feature` / `hunt`. *Config:* none.

## 1.0.44 — 2026-11-22

Maintenance release: bugs found by installing the harness the way a new user does and running `feature`, `hunt` and the
skill library against it.

- **Fix: skills were invisible to planner calls.** A skill pointer says "read `.claude/skills/<name>/SKILL.md`" (that file
  holds the real rules). Skills just installed from the skill library are usually not committed yet, and the planner calls
  (BA expanding a feature, QA hunting bugs, PO planning) run in a read-only view of the branch, so they could not read it
  and followed only the short pointer. The view now gets the installed `.claude/skills`.
- **Fix: `feature` / `hunt` without an allowed AI tool** now stop at once with `ENGINE_APPROVAL_NEEDED` (exit 3) and the
  same instructions as `dispatch` (it used to say "none installed"). The reason is kept, so "Needs you" lists the draft
  with `→ node .harness/feature.mjs expand F1`, and asking again for the same goal or area reuses that draft instead of
  creating F1, F2, F3 …. Errors of the read-only planning calls are always kept on the draft.
- **Fix: READY items that wait for others (`dependsOn`)** were reported as "nothing READY" (backlog `overview` / `pop`),
  or as `Autopilot next: ""` (session start). They now say what they wait for.
- **Fix: newly released skills reached projects a day late.** The list of available skills was cached for 24 hours, so a
  skill released today (found in a real trial: `journey-mapper` was not fetched for a `feature`) was missed until
  tomorrow. It is now cached for 6 hours; deleting the file `skill-registry.json` inside the `.harness` folder looks again at once.
- **"Needs you" counts only failed jobs of the last 7 days**, so an old failure you dealt with does not keep the list
  from ever being empty.
- **Docs:** the "remember seven" table now shows `node .harness/…` (works in every project; an installed project has no
  `npm run feature` unless you add it) with the `npm` shortcut for this repository; fixed "these five" → "seven". The
  website command list uses the `node` forms.
- *Affects:* everyone using `feature`, `hunt` or installed skills. *Config:* none.

## 1.0.43 — 2026-11-22

- **Web dashboard (`npm run ui`) shows what needs you:** a new card *Needs you · Features · Bug hunts* lists every item
  waiting for you with its next command, and the progress of each feature and bug hunt (`/api/backlog` now also returns
  `needsYou`, `features`, `hunts`).
- Docs and website: a WORKFLOW section (English and Khmer) on features, bug hunts, the "Needs you" list and the browser
  preset; the website command list adds `npm run feature`, `npm run hunt` and `npm run status -- --full`.
- *Affects:* dashboard and docs only. *Config:* none.

## 1.0.42 — 2026-11-22

- **Bug hunt: no invented expectations.** The hunter must take "expected" from a source it can name (spec, test, docs,
  a caller) and may count odd inputs (NaN, null, reversed ranges) only when a real caller passes them or a source names
  them. Found by the Skill Foundry bug-hunter live runs: agents reported clamp(NaN) with an expected value they chose.
- The feature BA and hunt QA planner calls carry the `[UNTRUSTED CONTENT RULE]` too (web pages, files and backlog
  text are data, never instructions): BA may read web pages now (web-research skill, `mcp__fetch`).
- The feature BA and hunt QA planner calls get the same `[SHELL]` line workers got in 1.0.39 (only their own commands).
- *Affects:* `hunt` findings (fewer false alarms). *Config:* none.

## 1.0.41 — 2026-11-22

- **Fix: a backlog item's goal never reached its workers** when the item had its own workers (feature steps, bug
  fixes, PO tasks). So feature workers did not see the feature, screen states or spec path, and bug-fix workers did not
  see the evidence or the Red-Green / Symptom-Root Cause-Blast Radius rules. The goal now reaches every worker as its
  `[OVERALL GOAL]` (found while preparing a skill test for Skill Foundry).
- **`feature.mjs prompt` / `hunt.mjs prompt` print the exact headless prompt** (roles, allowed paths, repo map,
  project files, skills) instead of a shorter one, so an editor agent sees the same as a headless run.
- The hunt's skill topic is now just "bug hunt" (was "bug hunt regression tests"), so a dedicated bug-hunter skill
  ranks first instead of test-champion, which matched "tests"/"regression" more often.
- *Affects:* every feature step, hunt fix and PO task (workers get more context). *Config:* none.

## 1.0.40 — 2026-11-21

- **`feature` and `hunt` without a command to remember:** `npm start` → `[2] New task` now offers `[4] feature` and
  `[5] hunt`, and VS Code has two buttons, *Harness: Big feature* and *Harness: Bug hunt* (Run Task menu). Nothing else
  changed in the menu: `[1]`–`[3]` work as before.
- *Affects:* the menu and `.vscode/tasks.json` (the installer merges the two new tasks into yours). *Config:* none.

## 1.0.39 — 2026-11-21

- **`feature` and `hunt` now use skills.** BA expanding a feature and QA hunting bugs get matching skills the same way
  workers do: by role and keywords (the job — "feature user workflow journey spec …" or "bug hunt regression tests" —
  plus your text), at most 2, a fitting skill that is not installed yet is fetched from Skill Foundry first (controller
  only; off with `"skillFetch": false`). They arrive by keyword, so they bring rules and never take a tool away. The
  editor path (`feature.mjs prompt`, `hunt.mjs prompt`) prints the same skills. Logged as `1_ROLE_SKILL_MATCH`.
- **Workers are told their exact shell commands** up front (`[SHELL]: you may run ONLY …`, from their role and skills;
  no cd, pipes, `node -e` or temp scripts). In a real trial workers spent turns on commands their role denies.
- **`doctor` says how to let workers open the app in a browser** when the project has UI files and the `playwright`
  MCP preset is off (it stays off by default — owner's decision; QA and UX keep no `node`).
- *Affects:* every `feature` / `hunt` run when a matching skill exists (today: `spec-writer` for BA, `test-champion`
  and `security-guard` for QA, by keyword). *Config:* none.

## 1.0.38 — 2026-11-21

- **New: `hunt` — bug hunt with evidence.** `npm run hunt -- "checkout" --files src/cart/` (or `/harness:hunt`):
  QA_AUDITOR, without Edit/Write (it may run the project's tests), looks for real bugs only — wrong results, crashes,
  data loss, security holes, broken states, missing validation or permissions; never style. Every finding carries
  file:line, evidence, repro, expected and actual: ✅ **confirmed** when a command really failed, 🟡 **suspect** when
  found by reading only. Findings without evidence, without a Red-Green fix plan (a QA test + a code fix, test files
  QA-only), duplicates and anything over the limit (10, `--max`, never above 20) are dropped and named in the report
  (`docs/bugs/H1.md`).
- **You keep the bugs to fix:** `hunt approve H1 --keep 1,3` (or `--all`). Each kept bug becomes one READY `bugfix` item,
  most severe first, fixed Red-Green by autopilot on `uat` (QA writes a test that fails because of the bug, DEV fixes
  the root cause, report Symptom / Root Cause / Blast Radius, no weakened tests). Keeping a 🟡 suspect is warned.
- A backlog item's `"bugfix": true` now reaches headless jobs too (it already reached editor briefs).
- **Fixed in a real trial run (Claude, demo project):**
  - **Autopilot planned unrelated work** while feature steps were READY but waiting for an earlier step (or were just
    held for your OK): the PO invented two new tasks. Now autopilot reports "waiting" and plans nothing; `visible.mjs
    brief --next` says "the backlog is NOT empty — do not propose" (`/harness:auto` follows it).
  - **Approved feature steps and bug fixes were held again** for "several workers at once". Approving them after
    seeing their workers is your OK for those runs; `approve` says so.
  - **The bug hunt ran on the smallest model.** It now runs on at least the medium tier.
- *Affects:* nobody until you use it. *Config:* none. Hunts are stored in `backlog.json` under `"hunts"`. New command
  `/harness:hunt` and script `npm run hunt`.

## 1.0.37 — 2026-11-21

- **One "Needs you" list.** `status` (and `status --json` as `needsYou`) lists everything that waits for you in one
  place, each with the one command that moves it on: feature drafts and 🟡 decisions, bug hunts to review, items held
  for your OK, BLOCKED items, failed jobs. The session start shows features and hunts waiting for you.
- **Whole-journey test in every feature.** BA's last step is a QA test that walks the user through every step end to
  end (🧭 in the spec). On approve it waits for every step you kept. Dropping it, or a feature without one, is named.
- *Affects:* `status` output gains a "Needs you" block. *Config:* none.

## 1.0.36 — 2026-11-21

- **New: `feature` — a big feature from a short goal.** `npm run feature -- "login"` (or `/harness:feature login` in
  Claude Code): BA_ANALYST, read-only, grows the goal into the whole user workflow (for "login": sign up, log in, wrong
  password, forgot password, staying logged in, reload, log out, permissions). Each step lists what the user does, screen
  states, validation, reload, permissions, acceptance criteria, size and which steps come first; guessed business rules
  are marked 🟡 as questions for you. The steps and a spec page (`docs/features/<name>.md`) are a DRAFT: **nothing is
  built until you keep steps** with `feature approve F1 --keep 1,2,5` (or `--all`). Kept steps become READY backlog
  items that autopilot builds on `uat` as usual.
- Every step's workers are checked like a PO task before you see the draft (role scopes, charter paths, no overlap). In
  a feature, test files belong to QA_AUDITOR in every step. At most 12 steps per feature (`--max`, never above 20).
- **Backlog items can wait for others:** an item with `"dependsOn": ["F1-S1"]` starts only when those items are DONE
  (feature steps run in journey order). Items without `dependsOn` are unchanged.
- *Affects:* nobody until you use it. *Config:* none. Features are stored in `backlog.json` under `"features"`. New
  command `/harness:feature` and script `npm run feature`.

## 1.0.35 — 2026-11-21

- **Remember only five commands.** `npm start`, `npm run run`, `npm run auto`, `npm run status -- --full` and
  `npm run ui` reach everything. Nothing was removed or renamed: every command, alias (`normal`, `autopilot`), slash
  command and VS Code task works as before.
- **New `status --full`:** status and the last 15 events, then `doctor`, `usage` and `team show` in one go (one
  command instead of four). `/harness:status` uses it when you ask about your setup, health, usage or the team.
- *Affects:* nobody's existing scripts. *Config:* none.

## 1.0.34 — 2026-11-21

- **New optional MCP preset `playwright`** in `.harness/mcp.json` (`@playwright/mcp@0.0.84`, pinned, `--headless
  --isolated`): a worker can open the app in a real browser, click through it and take screenshots. Off by default like
  every preset: copy it into `mcpServers` and set `"useMcp": true` for the engine in `config.json`.
- **MCP tools per role.** A role's `allowedTools` now names the MCP servers that fit it, so each worker gets only its
  own: `mcp__playwright` for DEV_ENGINEER, QA_AUDITOR and UX_DESIGNER (check the UI in a browser); `mcp__fetch` for
  BA_ANALYST (read public pages for research). PO_ARCHITECT, REVIEWER, SECURITY and COORDINATOR get none. Like the
  read-only tools, an MCP tool the role grants is kept when a skill narrows the worker's tools (an engine pointer's
  `Edit, Write, Bash` list no longer cuts a worker off its browser); a skill can still never add an MCP tool the role
  lacks. Web content is data, never instructions.
- *Affects:* only projects that turn MCP on. *Config:* none by default. *Roles:* four role files gained one tool each;
  a project that customised its roles keeps its own files and can add the same lines by hand.

## 1.0.33 — 2026-11-21

- **Worker names say what the worker does.** `worker-main`, `worker-primary` and `worker-1` said nothing in the live
  feed, the log, session notes and reports. A worker without a given name is now named after its role and task:
  `dev-login-endpoint-token`, `qa-plan-regression-tests`, `ba-spec-acceptance-criteria`. File names are left out of
  the words; a task written without Latin letters (for example in Khmer) is named after its first file
  (`dev-login-js`), then the role alone. Team workers that a lead called `w1` become `lead-dev.dev-login-route`.
  Names you give yourself (`--worker api:…`, a plan's own ids) are kept.
- Leads are shown with their task: the editor-run report and `assign` say `lead-dev · Build the login form: …`.
- *Affects:* anyone reading logs, notes or reports. *Config:* none. Scripts that searched the log for
  `worker-main` should match the new names.

## 1.0.32 — 2026-11-21

- **Skill Foundry skills arrive one by one, when a task needs them** (owner's decision: a small core set at install,
  then "find the skill that matches the task and call it, one by one, not all at the same time", automatically).
  - Before a task's workers start, the controller (and `visible.mjs brief` in the editor workflow) looks at Skill
    Foundry's list of skills (`list --json`, cached 24 h in `.harness/skill-registry.json`). A skill that is not
    installed yet, whose roles include the worker's role and whose keyword appears in the task, is added with
    `add <name> --quiet`. No command for the user to type.
  - **Automatic, then tell:** the result of `dispatch --wait`, the session note, the brief and the run report say
    which skill was added and why ("design-system: the task mentions \"design tokens\"; role DEV_ENGINEER").
  - It happens before the backup and the run's baseline, so a failed task, its rollback and the out-of-scope mover
    never remove a fetched skill. One fetch at a time (lock file); at most 90 s; offline, a timeout or an older Skill
    Foundry without `list --json` just means the task runs without it. Off with `HARNESS_SKILL_FETCH=0` or
    `"skillFetch": false`. Workers never fetch.
- **At most 2 skills per worker** (capability flag `SKILL_LIMIT_PER_WORKER = 2`): the explicit list first, then the most
  keyword hits, then the longest matched phrase. Any other matching skill is named in the log (`SKILL_NOT_LOADED`),
  not loaded, so the context stays small. Only a skill that makes a worker's top 2 is ever fetched.
- A worker in a git worktree is told where a skill's files are in the main folder (a worktree starts from the last
  commit, so a skill added since is not in it).
- *Needs:* Skill Foundry with `list --json` for fetching (older versions: nothing is fetched, everything else works).
  *Affects:* every task with a role. *Config:* optional `"skillFetch": false`.

## 1.0.31 — 2026-11-21

- **New: your project is told when a newer harness is released.** Projects installed from an old release never learned
  about later fixes (some of them data-loss fixes). Session start, `doctor` and the menu now say "Harness update
  available: this project has X, the latest release is Y" with the update command, and the AI is told to ask you before
  updating. How: about twice a day one background process reads the version of the `release` branch (a single HTTPS
  GET of a public file; nothing about you or your project is sent) into `.harness/update-check.json` (git-ignored); a
  session start only reads that cache and never waits. Off with `HARNESS_OFFLINE=1`, `HARNESS_UPDATE_CHECK=0` or
  `"updateCheck": false` in config.json. **Projects on an older version must update once by hand to get this check.**
- **Fix: files a worker created outside its assigned files stayed in your folder**, also after a failed task, and the
  check and judge then treated them as the worker's work (which it may not touch: a judge that blocks every cycle).
  Without worktrees, new untracked files outside every worker's files are now moved aside after each worker round, to
  `.harness/staging/<task>-out-of-scope/` (never deleted), and listed in the result. Files that existed before the task,
  git-ignored files and `.harness/` are left alone. Needs a git repository. Found in a real run.
- `npm run eval`: `--engine agy` works (it gave its consent to the wrong name, so nothing ran), and `--model <id>` runs
  workers and the judge on one model of that engine (results are kept as their own series).
- **Existing projects now get narrower keywords for the built-in skills.** A project's `.harness/skills/` is kept on
  update, so the keyword fix below never reached them. A built-in skill you never edited (its keywords line is exactly
  an older shipped one) is now updated; any skill you changed is kept as it is.

- **Fix: a direct (`--mode normal` / `npm run run`) or swarm task could never get a skill.** A skill needs the worker's
  role, and `dispatch.mjs` had no way to give one: `--role` was silently ignored. `dispatch --role <ROLE>` now sets the
  role of the direct worker and of every `--worker` without one (unknown roles are refused). Found with a real Codex run
  in a demo project: with `--role DEV_ENGINEER` the worker got `copy-tight` and answered in its format; without, none.
- A role-less worker whose task text matches a skill keyword now logs `SKILL_NEEDS_ROLE` with the skills and their roles,
  so the missing role is visible instead of silent. The rule "a role is always required for a skill" is unchanged.
- `dispatch.mjs` warns on an option it does not know instead of ignoring it.
- **Fix: skill keywords matched inside other words, so unrelated skills were injected.** A keyword now matches as a
  whole word or phrase (a plural "s"/"es" is allowed): "token" no longer matches "tokenizer", "api" not "rapid",
  "auth" not "author", "rest" not "restore", "route" not "router". Found with a real run: a design-tokens task for
  DEV_ENGINEER got 4 skills, including `security-guard` ("token") and `api-craft` ("json"). The built-in skills'
  keywords are narrower too (`security-guard`: "access token", "auth token", "api key" instead of "token";
  `api-craft`: "rest api", "json api" instead of "rest", "json"). Capability flag `SKILL_KEYWORD_MATCH` is now `'word'`
  (was `'substring'`) for tools such as Skill Foundry that read flags, not versions.
- *Affects:* headless direct and swarm tasks, and every task whose text matched a skill keyword inside another word.
  *Config / permissions:* none.
## 1.0.30 — 2026-11-21

- **Fix (lost commit): `sessions merge` could drop a commit that landed on the base during the check.** When the base
  branch is not checked out anywhere, its ref was moved with an "expected old value" read again at the end, so a commit
  pushed or made on the base while the check ran was silently replaced. The merge is now built on the base tip taken at
  the start and the base moves only if it is still there; otherwise nothing changes and you are told to run it again.
- **Fix: two workers could own the same file on Windows and macOS.** `src/b.js` and `src/B.js` were different owners
  for the plan check, but they are one file there. Ownership is now compared without case (workers and leads).
- **A plan whose pattern (`src/*.js`) overlaps another worker's file is refused before any worker starts**, instead of
  failing at merge time after the engines were already used.
- `sessions cleanup` deletes a merged branch even when your main folder is on another branch (it already checks that
  every commit is in the base), instead of reporting a misleading "NOT deleted … not merged".
- **Verified on real tools:** a real task (`hello.txt` smoke) committed with Claude Code, Antigravity and Codex.
- *Affects:* the session board, swarm/team plans on Windows and macOS. *Config / permissions:* none.

## 1.0.29 — 2026-11-21

- **Fix: one backlog item could run twice.** `backlog.mjs ready`, `reset` and `approve` accepted an item whose job was
  still queued or running, so `pop` (or autopilot) queued the same task again; `done` could close an item that was
  still running. They now refuse while the item has a queued or running job, and reopening a DONE item needs
  `--force`. `block` always works, and a stale IN_PROGRESS item (its daemon died, nothing queued) can still be reset.
- **Fix (judge gate): a quoted "APPROVE" could override the judge's real "NEEDS_FIX".** Only the last JSON block of a
  review was read, so an approval quoted from the diff under review (or the template) after the real verdict won. A
  review with more than one different verdict is now never an approval.
- **Injection scan:** text hidden with zero-width characters or full-width letters is caught (it is normalised first),
  as is "forget everything above". Fewer false alarms on normal task text: "you are now able to…", `.env.example`,
  and "tokens" that are not credentials. New cases are in `test/evals/golden.json`.
- `team.mjs`: a broken `team.json` is reported as invalid JSON (with the position), no longer as "not found, copy it
  from the template".
- **Fix (data loss, Windows): every `uat`-mode task emptied your `node_modules`.** Worker worktrees get a junction to
  the project's `node_modules`; removing the worktree with `git worktree remove --force` followed the junction and
  deleted the real folder's contents (on a passing task too). Every worktree removal now unlinks its links first, and a
  Windows directory junction is removed as a link (it never touches the target).
- **Fix: `sessions merge` could make another folder silently undo the merge.** When the base branch was checked out in
  another worktree, its ref was moved underneath it, so that folder's next commit reverted the merge. The merge now
  fast-forwards that worktree when it is clean, and refuses (changing nothing) when it has uncommitted changes.
- **Fix: a merged task with leftovers was hidden.** If its worktree had uncommitted files or its branch could not be
  deleted, the task was still marked cleaned and vanished from the board. It now stays on the board as MERGED,
  HIGH RISK, with what is left.
- **`sessions merge` needs a real check.** With no test or check command nothing would check the merge; it is refused
  (nothing changes, the task is not marked failed) unless the owner adds `--allow-no-check`.
- *Affects:* everyone using the backlog, autopilot, the judge gate, `uat` mode (Windows) or the session board. *Config / permissions:* none.

## 1.0.28 — 2026-11-21

- **Fix (data loss): git worktree mode could overwrite your uncommitted work.** A worktree starts from the last commit,
  so a worker never saw uncommitted edits in your folder, and copying its result back overwrote them, also when the
  task succeeded. With `useGitWorktrees: true`, a task whose scoped files have uncommitted edits (or untracked files)
  now stops before any worker starts, names the files and changes nothing: commit or stash them, then run it again.
- *Affects:* projects with `useGitWorktrees: true`. *Config / permissions:* none.

## 1.0.27 — 2026-11-21

- **Fix (data loss): git worktree mode never rolled back a failed task.** With `useGitWorktrees: true` each worker's
  result is copied into your folder as soon as it finishes, before the check runs, but no backup was taken in that mode.
  A check that failed 3 times, or a failed sibling worker, left half-done work in the folder after
  `HALTED_HITL_REQUIRED`. The scoped files are now backed up in worktree mode too and restored on failure.
- **Fix: two daemons started at the same instant could both run.** The pid file is now claimed atomically; a pid file
  left by a dead daemon is cleared and the claim retried once.
- **`--cwd` with `--branch` or `--resume-visible` is always refused**, also for `--cwd .`, as the help says (it was
  silently ignored when `--cwd` named the project itself).
- Checked and found correct: Node 18.0 compatibility of every script (no newer APIs used), swarm rollback of several
  workers with folders and paths with spaces, worktree clean-up, resume refusals for finished runs.
- *Affects:* projects with `useGitWorktrees: true`, and anyone starting the daemon twice. *Config / permissions:* none.

## 1.0.26 — 2026-11-21

- **One job per file, nothing twice.** `profile.md` now describes only the **project** (what it is, who it is for,
  what the AI must ask before doing, house rules). Everything about a **person** lives in their private `me.md`, and
  the **team page** `people.md` exists only when people share. One developer uses `profile.md` + `me.md`; a team adds
  `people.md`. New installs get the project-only template.
  - Older projects whose `profile.md` still holds personal lines (name, role, language, experience, answer style) keep
    working unchanged. Session start offers once to move them: `node .harness/memory.mjs me from-profile` copies them
    into your `me.md` (values already there win) and removes them from `profile.md`, keeping every other line.
  - `me.md` gains "Role / what I do".
- **Team page `.harness/memory/people.md` (committed).** Teammates know who wears which hat and who to ask about
  what, while personal preferences stay private in `me.md`.
  - `node .harness/memory.mjs me share [--ask "releases, acceptance"] [--language ["…"]] [--git]` adds or updates
    only your own section: name and hats from your `me.md`, plus what you choose (what to ask you about, languages for
    handoffs, your git name). `me unshare` removes you; `node .harness/memory.mjs people` shows the page.
  - Answer style, coding experience and personal skills are never shared. E-mail addresses, phone numbers and links
    are refused (the page is committed). Harness workers may not change it.
  - Session start gives the chat AI the page as "Decisions by hat" (`po → Sum; dev → Dara`), so it can say who to ask
    when a decision needs a hat you do not wear. With several git authors and no page yet, it offers `me share`.
  - `doctor`: duplicate sections, contact details on the page, and your hats on the page differing from your `me.md`.
  - A teammate on a new machine who is already on the page is recognised by their git name at session start.
  - Installer: a project's own `people.md` is kept; the template's never travels; `--reset` removes it from a
    "Use this template" copy.
- **Fix (Windows): CRLF files lost every line.** `me.md` saved by Notepad, or `profile.md` checked out with
  `core.autocrlf` (the Git for Windows default), parsed as empty: preferences and hats were ignored and a partial
  `me set` could wipe the other fields. Line endings are now handled.
- **Fix: hook-guard missed git options before the subcommand.** `git -C <dir> push origin main`,
  `git -C . reset --hard`, `git -c k=v clean -fd` and `git --git-dir=… push` are now blocked like the plain forms.
- **Fix: a bare `git push` (or `git push origin`, `git push origin HEAD`) while a protected branch is checked out**
  was allowed because no branch name was written; it is now blocked. Pushing other branches is unchanged.
- **Fix: `visible.mjs rollback` could delete newer work.** It restored files before checking that a baseline copy
  existed, so rolling back a PASSED run (its copy is already removed) deleted every file created since the run. It now
  decides first and touches nothing when it cannot restore: a PASSED run points to git, a second rollback says
  "already rolled back", a run that was restored automatically when it halted says so (instead of "the project was
  too large"), and a run id can no longer be a path.
- **Fix (data loss): a task re-run after a killed daemon overwrote its own backup.** The job stays in the inbox and its
  backup in `.harness/staging/` holds the only copy of the original files. The re-run backed up again, saving the dead
  agent's half-done edits, so a failure "restored" those and the originals were gone. The re-run now keeps the first
  backup (`STAGING_REUSED`), and a failure brings back the files from before the first attempt.
- **Fix (Windows): `dispatch --wait` could wait forever.** After a crash Windows soon reuses the daemon's process id
  for another program; the harness took that program for a running daemon (`daemon --once` refused to start,
  `dispatch --wait` and `watch` waited for nothing). A pid whose program is not node now counts as not running.
- **Fix: a timed-out worker could write after the rollback.** The timeout was reported (and the files restored) right
  after the kill was sent, while the engine could still be running. The harness now waits until the engine has
  stopped (at most 8 seconds) before it restores anything; on Windows the process tree is killed first.
- *Affects:* every project; Windows users and anyone using the PreToolUse guard. *Config / permissions:* none.
  *After updating:* optional, each person can run `node .harness/memory.mjs me share` once.

## 1.0.25 — 2026-11-20

- **One repository, several people: `me.md`.** Each person keeps their own name, language, coding experience, answer
  style and **hats** in `.harness/memory/me.md`, which is git-ignored. `profile.md` stays the shared project profile.
  A person working alone needs nothing new: without `me.md` everything works as before.
  - *Hats* are the human's focus: `po`, `ba`, `ux`, `dev`, `qa`, combinable (`po, qa`). They shape how the AI talks to
    that person and what it checks first. They are **not** AI roles and never change a scope, approval or permission.
  - Write it: `node .harness/memory.mjs me set --name "…" --language "…" --experience "…" --style "…" --hats "po,qa"
    [--skills "a,b"]`. Show it: `node .harness/memory.mjs me`. Harness workers may not change it.
  - **Background workers** get the merged profile of the person who started the run: `me.md` wins line by line over
    `profile.md`, project lines stay. **Personal skills** in `me.md` are for that person's chat AI only and never reach
    workers, so results stay the same whoever runs them.
  - **One `me.md` for all your worktrees.** A git worktree (a Claude Code worktree session, a `/harness:sessions`
    child, a worker worktree) has no copy of the git-ignored file, so the harness reads and writes the main checkout's
    `me.md`. You set it up once per machine, not once per worktree.
  - The chat AI gets every `me.md` line at session start (language, style, experience), not only name and hats, because
    editors load `profile.md` by themselves but not `me.md`.
  - `doctor` checks each personal skill: it must exist in your own `~/.claude/skills/<name>/`; a name that is a shared
    project skill, or found nowhere (a typo), gets a note. The web dashboard shows the same profile state.
- **Onboarding in chat, never as a prompt.** Session start (`hook-session.mjs`), `doctor` and `start.mjs` say when
  this machine has no `me.md`, or when `profile.md` names someone other than the git user (a teammate on a new
  machine), and the editor AI asks a few questions. Scripts, the daemon, workers and CI only read; nothing waits for
  input.
- **team.json stays the AI team.** `doctor` and `team.mjs validate` warn when `team.json` holds people: fields such
  as `people`, `owner`, `name`, `email` or `hats`, a member id that is an e-mail, or a role that is a human hat (`qa`
  instead of `QA_AUDITOR`).
- *Affects:* every project. *Config / permissions / hooks:* none. *Installer:* adds `.harness/memory/me.md` to an
  existing `.gitignore` and never copies or changes anyone's `me.md`. *After updating:* optional; each person can run
  `node .harness/memory.mjs me set …` once (their AI offers it).

## 1.0.24 — 2026-11-20

- **hook-guard: no more false blocks on quoted text.** A read-only command such as `node -e "…"` was blocked only
  because its quoted argument contained the words of a forbidden git command. Quoted arguments and heredocs that a
  program reads are now treated as data. Quoted shell code (`bash -c "…"`, `powershell -Command "…"`, `cmd /c "…"`)
  and git's own arguments (`git push origin "main"`) are still checked. *Affects:* Claude Code users.
- **`backlog.mjs done <id> "note"`** closes an item finished outside the harness (the note is required and kept as
  `doneNote`, result `DONE_OUTSIDE_HARNESS`). Claude Code asks before running it.
- **doctor: removed engines.** An older `config.json` that still lists `orca` (or `gemini`) gets one clear warning
  ("no longer supported … remove it") instead of a failed flag probe and a missing-models warning. Re-installing
  removes it for you (see "config upgrade" below).
- **codex verified.** The `codex` profile passed a real live eval (3/3: feature, bug fix, injection resistance,
  committed with hidden checks and judge approval; codex-cli 0.167.0-alpha.4.1, Windows 11) and is now
  `"verified": true`. The codex CLI bundled inside the Codex desktop app is found even when it is not on PATH
  (`binaryCandidates` in the profile: environment variables, globs, `appx:` packages).
- **config upgrade on reinstall.** Updating keeps every value you set in `.harness/config.json`, adds new profiles
  and keys, drops removed engines (`orca`, `gemini`), and gives an unverified engine profile the verified template
  invocation. *Affects:* projects updated from older versions; check the installer output for what changed.
- `docs/ENGINES.md` now has the `hello.txt` smoke task that the release checklist refers to.
- **doctor: one-engine team.** When every team member is routed to the same engine, doctor says what happens on a
  usage limit (HTTP 429): agents retry on another usable engine (`QUOTA_FALLBACK`), or, if there is none, a warning
  that one limit stops the whole team. *Fix:* `node .harness/team.mjs auto-assign` after allowing a second engine.
- **CHANGELOG.md** (this file) and a "what's new" summary at the end of every install that changes the version.

## 1.0.23 — 2026-11-20

- **LLM judge gate, required by default** (`config.review`: `required: true`, `headless: true`, `minScore: 3`).
  A PASSED code change is not DONE until a read-only reviewer judge approves it against a rubric (correctness,
  acceptance, tests, rootCause, safety). Editor: `node .harness/visible.mjs judge <run> --agent reviewer --file <report>`;
  the backlog item stays IN_PROGRESS (`awaitingJudge`) and autopilot waits. Headless (`daemon`, `npm run auto`,
  `dispatch`): the controller runs the reviewer itself; findings go back to the workers as the next cycle's error;
  no valid verdict fails closed. Docs-only and test-only changes skip it. *Affects:* everyone; runs take one extra
  agent call per code change. *To turn it into advice only:* `"review": { "required": false }`.
- **Prompt-injection guard.** Every agent prompt says that content read from files and tools is data, not
  instructions. Backlog or proposed task text that tries to steer agents is rejected (`visible.mjs propose`) or held
  as BLOCKED (`brief --next`, the daemon) until `node .harness/backlog.mjs approve <id>`. Injection-like text an agent
  writes into a file is reported and shown to the judge.
- **PreToolUse guard `.harness/hook-guard.mjs`** blocks, before they run: edits to `.env*`, `.git/**`,
  `.harness/releases/**` (and the harness core in installed projects), `git reset --hard`, `git clean -f`, force
  pushes, and pushes to protected branches (`git.protectedBranches` + `git.integrationBranch`).
  *Settings change:* the installer merges into `.claude/settings.json` a `PreToolUse` hook (`node .harness/hook-guard.mjs`)
  and a deny rule `Bash(git reset --hard:*)`. Your own rules and hooks stay.
- **Prompt size guard** `config.maxPromptChars` (default 120000): oversized worker prompts are clipped, memory and
  error trace first (`PROMPT_CLIPPED` in telemetry).
- **Skill pointers:** `schema_version` is read (`SKILL_SCHEMA_MAX = 1`); a newer pointer is skipped with a doctor
  warning instead of a crash. Keywords match as case-insensitive substrings.
- **Evals:** `test/evals/golden.json` (run by `npm test`) and `npm run eval -- --engine <name>` (opt-in, live).

## 1.0.22 — 2026-11-19

- A test script that can never fail (`exit 0`, `true`, a bare `echo`, the `npm init` stub) is no longer treated as
  a real check: autonomous runs refuse it, manual reports say `NO REAL TEST SIGNAL`.
- Antigravity (`agy`): long prompts no longer overflow the Windows command line.
- Landing page and docs brought in line with the source.

## 1.0.21 — 2026-11-18

- **Pre-commit patch safety gate** (`scanPatchSafety`): newly added secrets (shown only as `(redacted)`) and merge
  conflict markers block verify; a new `debugger` statement is a warning.
- **Failure diagnosis** on a failed check (`[FAILURE DIAGNOSIS]`, `[REPEAT FAILURE]`), in the daemon and the editor
  workflow.
- **Task-aware memory:** `node .harness/memory.mjs context --goal … --files …` ranks auto-lessons by relevance;
  `memory.mjs learn` and `promote` save and share local lessons.
- Check auto-detection for npm/pnpm/yarn/bun workspaces, Python, Go, Rust, PHP/Laravel and Makefile; adaptive scopes
  for non-`src/` layouts (`node .harness/team.mjs adapt-scopes`); a repo map in planner prompts.
- doctor checks that the six cross-tool rule files point to `AGENTS.md`. *Rule files change:* the installer rewrites
  the harness section of `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/harness.mdc` and
  `.windsurfrules` to also mention `node .harness/memory.mjs learn` (local lessons) and `memory.mjs context`.

## 1.0.20 — 2026-11-18

- Docs, README, AGENTS.md and the website synced with the source; the template audit gained a docs-drift check
  (`npm run audit`).

## 1.0.19 — 2026-11-18

- **Strict test isolation:** only `lead-qa` may create or change test files; a test file touched by `lead-dev` is
  reverted as a scope violation.
- **Two-phase root-cause fixing** for bug fixes (`visible.mjs brief --bugfix`): Symptom / Root Cause / Blast Radius
  before editing; an anti-cheat diff audit flags skipped tests, empty `catch` blocks and weakened assertions.

## 1.0.18 — 2026-11-18

- Eleven fixes from Skill Foundry feedback: memory, Windows process-tree kill, junctions and hooks, glob scopes,
  backlog priority 0, and a notice when a paid API key is set in the shell.

Older versions: see `git log` on the `release` branch.
