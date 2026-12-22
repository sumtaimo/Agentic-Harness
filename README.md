# Agentic Harness

A reusable, **zero-dependency** harness that runs AI coding agents in the background of your
editor (VS Code, Antigravity, Cursor, Windsurf), checks their work automatically, **undoes their
changes if they fail**, keeps a **memory** of how you like to work, and can **work through a
backlog on its own** as a governed "act as me" controller with PO / BA / DEV / QA / UX roles (plus read-only `reviewer` and `security` audits).
You can use it without being able to code.

## Start in 5 minutes (no coding needed)

You do not need to know how to code. The AI agents write and test the code for you; you say what you want and make the
decisions.

1. **Install once.** You need Node.js 18+ and git. In your project folder, run:
   `npx github:sumtaimo/Agentic-Harness#release .`
2. **Open your project** in Claude Code or Antigravity (or Cursor, VS Code with an AI agent).
3. **Say what you want, in your own words.** For example: "a page where customers can book a table". In Claude Code you
   can also type `/harness <what you want>`. You do not need to learn any other command.
4. **Check the plan.** The AI writes a short plan in plain steps, each with what you will see when it is done, and asks
   you to confirm before it starts.
5. **Let it work.** It builds one step at a time and runs the tests and checks itself. A step only counts as done when
   the real checks pass; if they fail, it tries again or undoes the change.
6. **Decide when asked.** When there is a choice, the AI gives 2 or 3 options with its pick first and one reason. You
   just say yes, or pick another.
7. **Change your mind any time.** If you have a new idea or a correction while it is busy, just say it: it is written
   down in the plan (or in the roadmap for later), not lost.

Tell it once that you do not code (it asks your name, language and experience the first time), and it will talk in
results you can see instead of technical words.

## Quick Install (1-Minute Setup)

You need **Node.js 18+** and **git**. The harness has no packages to install.

**Option A: a brand-new repo (GitHub "Use this template")**

1. On this repo's GitHub page, click **Use this template** → **Create a new repository**.
2. Clone your new repo.
3. A template copy is an exact copy of this repo, including its owner's settings. Reset them before you start:
   - `.harness/memory/profile.md`: describe YOUR project (or run `node install.mjs --reset .`, then tell your AI "Read AGENTS.md and fill in the project profile").
   - `.harness/memory/people.md` (if there is one): it lists the template owner's team; `--reset` removes it.
   - `.harness/memory/lessons.md`: remove rules you don't want, with `node .harness/memory.mjs forget L1`.
   - `.harness/charter.md`: write your own "Project objectives" and choose `- autonomous: on` or `off`.

   Or do all of that in one command, inside your new repo:

   ```bash
   node install.mjs --reset
   ```

   It resets only those owner files: a blank profile, no taught rules, placeholder objectives, `autonomous: on`
   (add `--autonomous off` to keep it off), no removed engine profiles (Gemini, Orca), and an empty backlog. Nothing else changes, and
   it prints the `git checkout` command to undo it (in a git repo). From any project that already has the harness, the same works
   with `npx github:sumtaimo/Agentic-Harness#release --reset`.

**Option B: add it to an existing (or empty) repo, in one line**

Run this inside your project folder:

```bash
npx github:sumtaimo/Agentic-Harness#release .
```

Autonomous mode is **on** by default (it only runs READY tasks you add). To install with it **off**:

```bash
npx github:sumtaimo/Agentic-Harness#release . --autonomous off
```

The installer never overwrites your files and is safe to re-run. A new project gets a blank profile, no taught
rules, an empty backlog and placeholder charter objectives.

**Check the install**

```bash
node .harness/doctor.mjs
```

Then log in to the AI CLIs you use (`claude`, `agy`, `codex`) and run doctor again. See
[`docs/ENGINES.md`](docs/ENGINES.md).

```
 you ──► "New task" ──► 1 PLANNER ──► 2 EXECUTOR (1 or many AI workers) ──► 3 VERIFIER ──pass──► 4 COMMITTED
          (goal)        (AI can split          ▲                                │
                         the goal)             └──── fail: error fed back ──────┤ (max 3 cycles)
                                                                                └──► HALTED: files restored,
                                                                                     a human decides
```

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ TOPOLOGY: SWARM-MESH (2W) [CLAUDE]                     CYCLE: 1/3 | LOCKS: 2 │
│ PHASE:    2_EXECUTOR_SWARM                            UPTIME: 42s | PID: 1273│
│           1_PLANNER > [2_EXECUTOR_SWARM] > 3_VERIFIER > 4_COMMITTED          │
├──────────────────────────────────────────────────────────────────────────────┤
│ TASK:    Create greet.js and shout.js                                        │
│ PLAN:    AI planner → 2 worker(s): greet[greet.js]  shout[shout.js]          │
│ SWARM:   1/2 worker(s) finished (last: greet)                                │
│ VERIFY:  Check: npm test  (auto-detected from package.json scripts: test)    │
│ QUEUE:   0 waiting  |  MEMORY: 4 taught rule(s), 1 auto lesson(s)            │
├──────────────────────────────────────────────────────────────────────────────┤
│ ENGINES: CLAUDE✓ ANTIGRAVITY· CODEX·   (✓ installed)                         │
│ LOGS: .harness/telemetry.log                       MEMORY: .harness/memory/  │
└──────────────────────────────────────────────────────────────────────────────┘
  ➜ AI workers are working. Their files are locked so they cannot collide.
```

---

## How it works — the workflow

```
 YOU give a goal (or the backlog already has READY tasks: autonomous mode is ON by default)
  │
  ▼
 CONTROLLER   .harness/  — plain scripts and rules; the only part that enforces anything
  │            holds: the task · charter.md (limits) · backlog.json · team.json (who may do what) · memory
  │            does:  briefs the orchestrator → validates its delegation → checks every changed file → runs the real check → writes the report
  ▼  brief
 ORCHESTRATOR your editor session. It only PLANS and DELEGATES; it never edits project files
  │
  ▼  delegates, all at once
 NAMED AGENTS lead-ba · lead-dev · lead-qa · lead-ux   ← you SEE them working in your session; each owns only its assigned files
  │                                                      (after PASSED, read-only reviewer & security audit the diff)
  │
  ▼  report back
 CONTROLLER   verify: every changed file must belong to an agent (anything outside is reverted) → the real check (e.g. npm test)
  │
  ▼
 REPORT       to you, in plain words: what each agent did, did the check pass, what needs your decision
```

**The rules ("agent law")**, enforced by the controller, not by asking the AI nicely:
1. **Nothing starts without a brief**, and the orchestrator's delegation is validated *before* any agent starts (right agent, files inside its scope, no overlaps). Three bad delegations escalate to you.
2. **Each agent changes only its assigned files.** Anything else (including the charter, the team, the config, roles, skills and `.claude/`) is detected and reverted.
3. **Done means the real check passed.** Not "the AI says so". 3 cycles at most, then it stops, restores the files and asks you.
4. **Nothing is committed, pushed or merged for you.** (Headless autonomous work lands on a `uat` branch, never `main`.)
5. **Autonomous mode is ON by default, and safe:** it acts on READY tasks you add; it plans new ones only once you describe your goals in `charter.md`; it needs a real check; it does at most `maxAutoTasksPerRun` tasks; any failure pauses it for your decision.
6. **You always get a report.** Full detail of the rules, the two modes (editor / headless) and what is *not* enforced: [`docs/WORKFLOW.md`](docs/WORKFLOW.md).

## Try it first: a demo project

```bash
npm run demo          # creates ./demo-project (own git repo, harness installed, one READY task)
```

Open `demo-project/` in Claude Code, accept the trust dialog, restart the session, then type `/harness:doctor`, `/harness:team` and `/harness:auto`. The named agents `lead-ba`, `lead-dev`, `lead-qa`, `lead-ux` build a small `slugify` helper in front of you and the controller reports PASSED only if the real tests pass. Steps are also in the demo's own README. `npm run demo -- <folder> --force` recreates a demo (it never deletes a folder that is not a demo).

## 1. Get it

Pick one:

| You want… | Do this |
|---|---|
| A **new project** | On GitHub click **Use this template → Create a new repository**, then open it in your editor. |
| A copy without GitHub | Click **Code → Download ZIP**, unzip it, open the folder in your editor. |
| Add it to an **existing project** | Download/clone this repo, then run `node install.mjs /path/to/your/project`. It never overwrites your files: existing `AGENTS.md`, `CLAUDE.md`, `.vscode/tasks.json` etc. get a harness section *added*. The output is a short summary; add `--verbose` to list every file. |
| **Update** a project that has it | Run `npx github:sumtaimo/Agentic-Harness#release .` in the project. It prints "What's new" since your version; full release notes (settings, hooks, migration steps) are in [`CHANGELOG.md`](CHANGELOG.md). |

### Hand it to another team (5 minutes, nothing installed globally)
This repo is a template any team can drop into **their own project**. Everything is plain files in the project:
```bash
git clone -b release <this repo> agentic-harness   # release = the tested template; lab is the lab
node agentic-harness/install.mjs /path/to/their/project     # safe to re-run; never overwrites their files
cd /path/to/their/project && node .harness/doctor.mjs         # checks Node, the AI engine, git, the team, the rules
```
Then they simply **prompt it**, from either place:
- **Editor (Claude Code):** open the project, **accept the trust dialog once, then restart the session** (so it loads the named agents),
  and type `/harness:run <what you want>`. Your session becomes the orchestrator, the named agents `lead-ba`, `lead-dev`, `lead-qa`, `lead-ux`
  appear working in the session, and you get a report (followed by read-only `reviewer` and `security` checks on code changes). Type `/harness:auto` to let it work through the READY backlog by itself.
- **Terminal / unattended:** `node .harness/daemon.mjs` in one terminal, then in another
  `node .harness/dispatch.mjs --goal "<what you want>" --hierarchy --max-cost 2 --wait` and watch the agents work (the headless
  controller can also enforce a money cap).
- **Before the first run, tell it your goals:** describe your project in `.harness/charter.md` ("Project objectives"). Until you do, autonomous
  mode will run any READY task you add but will not invent work. `node install.mjs <project> --autonomous off` installs with autonomy off.

Each team then makes it theirs by editing plain files: `.harness/team.json` (who is on the agent team and what each may touch),
`.harness/charter.md` (what the harness may do on its own), `.harness/roles/` and `.harness/skills/` (personas and rules),
`.harness/memory/` (what the AIs should remember). Their own versions are kept when the installer is run again.

## Team Collaboration

One developer and a team of people get the same harness: the full AI agent team (`orchestrator`, `lead-ba`, `lead-dev`, `lead-qa`, `lead-ux`, plus read-only `reviewer` and `security`), in manual tasks and in autonomous mode (`auto`). The only difference is how people share the repo.

**Who is described where (one job per file, nothing twice):**

| File | Its one job | In git? | One developer | A team |
|---|---|---|---|---|
| `.harness/memory/profile.md` | the **project**: what it is, who it is for, what the AI must ask before doing | yes | used | used, shared |
| `.harness/memory/me.md` | **you**: name, what you do, language, answer style, hats, personal skills | **no**, private | used | one per person |
| `.harness/memory/people.md` | the **team page**: who wears which hat, who to ask about what | yes | not created | only after `memory.mjs me share` |

Your AI asks for `me.md` the first time. An older `profile.md` that still holds personal lines keeps working; your AI
offers to move them into `me.md` once (`node .harness/memory.mjs me from-profile`).

**Your own skills:** the harness downloads no skills. Put a skill in the open `SKILL.md` format in `.agents/skills/<name>/`
or `.claude/skills/<name>/` (your editor reads it from there; `npx skills add <owner/repo>` installs one there too), then
give it to the agents of a role: `node .harness/team.mjs link-skill .agents/skills/<name> --roles QA_AUDITOR --keywords "test case,regression"`.
A task that uses one of those words brings the skill in; each agent gets at most 2 skills, the best match first.
`node .harness/team.mjs skills` lists your skills, which AI apps read each one, and which ones the agents get. Claude Code
reads only `.claude/skills/`; Codex, Gemini CLI, Antigravity, Copilot, Cursor and Devin/Windsurf read `.agents/skills/`, so a
team on several apps keeps a copy in both.

**New versions:** session start, `doctor` and the menu tell you when a newer harness is released (they read the
version of the `release` branch about twice a day; nothing about you is sent). Update with
`npx github:sumtaimo/Agentic-Harness#release .`. Turn the check off with `HARNESS_OFFLINE=1` or `"updateCheck": false`.

**Shared in Git** (everyone's agents follow the same rules):
- `.harness/charter.md`: objectives, allowed and forbidden paths, autonomous on/off
- `.harness/backlog.json`: the task list
- `.harness/team.json`: the agent team, its scopes and engine routing
- `.harness/memory/lessons.md`: rules taught to every AI
- `.claude/`: slash commands, named agents and the shared permission rules

**Kept per person:**
- `.agent-state/` and `.claude/settings.local.json`: already ignored by `.gitignore`
- `.harness/memory/me.md`: who you are and how you like to work (name, language, answer style, **hats** `po` `ba` `ux`
  `dev` `qa`, combinable, and your personal skills for your chat AI). It is git-ignored and wins over the shared
  `profile.md`. Your AI asks you a few questions the first time; or run
  `node .harness/memory.mjs me set --name "…" --language "…" --hats "po,qa"`. Hats shape how the AI talks to you; they
  are not AI agent roles (`team.json`) and never change a permission.

**Shared with the team (your choice):**
- `.harness/memory/people.md`, the team page (committed): your name, hats, what to ask you about, and optionally your
  languages and git name. Add or update your own section with
  `node .harness/memory.mjs me share --ask "releases, acceptance" --language --git`, see everyone with
  `node .harness/memory.mjs people`, remove yourself with `node .harness/memory.mjs me unshare`. Your AI then knows who to
  ask for a decision ("scope needs po → Sum"). Answer style, experience, personal skills and contact details never go there.
- your own CLI logins and subscriptions (`claude`, `agy`, `codex`); tokens are spent on your own account

**Team rules:**
1. After cloning, run `node .harness/team.mjs auto-assign` on your own machine, so the routing matches the CLIs you
   have. It writes the `"engine"` fields into the shared `team.json`, so agree as a team whether that routing is committed;
   if teammates have different CLIs, leave the change uncommitted (`git checkout -- .harness/team.json` undoes it).
2. Claim distinct `READY` backlog items before you run `auto`. Coordination is through Git only: there is no lock
   between machines, so two people running `auto` at once can pick the same item.
3. Verified work is merged into `uat`; the harness never writes to `main`. A person reviews `uat` and merges it into `main`.

## 2. One-time setup (about 10 minutes)

1. **Install Node.js 18 or newer** from <https://nodejs.org> (the LTS button).
2. **Install at least one AI engine.** Claude Code is the one tested end-to-end:
   ```bash
   npm install -g @anthropic-ai/claude-code
   ```
   Then run `claude` once in a terminal and log in.
3. **Open the project folder** in your editor.
4. When the editor asks *"Allow automatic tasks in this folder?"*, choose **Allow**.
   (If it doesn't ask: Command Palette → `Tasks: Manage Automatic Tasks` → **Allow**.)
   The harness screen now opens by itself every time you open the folder.
5. Command Palette (**Ctrl+Shift+P** / **Cmd+Shift+P**) → **Tasks: Run Task** → **Harness: Doctor (check my setup)**.
   Fix anything marked ✖. Doctor probes installed AI CLIs' command-line flags and prints a non-blocking 1-line notice if an `*_API_KEY` env var is active in your shell when you meant to use a subscription.
6. Recommended: let your AI set you up. In your editor's AI chat, type:
   > Read AGENTS.md, fill in the project profile, and set up my me.md.

## 3. Everyday use — no coding needed

**Remember only seven.** Every other command still works; these seven reach all of them. In a project you installed
the harness into, type the `node .harness/…` form (it always works); the `npm` shortcut exists in this template
repository, and in your project only if you add it to its `package.json` scripts (your own `npm start` is not the
harness menu). In VS Code every one of them is also a button: *Tasks: Run Task → Harness: …*.

| Command (any project) | Shortcut in this repo | What it does |
|---|---|---|
| `node .harness/start.mjs` | `npm start` | the menu: every other command is in it (continue, new task, setup, backlog, sessions, usage) |
| `node .harness/dispatch.mjs --mode normal --wait --goal "…"` | `npm run run -- --goal "…"` | do one task now (fastest, lowest quota) |
| `node .harness/feature.mjs "login"` | `npm run feature -- "login"` | a big feature from a short goal: BA grows it into the whole user workflow, you keep the steps you want, autopilot builds them |
| `node .harness/hunt.mjs "checkout"` | `npm run hunt -- "checkout"` | bug hunt: QA finds real bugs with evidence, you keep the ones to fix, autopilot fixes each Red-Green |
| `node .harness/daemon.mjs --autonomous` | `npm run auto` | work through the backlog on its own (on the `uat` branch) |
| `node .harness/status.mjs --full` | `npm run status -- --full` | everything at once: what needs you, status and recent events, then doctor, usage and team |
| `node .harness/ui.mjs` | `npm run ui` | the web dashboard |

In Antigravity, Cursor and VS Code there are no slash commands: use the `node .harness/…` commands above or the VS Code buttons (an editor agent can do the AI step itself: `node .harness/feature.mjs prompt F1`, then `expand F1 --from <file>`). `feature` and `hunt` work with every AI tool you allowed (Claude, Antigravity, Codex). **One command is enough:** in Claude Code type `/harness <what you want>` and it picks the flow; in any agentic editor you can simply ask your AI in plain words and it picks and runs the flow itself, with every check. In Claude Code the same ideas are also shortcuts: `/harness:run`, `/harness:simple` (for people who do not know how to code: say what you want in your own words; the agents still write and test the code), `/harness:feature`, `/harness:hunt`, `/harness:auto`, `/harness:status` and `/harness:teach`.

Start in one step from any terminal (**`npm start`** or `node .harness/start.mjs`, `--summary` for overview only, `--json` for scripts) for an interactive numbered menu `[1]`–`[6]` (`[1]` Continue unfinished work incl. `handoff`/`resume`/`verify`/`rollback`/`report`; `[2]` New task incl. `--branch uat`, `--cwd`, and `--model`; `[3]` Setup & Team incl. `engines`, `auto-assign`, `sync-agents`, and `validate`; `[4]` Backlog & Autopilot incl. `approve`, `ready`/`block`/`pop`/`releases`, `tick`, and loop; `[5]` Session board incl. `checkpoint`, `handoff`, `--cwd`, `merge`, `cleanup`; `[6]` Usage 7d/30d, status, memory rules/context/auto-lessons, `--brief`, and Web UI `[7]`), or use **Command Palette → Tasks: Run Task**:

| Task | What it does |
|---|---|
| **Harness: Start Menu (interactive)** | Opens the live overview banner and `[1]`–`[6]` menu (`node .harness/start.mjs`). |
| **Harness: 1. Start (live screen)** | Starts the background harness and shows the live screen (auto-starts on folder open). |
| **Harness: Run (normal, one task now)** | Runs one direct worker (`--mode normal`) with no planner — fastest and cheapest, with rollback on failure. |
| **Harness: 2. New task (type what you want)** | Asks: *what to do*, *which files/folders it may change* (optional), *how to check it* (optional), *which AI*, and *split into parallel workers?* Then runs it and tells you **COMMITTED ✔** or **NOT DONE ✖**. |
| **Harness: Big feature (BA grows a short goal)** | Type a short goal like *login*: BA grows it into the whole user workflow as a draft; nothing is built until you keep steps (`node .harness/feature.mjs approve F1 --keep 1,2`). Also `npm start` → `[2]` → `[4]`. |
| **Harness: Bug hunt (QA finds bugs with evidence)** | Name an area like *checkout*: QA looks for real bugs with evidence; nothing is fixed until you keep them (`node .harness/hunt.mjs approve H1 --keep 1`). Also `npm start` → `[2]` → `[5]`. |
| **Harness: 3. Teach the AI something (remember)** | Saves a rule, e.g. *"Always explain changes in simple English"*. Every AI in this folder follows it from then on. |
| **Harness: 4. Show memory** | Lists what the AI remembers. |
| **Harness: 5. Status + recent events** | What is happening now and the last events. |
| **Harness: Doctor (check my setup)** | Checks Node.js, git, charter/team validity, core files, and probes installed AI CLIs. |
| **Harness: 6. Start Autonomous Controller (acts on charter.md)** | Works through the backlog on a schedule (see section 4). Stop task 1 first: one controller per folder. |
| **Harness: 7. Run Autonomous Controller Tick** | Does one autonomous step now (works with or without task 1 running). |
| **Harness: 8. View Backlog & Releases** | The backlog by status, and the saved release snapshots. |
| **Harness: 9. Import New Goal/Backlog with Snapshot** | Replace the backlog (.json), charter (.md) or skills (folder). The old one is saved first. |
| **Harness: 10. Add a goal to the backlog** | Add one item, READY to run or as an idea. |
| **Harness: AI tools (allow once)** | Lists and allows or blocks installed AI CLIs (`claude`, `agy`, `codex`) on this machine. |
| **Harness: Usage (calls, tokens, cost)** | Shows 7-day AI calls, tokens, cost, and daily cap warnings (paired with **Usage (last 30 days)**). |
| **Harness: Handoff / Inspect unfinished run** | Inspects an open/stopped editor run, partial edits, and prints a continuation prompt. |
| **Harness: Resume unfinished run in terminal** | Finishes an unfinished editor run headlessly with your chosen AI engine, keeping partial edits. |
| **Harness: Session Board (child sessions)** | Shows child task branches, DONE items ready to merge, and HIGH RISK warnings. |
| **Harness: Session Checkpoint (save WIP)** | Commits dirty non-secret WIP on a child branch without marking it DONE. |
| **Harness: Session Handoff / Inspect** | Inspects a child branch/worktree and prints a continuation prompt and `--cwd` command. |
| **Harness: Session Merge DONE task** | Runs the project check in a temp worktree, merges a DONE child task, and cleans up its branch/worktree. |
| **Harness: Team (show setup & budgets)** · **Team validate** | Shows team roles/scopes/budgets or validates `.harness/team.json` guardrails (`exit 0` = valid). |
| **Harness: Team auto-assign (route AI engines)** · **Team sync-agents** | Detects installed AI CLIs to route team roles or regenerates `.claude/agents/lead-*.md`. |
| **Harness: Approve held backlog item** | Approves a big backlog task held as "Needs OK" so Autopilot can run it. |
| **Harness: Local Web UI (dashboard)** | Opens the read-only local web dashboard on `http://127.0.0.1:4173/` (`npm run ui`). |
| **Harness: Run Self-Test Cycle** | Proves the harness itself works (no AI needed). |

In Antigravity or VS Code (without Claude Code's automatic `SessionStart` hook; Cursor runs the Claude Code hooks when its Third-Party Imports setting is on, which also brings the harness guard), run `node .harness/hook-session.mjs --brief` for a 4–8 line workspace & quota summary.

Or just **talk to your editor's AI chat**. It reads `AGENTS.md`, so you can say things like:
> Use the harness to add a contact form to the homepage, and check it with the tests.

> Remember that I want every answer as short numbered steps.

### The agent team: orchestrator → leads → workers (`--hierarchy`)
For a big goal, three levels of real agents work together, defined in **`.harness/team.json`**:

```
L1  orchestrator [PO_ARCHITECT]       plans only; read-only. Splits the goal between the leads.
├─ L2  lead-ba  [BA_ANALYST]    owns docs/**                                                → plans its own workers
├─ L2  lead-dev [DEV_ENGINEER]  owns src/**                                                 → plans its own workers
├─ L2  lead-ux  [UX_DESIGNER]   owns src/**/*.css, src/**/*.scss, src/**/*.less, docs/ux/**/*.md → plans its own workers
└─ L2  lead-qa  [QA_AUDITOR]    owns tests/**, test/**, __tests__/**, src/**/*.test.*, *.spec.* → plans its own workers
      └─ L3  workers (created by each lead, with the lead's role): they do the work, in parallel
(after the real check passes on code changes, read-only `reviewer` and `security` agents audit the diff)
```
`node .harness/team.mjs show` prints it with every member's set-up (role, engine, scope, tools, budget). Each member has its own set-up in that file.
Each member can run on its own AI engine (`"engine"` in `team.json`); `node .harness/team.mjs auto-assign` sets that from the engines you have installed ([`docs/MULTI-MODEL-SETUP.md`](docs/MULTI-MODEL-SETUP.md)). Existing projects using folders outside `src/` (such as `app/`, `components/`, `styles/`, `cmd/`, or `e2e/`) are adapted automatically on fresh install, or previewed/applied anytime with `node .harness/team.mjs adapt-scopes [--apply]`.
Run it with `node .harness/dispatch.mjs --goal "…" --hierarchy --max-cost 2` or `/harness:run` (say "use the team").
Team and parallel runs, 3+ workers, or `--model high` first **ask you in the terminal** (y / n / a = don't ask again);
a normal one-worker run never asks. An AI tool already logged in on your machine is used only after you allow it once
(`node .harness/engines.mjs`). Autopilot holds big runs as "Needs your OK" (`backlog.mjs approve <id>`) and keeps going.
See [`docs/ENGINES.md`](docs/ENGINES.md#each-ai-tool-is-allowed-once).
To save quota: when Claude hits its usage limit, the agent continues on `agy` (Antigravity's Claude models); set daily
caps per engine in `config.json` → `dailyLimits`; see where tokens went with `node .harness/usage.mjs`.

What the controller enforces deterministically, so no agent can talk its way around it:
- **Every level is validated before the next one starts.** The orchestrator may only give a lead files inside that lead's scope,
  never two leads the same file, never `..`/`.git`/`.harness`; a lead may only give its workers files inside what it was assigned,
  and no more workers than its limit. A broken plan is re-asked once; a lead that still fails is **escalated to you** and nothing runs.
- **Permissions only narrow downwards.** The orchestrator and the leads are read-only (the engine only gets Read/Glob/Grep). A lead's scope
  can only be narrower than its role's writable paths, can never touch what the charter forbids, and two leads' scopes can never overlap
  (`team.mjs validate` and Doctor reject an invalid team before any agent is started). Workers get their role's tools and only their files.
- **Budgets only shrink downwards and are counted by the controller.** `--max-cost` (or the orchestrator's budget in `team.json`) is a hard cap on the
  whole task: the real cost of every agent is added up and the task stops with `BUDGET_EXCEEDED` (files restored) as soon as it is over, and a
  worker over its lead's own cap stops with `BUDGET_AGENT_EXCEEDED`. A running agent cannot be stopped by cost mid-run, so the check happens when it
  reports back (and no new agents or cycles start once over). Each lead's `maxMinutes` is also its agents' time limit.
- Cost per agent, the plan, and who did what are written to the session note and the job archive.

### The check (verifier)
The check is what makes this safe: the work is only accepted when the check command succeeds.
- If you give one (`--check "npm test"`), that is used.
- If you don't, the controller auto-detects the strongest check for your repo:
  root `package.json` scripts (`check` → `typecheck` + `test` → `build` → `lint`), Node/TS workspaces (`npm`/`pnpm`/`yarn`/`bun`), Python (`.venv` `pytest` / `uv.lock` / `pytest` / `unittest`), Go (`go test ./...`), Rust (`cargo test`), PHP/Laravel (`php artisan test` / `composer test` / `phpunit`), Java/Kotlin (`./mvnw test` / `mvn test` / `./gradlew test` / `gradle test`), or `Makefile` (`check` / `test`).
- If there is none, **nothing really checks the work**, and the harness warns you. When your apps live in folders (`backend/pom.xml`, `frontend/package.json`), `visible.mjs brief` prints a ready `--check` for them to pass yourself.
  Ask your AI chat to add a test script.

### The AI planner (parallel workers)
Answer **yes** to *"Split into parallel AI workers?"* (or use `--auto-plan`). An AI first
**reads** the project (read-only, so it cannot change anything) and splits your goal into up to
4 workers. The planner and orchestrator also receive a compact zero-token Repo Intelligence summary (detected stack, top directory counts, entrypoints, and recent git hotspots). Each worker gets **its own files**. The plan is rejected if two workers would share
a file, if a path is unsafe (`..`, `.git`, `.harness`), or if it goes outside the files you
allowed. The planner gets one chance to fix a rejected plan, and is then stopped. It may
*suggest* a check command; that suggestion is written in the session note and **never run
automatically**.

### The safety net
- **Undo on failure.** Before the AI touches anything, every file and folder it is allowed to
  change is copied to `.harness/staging/<task>/`. If the task ends in failure (stopped after 3
  cycles, or rejected), those files are put back exactly as they were, and new files it created
  are removed. A successful task keeps its changes and deletes the backup.
  *Limit:* a single worker with **no** files listed can't be backed up (the screen and log say
  so). Use `--files`, the AI planner, or git.
- **Failed jobs are kept** in `.harness/failed/<id>-<time>.json` together with a `.trace.txt`
  that holds the error from every cycle (a "dead-letter queue").
- **No runaway loops.** It stops after 3 cycles, and workers cannot start new jobs.

### Watching the agents inside your editor
Three ways to see the agents work, all fed by the same plain-text feed (`.harness/live.log`):
1. **VS Code / Antigravity / Cursor:** task "Harness: 1. Start (live screen)" opens a terminal panel when the folder
   opens. It shows the dashboard while idle and one line per agent action while a task runs.
2. **Any terminal:** `node .harness/watch.mjs` follows the feed. `node .harness/watch.mjs --job <id>` stops
   with the result (exit 0 = committed).
3. **Inside an AI chat (Claude Code):** ask the chat to run your task "through the harness". `AGENTS.md` tells
   it to start the controller in the background, dispatch, and stream `watch.mjs` with its `Monitor` tool,
   so each agent action arrives in the chat as it happens, ending with the result.

### Claude Code: slash commands, permission rules and start-up hook (`.claude/`)
The template ships a project config for Claude Code (VS Code extension, terminal, desktop):

| Command | What it does |
|---|---|
| `/harness:run <goal>` | **the visible workflow:** the controller briefs your session (the orchestrator), which delegates to the named agents (`lead-ba`, `lead-dev`, `lead-qa`, `lead-ux`) that work in parallel in front of you; the controller then verifies the files and the real check, and you get a report |
| `/harness:auto` | the same, **autonomous**: works through the READY backlog by itself (and proposes tasks once the charter objectives are filled in), pauses on any failure, then reports |
| `/harness:sessions [tasks]` | **Session A (coordinator):** runs up to 4 child sessions in parallel (one task each, `checkpoint`/`handoff`), merges a finished one only with your yes, and cleans up merged branches |
| `/harness:status` | runs `node .harness/status.mjs` + the backlog overview and summarises them in plain words |
| `/harness:tick` | one autonomous step (`node .harness/daemon.mjs --tick`). It first checks the charter: if `autonomous: off` it stops and asks, and never edits the charter itself |
| `/harness:doctor` | runs `node .harness/doctor.mjs` and explains every failure, warning and note |
| `/harness:team` | shows the agent team (orchestrator → leads → workers), each member's scope and budget, and whether the team is valid |
| `/harness:teach <rule>` | saves a rule to memory for every AI in the project |

`.claude/settings.json` adds permission rules and the hook:
- **Allowed without asking:** only the harness scripts (`status`, `doctor`, `start.mjs --summary`/`--json`, `hook-session.mjs --brief`, `usage`, `watch`, `team`, `dispatch`, `daemon` plain/`--status`/`--tick`, `visible` `brief`/`assign`/`verify`/`handoff`/`propose`/`status`/`report`, `sessions` `board`/`new`/`start`/`checkpoint`/`handoff`/`report`, read-only `backlog`/`memory` commands, `backlog add`, `memory remember`). Never a whole interpreter (`node`, `git`, `npm`).
- **Always asks:** `visible.mjs rollback`, `sessions.mjs merge`/`cleanup`, `team.mjs auto-assign`, `team.mjs adapt-scopes --apply`, `daemon --autonomous`, `backlog import/approve/ready/block`, `memory forget`, editing `team.json`/`charter.md`/`config.json`, `git push`.
- **Denied:** editing `.harness/releases/**`, force-pushing.
- **Hook:** at the start of every session the AI is told the harness state (controller running? backlog? autonomy? `uat`?).

**One-time step for you:** Claude Code ignores a project's permission rules until you *trust the folder*. The first time
you open the project in Claude Code, accept the trust dialog. Until then the commands work but ask for approval each time.
A few details: `Write(...)` rules are not used (Claude Code only honours `Edit(...)`, which covers writes too);
`.claude/settings.local.json` is for your personal overrides and is git-ignored; harness workers get the same rules
but the scripts refuse to run for them (`HARNESS_WORKER`).
`install.mjs` copies these to your project and **merges** with your own `.claude/settings.json` (your rules stay, nothing is loosened).

`.harness/hook-session.mjs` is the hook script: it prints a short status for the AI and stays silent for harness workers.

## 4. Autonomous controller ("act as me")

The controller works **on your behalf**, but only inside the rules you write in
**`.harness/charter.md`**. The first bullets of that file are read by the harness:

```
- autonomous: off            ← switch to "on" when the objectives below describe your project
- maxAutoTasksPerRun: 3      ← most tasks it may start in one run (one start of task 6, or one tick)
- allowedPaths: src/**, docs/**, tests/**, test/**, __tests__/**
- forbiddenPaths: .git/**, .harness/**, node_modules/**, .env*, production-credentials/**
- forbiddenTools: Bash(git push:*), Bash(git remote:*), Bash(rm -rf:*), Bash(npm publish:*)
- requireRealCheck: yes      ← never run autonomous work that nothing can check
```

**How it decides what to do** (on every interval, and whenever the queue empties):
1. If `.harness/backlog.json` has a **READY** item, it runs the highest-priority one
   (lowest `priority` number first).
2. If nothing is READY, the **PO_ARCHITECT** reads the charter, the project and the backlog,
   with **read-only** tools, and writes the next tasks: at most the remaining budget, each with
   roles, files, acceptance criteria and an interface contract. Tasks that break the charter or a
   role's limits are dropped. Then it runs the first one.
3. It stops when the budget is used. If an autonomous task **fails**, its files are restored, the
   item becomes **BLOCKED** with the reason, and autonomy **pauses**: you decide. Fix it, run
   `node .harness/backlog.mjs ready <id>`, and start again.

**Backlog states:** `BACKLOG` (an idea) → `READY` → `IN_PROGRESS` → `DONE` or `BLOCKED`.
Add items with task 10 or `node .harness/backlog.mjs add "…"`; see them with task 8.
<!-- docs-drift:ignore -->
Try it with the BA + DEV + QA sample: task 9 with `.harness/examples/backlog.sample.json`.

### Where autonomous work lands: the `uat` branch (your `main` and your folder are never touched)
Autonomous tasks need a git repository. For each task:
1. Every worker gets **its own branch and worktree** (`harness/<task>/<worker>`), cut from `uat`.
   `uat` is created from your current commit the first time.
2. When a worker finishes, only the files it was allowed to change are committed on its branch.
   Anything else it touched is thrown away.
3. All worker branches are merged into a **candidate** in a separate integration worktree, and
   **the check runs on that candidate**.
4. Only if the check passes does `uat` move to the candidate. If it fails, `uat` stays exactly as
   it was, and the worker branches are kept for you to review.

Your own folder, its checked-out branch, and `main`/`master`/`production` are never written
(the log records `PROTECTED_BRANCHES_UNCHANGED` after every task). If `uat` happens to be
checked out in your folder, it is fast-forwarded there, but only when you have no uncommitted
changes. See the result with `git log --oneline uat`, and merge `uat` into `main` yourself when
you're happy.

Manual tasks keep editing your folder, unless you ask for the branch: `dispatch.mjs --branch uat …`.
Change this in `config.json` → `git` (`integrationMode`: `autonomous` | `always` | `off`).

**The PO is not re-asked needlessly.** On every heartbeat with an empty backlog, the PO would
otherwise be asked again (a paid AI call every minute). Instead the harness remembers a fingerprint of the
charter, backlog and `uat` tip (`.harness/auto-state.json`). If the PO said "nothing to do" and
nothing changed, the tick is skipped (`--tick --force` asks again). The PO also reads the `uat` version of
the project (a temporary worktree), not whatever branch your folder is on.

### Watching the agents live
While a task runs, the terminal shows what each agent does, as it happens, one line per action:
```
  [worker-dev]       ▶ agent started (…) in .harness/worktrees/UAT-AUTO-001-…/worker-dev
  [worker-qa]        💬 I'll write the test file now.
  [worker-dev]       🔧 Write src/greeter.js
  [worker-dev]       ⚠ This command requires approval
  [worker-dev]       ✔ finished in 10.5s · $0.167 · ⛔ denied: Bash node -e …
```
`config.json` → `"liveAgentOutput": false` (or env `HARNESS_LIVE=0`) turns it off. The
full-screen dashboard returns whenever the harness is idle.

### Roles and skills
| Role | Does | May own files | Engine tools (Claude Code) |
|---|---|---|---|
| `PO_ARCHITECT` | plans the backlog from the charter | none (read-only) | Read, Glob, Grep, `git status`/`git log` |
| `COORDINATOR` | runs Session A & up to 4 child task sessions (`/harness:sessions`) | none (read-only) | Read, Glob, Grep, `node .harness/sessions.mjs`, read-only git |
| `BA_ANALYST` | requirements, edge cases, acceptance criteria | `docs/**` | Read + Edit/Write **only its own files**, `git status` |
| `DEV_ENGINEER` | implements code using Two-Phase Root-Cause protocol (no test edits in team/visible runs) | `**` (code inside `src/**` on team runs) | Read + Edit/Write its own files, `npm`, `node`, read-only git |
| `UX_DESIGNER` | styles, design tokens, visual states, WCAG contrast; UX flows, copy and wireframes as Markdown | `src/**/*.css`, `src/**/*.scss`, `src/**/*.less`, `docs/ux/**` | Read + Edit/Write **only its own files**, `git status` |
| `QA_AUDITOR` | writes/runs tests (Red-Green & anti-hardcode coverage) | `tests/**`, `test/**`, `__tests__/**`, `*.test.*`, `*.spec.*` | Read + Edit/Write its own files, `npm test`, `npm run test` |
| `REVIEWER` | independent read-only audit after PASSED (flags anti-cheating & missing root cause) | none (read-only) | Read, Glob, Grep, read-only git (`diff`/`status`/`log`) |
| `SECURITY` | read-only security audit (secrets, injection, auth, deps) | none (read-only) | Read, Glob, Grep, `git diff`/`git status` |

Roles live in `.harness/roles/*.json` (persona, tools, allowed paths), so you can edit them or add
new ones. With Claude Code, the file limits are **enforced by the engine**: a live Claude Code call
with the BA role's exact rules had its write to `src/` denied (`permission_denials`). The charter's forbidden paths
and tools are added as deny rules for every worker.

**Skills** are folders `.harness/skills/<name>/SKILL.md` with a small header:
```
---
name: code-craft
description: …
roles: ["DEV_ENGINEER", "QA_AUDITOR"]
allowedTools: ["Read", "Edit", "Write"]
---
rules in plain words…
```
In `allowedTools` a skill lists, per tool, either a bare name (`Edit`: keep the role's rules for it)
or **exact rules** (`Bash(npm test:*)`: replace the role's rules for that tool by these, but only
those the role already covers, so `Bash(npm:*)` in the role covers `Bash(npm test:*)`).
`allowedTools` is the default list for every role the skill names; a line like
`allowedTools.DEV_ENGINEER: [...]` replaces it for that one role. The shipped `code-craft` skill uses both:
- **DEV_ENGINEER:** Read/Edit/Write its files, `npm test` and `node --test`, and nothing else. DEV can test its own
  code, but cannot use `git`, `rm`, `npm run`, or `node -e` (a live Claude Code call confirmed `node --test`
  runs and `node -e "…writeFileSync…"` is denied).
- **QA_AUDITOR:** Read/Edit/Write its files and `npm test` only.

Doctor warns if a skill asks a role for a rule the role doesn't allow, and the log records it
(`SKILL_RULE_NOT_GRANTED`). Note that `node --test` still runs the project's test files, which is code:
in `uat` mode anything outside the worker's files is discarded before commit, and the check runs on the merged candidate.

A worker gets a skill when its task lists it (`"skills": ["code-craft"]`) or when the AI
planner or PO picks it. A skill is only given to the roles it names, and a skill can only
**narrow** a role's tools, never add to them. The sample `code-craft` skill requires a
`@governed-by PO_ARCHITECT` JSDoc header in generated files.

### Uploading a new backlog, charter or skills (release snapshots)
`node .harness/backlog.mjs import <file-or-folder>` (task 9) never just overwrites:
- The upload is checked first; a broken file changes nothing.
- The current `charter.md`, `backlog.json` (and the skills, for a skills upload), plus a
  `completed-summary.md` of what was done, are saved to `.harness/releases/release-<time>/`.
- **Unstarted inbox jobs** from the old upload are moved into that snapshot, so the new upload
  starts clean.
- Memory (`lessons.md`, `auto-lessons.md`) is **kept**, so lessons compound. Add `--reset-memory`
  to save it in the snapshot and start fresh.
- An import is refused while a task is running.

## 5. The memory ("brain")

All memory is plain text in `.harness/memory/`, which you can open and edit yourself:

| File | Written by | Used for | In git? |
|---|---|---|---|
| `profile.md` | you / your AI | the shared project profile (and your preferences if you work alone) | yes (generic starter) |
| `me.md` | each person (`memory.mjs me set`) | your name, language, answer style, hats; wins over `profile.md` | **no**: personal |
| `people.md` | each person, own section only (`memory.mjs me share`) | the team page: who wears which hat, who to ask about what | yes (shared on purpose) |
| `lessons.md` | **you** (`remember`, `/harness:teach`, `promote`) | permanent rules every AI must follow across machines/sessions, highest priority | yes (generic starter) |
| `auto-lessons.md` | the harness (`daemon`, `visible`) & `memory.mjs learn` | failures, retry recoveries, scope violations & local technical lessons | **no**: personal history |
| `sessions/*.md` | the harness | one record per task: plan, check, errors, result, rollback | **no**: personal history |
| `PLAN.md` / `ROADMAP.md` / `HANDOFF.md` | you and your AI (`node .harness/plan.mjs`) | steps worked in order, fixes and ideas captured while the AI is busy, ideas for later, the note for the next agent (cloud ↔ local) | yes (never copied from the template) |

The plan workflow in short: `plan.mjs add "<step>"`, `start`, `done`; `note --fix|--idea "<what you said>"` while the AI works; `handoff` / `pickup` between a cloud and a local agent. Details: `docs/WORKFLOW.md`, "Plan, roadmap and handoff".

How it reaches each AI:
- **Harness workers** get task-aware memory in their prompt (`memoryContext` / `node .harness/memory.mjs context --goal "…" --files "…"`). Taught rules (`lessons.md`) come first, followed by `auto-lessons.md` entries ranked by relevance to the current goal, files, and failure trace (repeating failures merge cleanly as `seen (Nx)` and lines are capped at 50). If the engine already loads `profile.md` and `lessons.md` itself (Claude Code via `CLAUDE.md` `@imports`), they are **not** injected a second time.
- **Editor, terminal CLI, and cloud AIs** are told by their own instruction file to read `AGENTS.md`, `profile.md`, `lessons.md`, and `auto-lessons.md` first (or run `memory.mjs context --goal "…" --files "…"`). `node .harness/doctor.mjs` checks that all 6 rule files stay aligned:

| Editor / AI | File it reads | Status |
|---|---|---|
| Claude Code | `CLAUDE.md` (auto-imports AGENTS.md + memory) | tested |
| Codex, Cursor, Windsurf, many others | `AGENTS.md` | standard file, not tested here |
| Antigravity | `GEMINI.md` → AGENTS.md | not tested here |
| Cursor | `.cursor/rules/harness.mdc` | not tested here |
| Windsurf | `.windsurfrules` | not tested here |
| GitHub Copilot | `.github/copilot-instructions.md` | not tested here |

> **Honest note:** this does **not** train or change any AI model on your machine. The AI
> "learns" because your rules and history are written down and given back to it every time.
> You can read, edit or delete anything it remembers. Never put passwords or API keys in memory.
> `profile.md` and `lessons.md` are committed. If your project is **public** and they hold
> personal details, uncomment the two lines at the bottom of `.gitignore`.

## 6. AI engines

Set in `.harness/config.json` → `"activeProfile"`. The default is `"auto"`; you can also force
`"claude"`, `"antigravity"` or `"codex"`, per task or globally.

- **The prompt always goes to the engine on stdin** (`"promptVia": "stdin"`), so no
  command-line flag can accidentally swallow it. `"arg"` (with `{prompt}` in `args`) and
  `"after--"` are available if a CLI needs them.
- **Flag probe:** before an engine is used, the harness runs `<engine> --help` (or
  `<engine> <subcommand> --help`) once and checks every configured flag is listed. The result is
  cached in `.harness/engine-probe.json`. If `--help` prints nothing, only a profile marked
  `"verified": true` is trusted; an unverified one is not used.
- **Graceful fallback:** if the engine you asked for is not installed or fails the probe, the
  harness uses `auto` instead (the first engine in `"autoOrder"` that is installed and passes),
  and shows/logs why (`ENGINE_FALLBACK`). It stops only if no engine is usable at all.

| Engine | Status |
|---|---|
| `claude` (Claude Code) | ✅ verified end-to-end, including the AI planner and two parallel workers |
| `antigravity` (`agy`) | ✅ verified on Windows 11 with `agy` 1.5.8 (2026-11-14; re-verified 2026-11-16) and `agy` 1.5.9 (2026-11-18, 2026-11-19): a scoped file task ran on Cycle 1 and the real check passed, also with a 3,049-character goal, live quota-fallback step-down, `--hierarchy`, `--resume-visible`, `--cwd`, and `SDK` checks; on 2026-11-18, v1.0.19 `visible.mjs brief --bugfix` (test-file isolation, Red-Green flow, clean `antiCheatSignals`) and `AGENTS.md`/`GEMINI.md` editor rules passed a live Antigravity editor run; on 2026-11-19, headless v1.0.18 `daemon.mjs --tick` (PASS→`uat` & FAIL→`exit 1`/`BLOCKED`) and v1.0.21 (task-aware memory ranking, `FAILURE_DIAGNOSED`, `scanPatchSafety`, adaptive scopes, repo map, cross-tool parity) passed live with `agy` 1.5.9. The prompt goes as an argument (`-p "<prompt>"`), because stdin with `-p ""` is rejected (`empty prompt`). Native `agy.exe` is spawned with `shell: false` so `cmd.exe` never truncates multi-line prompts or drops `--model` (Windows command-line limit: 32,767 chars; 8,191 through `cmd.exe`). No auto-approve. `agy.exe` lives in `%LOCALAPPDATA%\agy\bin` or `~/.gemini/bin`: add it to PATH. All three model tiers (fast, medium, high) passed real runs |
| `codex` (OpenAI Codex CLI) | ✅ verified (2026-11-20, codex-cli 0.167.0-alpha.4.1): `exec --sandbox workspace-write`, a model plus a reasoning effort per tier; the live eval committed 3/3 tasks with hidden checks and the judge gate. On Windows the CLI inside the Codex desktop app is found even when it is not on PATH |
| ~~`gemini`~~ (Gemini CLI) | ❌ removed: Google no longer lets it run on personal "Gemini Code Assist for individuals" accounts (`IneligibleTierError`) and points to Antigravity. `--engine gemini` stops with a clear message |

Setup, subscription login and checks for `agy`, and why Gemini and Orca were removed: [`docs/ENGINES.md`](docs/ENGINES.md).

**Several engines? Route each role to the best one.** `node .harness/team.mjs auto-assign` detects which of
`claude`, `agy` and `codex` work on your machine and writes an engine per team member (planning → agy,
coding → claude, QA → codex). With one engine it gets every role. New installs do this automatically. Step-by-step login,
connectivity checks and custom routing: [`docs/MULTI-MODEL-SETUP.md`](docs/MULTI-MODEL-SETUP.md).

## 7. Settings (`.harness/config.json`)

| Key | Default | Meaning |
|---|---|---|
| `maxCycles` | 3 | tries before it stops and asks a human (`HALTED_HITL_REQUIRED`) |
| `workerTimeoutMs` / `verifyTimeoutMs` | 5 min / 10 min | kill a stuck worker / check |
| `rollbackOnFailure` | true | back up scoped files and restore them if the task fails |
| `useGitWorktrees` | auto | **auto** (default) = isolate multi-worker parallel AI swarms (`> 1` worker) into separate git worktrees when the repo and target files are clean, keeping single-worker runs in-place and falling back safely on dirty/non-git folders; **true** = isolate every AI worker strictly; **false** = always run in-place with staging backup plus automatic out-of-scope stray-file/tracked-edit reversion. |
| `autoGitCommit` | false | **true** = make a git commit after each task passes |
| `planner.defaultAutoPlan` | false | use the AI planner even without `--auto-plan` |
| `planner.maxWorkers` / `maxAttempts` | 4 / 2 | most workers per plan / planning tries |
| `planner.allowedTools` | Read, Glob, Grep | tools the planner may use (read-only) |
| `defaultVerifyCmd` | always passes | the check used when there is no `--check` and no auto-detected project check script |
| `memory.maxLessonLines` | 50 | most lesson lines put into a worker prompt |
| `autonomous.intervalSeconds` (or `heartbeatIntervalSeconds`) | 60 | heartbeat: how often the autonomous controller wakes (`--interval <s>` / `--schedule <min>` override) |
| `liveAgentOutput` | true | stream each agent's actions into the terminal |
| `git.integrationBranch` / `integrationMode` | `uat` / `autonomous` | where work lands (see section 4); `always` = every task, `off` = in your folder |
| `git.protectedBranches` | main, master, production, prod | never written; refused as a target |
| `git.keepFailedBranches` | true | keep `harness/<task>/*` branches of failed tasks for review |
| `git.linkIntoWorktrees` | `node_modules` | shared folders linked into worktrees so checks can run |
| `memory.*` | on | turn memory injection, session notes and auto lessons on/off |

## 8. For developers

```bash
node .harness/daemon.mjs                 # watch mode with live HUD (also: --once, --self-test)
node .harness/daemon.mjs --autonomous --interval 300   # scheduled autonomous controller
node .harness/daemon.mjs --tick          # one autonomous step, then exit (--force: ask the PO even if nothing changed)
node .harness/daemon.mjs --status        # same as status.mjs
node .harness/backlog.mjs overview|add|ready|block|pop|import|releases
node .harness/dispatch.mjs --help        # all options: --goal --files --check --engine --auto-plan --wait, swarm --worker id:files:prompt
node .harness/memory.mjs list|remember|learn|promote|forget|forget-auto|context|sessions
node .harness/memory.mjs context --goal "…" --files "a,b"   # task-ranked memory retrieval
node .harness/doctor.mjs                 # setup check, engine probe, cross-tool rule parity + duplicate agy PATH guard
node .harness/usage.mjs                  # daily/7d/30d token & call usage + ≥80% daily limit warnings (--json)
node .harness/status.mjs --log 25        # state + recent JSONL events
node .harness/watch.mjs --job <id>       # live feed of every agent action until that job finishes
node test/run-tests.mjs                  # end-to-end tests with a mock engine (no AI account needed, free)
npm run audit                            # template release audit (installs, commands, docs-drift, owner rules; --site builds website)
npm run eval -- --engine claude          # LIVE eval: real engine on golden tasks (feature, root-cause fix, injection resistance), hidden checks, judge verdicts, regression vs last run; spends quota
npm run test:live                        # REAL Claude agents end to end, 6 scenarios (manual task, autonomous uat run, headless team, the editor workflow with named agents, autonomous editor mode, editor config); ~$2.5, needs `claude` logged in
node .harness/visible.mjs status          # runs of the editor workflow
node .harness/visible.mjs brief --bugfix --goal "…"   # start a bug-fix editor run (root-cause & anti-cheat audit)
node .harness/visible.mjs handoff         # inspect an unfinished run and get a prompt/command to continue it
node .harness/visible.mjs quick --goal "…" --files "docs/a.md"   # brief + assign in ONE step for a small 1-3 file change (one lead, same scope/verify rules)
node .harness/visible.mjs assign <run> --file .harness/visible/<run>/plan.json   # JSON from a file (Windows PowerShell strips JSON quotes; --stdin works too)
node .harness/visible.mjs verify <run> --reports-file <path> --screenshot shot.png --note "…"   # reports from a file + UI evidence in the same step
node .harness/dispatch.mjs --resume-visible --wait   # finish an unfinished editor run headlessly (keeps partial edits)
node .harness/dispatch.mjs --cwd <dir> --goal "…" --wait   # run workers & checks inside another folder/worktree
node .harness/sessions.mjs board|new|checkpoint|handoff|merge|cleanup   # multi-session child task board + WIP handoff
node .harness/start.mjs                  # interactive numbered menu + live overview banner (or: npm start, --summary)
node .harness/ui.mjs                     # read-only local web dashboard on 127.0.0.1:4173 (or: npm run ui, --port <n>, --no-open)
node .harness/hook-session.mjs --brief   # 4–8 line status & quota summary for any editor or terminal
node .harness/team.mjs show|validate|adapt-scopes   # agent team, guardrails, and project-layout scope adapter
```

Job file format (`.harness/inbox/*.json`):
```json
{
  "id": "job-1", "title": "Build API & Tests", "engine": "claude", "verifyCmd": "npm test",
  "subtasks": [
    { "id": "api",   "targetFiles": ["src/api.ts"],      "prompt": "Implement the endpoint" },
    { "id": "tests", "targetFiles": ["src/api.test.ts"], "prompt": "Write tests" }
  ]
}
```
Or let the AI plan it: `{ "id": "job-2", "title": "…", "autoPlan": true, "goal": "…", "targetFiles": ["src/"] }`
(`targetFiles` here limits what the planner may hand out). A subtask with `cliCommand` and no
`prompt` runs a plain shell command instead of an AI.

**Guarantees, each covered by an automated test:**
- Plans where two workers claim the same file, or one claims a folder that holds another's file,
  are rejected before any worker starts. This applies to hand-written and AI plans alike.
- AI plans with unsafe paths, paths outside the allowed files, or invalid JSON are rejected.
- A failed check feeds its error into the next cycle, and the loop stops after `maxCycles`.
- Failed tasks restore the scoped files and land in `failed/` with a full trace.
- An unavailable engine falls back to `auto`, and a missing engine flag is caught by the probe.
- The check is auto-detected across `package.json`, Node/TS workspaces, Python, Go, Rust, PHP/Laravel, and `Makefile`.
- Memory is de-duplicated, capped, and never injected twice.
- State is written atomically, only one daemon runs per folder, and workers cannot dispatch jobs.
- Autonomous mode (v2):
  - READY items are promoted in priority order and marked DONE or BLOCKED.
  - The PO_ARCHITECT is read-only and capped by the budget, and its tasks are validated against
    the charter and roles.
  - The run budget is enforced, a failure pauses autonomy and restores the files, and
    `requireRealCheck` blocks autonomous work that nothing can check.
<!-- docs-drift:ignore -->
- Role and skill handling (v2): each role gets its own tool list, skills only reach the roles they
  name and can only narrow tools, and a role's write paths, the forbidden paths, unknown roles and
  unknown skills are all rejected before any worker starts. BA, DEV and QA truly run in parallel. <!-- docs-drift:ignore -->
- Uploads (v2): the old state and unstarted inbox jobs are snapshotted, memory is kept (or reset
  on request), invalid uploads are rejected, and an upload during a running task is refused.
- uat mode (v2.1):
  - Workers get their own branches, out-of-scope edits are discarded, and the candidate is checked
    before `uat` moves. A failed check leaves `uat` unchanged, and retries continue on the same
    branch.
  - Parallel workers are merged into one candidate. A `uat` checked out in your folder is
    fast-forwarded there, or refused if the folder is dirty.
  - Protected targets and autonomous work without git are refused, and `--branch` opts manual
    tasks in.
- Live output and heartbeat (v2.1): live output is rendered, permission denials are logged, and
  the heartbeat wakes up to work added later.

### Changes from the original master prompt
The original `setup-harness.mjs` was run first, unchanged, and passed its own self-audit. These
problems were then found and fixed:
1. **Real agents never ran.** The prompt was passed after `--allowedTools`, which Claude Code
   reads as more tool names, so every cycle failed with *"Input must be provided…"*. All prompts
   now go on stdin.
2. A lock collision was retried 3 times instead of being rejected before spawning. Failed jobs
   stayed in the inbox and re-ran on every restart, and jobs arriving while it was busy could be
   skipped.
3. `--allowedTools` and `--mcp-config` (Claude flags) were sent to every engine. Engine commands
   are now per-profile and checked by the probe. MCP is off by default: it downloaded a server on
   every run, and its tools weren't allowed anyway.
4. The default engine `antigravity` has unverified flags, so the default is now `auto`.
5. HUD lines were wider than the box. The HUD now fits, shows a plain-language next step, and the
   background task is visible instead of hidden.
6. v1.0 added: the AI planner, undo on failure, the dead-letter queue, check auto-detection, the
   engine probe and fallback, memory de-duplication and cap, and a privacy-safe `.gitignore`.
7. v2.0 added the autonomous controller, backlog, roles, skills and release snapshots. The v2
   master prompt's `setup-harness-v2.mjs` was first run unchanged in a throwaway copy. It passed
   its own gate, but:
   - All **generated QA tests** failed against the DEV code (historical v2 prototype). The two agents ran in
     parallel without a shared interface contract, and the check only tested that the files
     existed.
   - The backlog item stayed `IN_PROGRESS` forever.
   - It had no PO generation, no budget, and no inbox move on import.
   - It would have replaced the v1.0 daemon (memory, planner, probe, rollback of folders, tests).

   v2 was therefore built into v1.0, not over it. The sample now carries an interface contract,
   and its check runs the tests. Role tool rules use valid Claude Code syntax (`Bash(git status)`,
   not `Bash(git:status)`), with git narrowed to read-only because the charter forbids pushes and
   remote changes.
8. v2.1 added the `uat` integration branch, live agent output and the heartbeat. The prompt's
   `setup-autonomous-uat.mjs` was first run unchanged in a throwaway repo. It met its own criteria,
   but:
   - `--output-format text` showed **nothing for 14 seconds**, then only a final summary, so it
     wasn't live.
   - It ran `git checkout uat` in **your** folder.
   - It merged *before* checking, so a **failed task's code stayed on `uat`** (proven with a
     failing task).
   - Workers ran one at a time, and `git add .` committed out-of-scope files.
   - Inbox jobs present at startup were ignored, backlog items stayed `IN_PROGRESS`, and there was
     no retry.

   v2.1 fixes all of these (see section 4).
9. v2.2 let DEV run `npm test`/`node` (exact skill rules), added `--status`, Doctor git-cleanliness
   checks and the PO throttle. Its live run found a **v2.1 bug**: modifying an existing file in `uat`
   mode lost the first letter of its path (git's `" M path"` was trimmed), so the edit was discarded as "out
   of scope" and the task failed 3 times. `uat` stayed safe, but good work was thrown away. Fixed, with a
   regression test that fails when the bug is put back.
10. v2.3 added **Normal vs. Autopilot** shortcuts, **dynamic execution routing** (`--mode normal|parallel|team`),
    the **JavaScript SDK** (`.harness/sdk.mjs`), **MCP optional presets** (`.harness/mcp.json`), and expanded
    **skills** (`security-guard`, `test-champion`, `api-craft`, `spec-writer`). <!-- docs-drift:ignore -->

---

## Project Goal & Architecture Roadmap

### The Core Vision
To provide a **universal, zero-dependency Agentic Harness template** that any developer or team can drop into their existing project (`node install.mjs <project>`). It brings governed, automated AI pair programming and background autonomous cycles into any codebase—completely model-neutral, with automatic test verification, token-saving execution routing, and git rollback protection.

### 1. Dynamic Execution Routing (4 Modes)

Instead of paying the overhead and latency of a multi-agent hierarchy for simple micro-edits, the harness scales dynamically based on task scope:

| Mode | Command / Flag | Agent Roster | Best For | Token Overhead |
|---|---|---|---|---|
| **Normal / Direct** | `npm run run -- --goal "…"` | Single direct worker (no planner) | 1–2 file bug fixes, small edits | **Minimal (~80% token savings)** |
| **Parallel Swarm** | `dispatch.mjs --mode parallel` | N isolated builders (AI planner) | Independent files / modules | Medium (~3k tokens/worker) |
| **Team Hierarchy** | `dispatch.mjs --mode team` | Orchestrator → Leads (BA, DEV, QA, UX) | Cross-layer full features | Standard (~8k–15k tokens) |
| **Autopilot Loop** | `npm run auto` | Autonomous daemon (`charter.md`) | Hands-off backlog grooming & coding on `uat` | Scheduled heartbeat cycles |

### 2. Programmatic JavaScript SDK (`.harness/sdk.mjs`)
Developers can automate or embed the harness directly into CI/CD scripts or custom tooling:

```javascript
import { run, addTask, autopilotTick, status, doctor } from './.harness/sdk.mjs';

// 1. Run a normal task with automated verification
const result = await run({
  goal: "Add slugify utility function with unit tests",
  files: ["src/slugify.js", "test/slugify.test.js"],
  check: "npm test",
  mode: "normal" // 'normal' | 'parallel' | 'team'
});
console.log(result.ok ? `Passed: ${result.jobId}` : "Task halted & rolled back");

// 2. Add an autonomous task to the backlog
await addTask({ title: "Audit input validation", role: "DEV_ENGINEER", check: "npm test" });

// 3. Trigger an autonomous tick
await autopilotTick();
```

### 3. Out-of-the-Box Skills Library (`.harness/skills/`)
Skills inject targeted rules and allowed tools only when relevant to the task's keywords, avoiding prompt bloat:
- **`code-craft`**: Enforces `@governed-by` headers, clean modular structure, and test execution before completing.
- **`security-guard`**: Blocks hardcoded secrets/API keys, unsanitized inputs, eval/injection vulnerabilities, and path traversal.
- **`test-champion`**: Directs QA auditors to cover happy paths, boundary/edge cases, error shapes, and deterministic assertions.
- **`api-craft`**: Enforces uniform REST/JSON error structures, HTTP status codes, and input validation.
- **`spec-writer`**: Formulates concise Given/When/Then acceptance criteria and interface contracts without code leaks, plus a Flow & State Table so a whole user flow is specified, not one component.
- **`ui-craft`**: Enforces token-based styling, WCAG AA contrast, interactive focus/disabled states, mobile-to-desktop responsiveness, and light/dark themes.
- **`brand-craft`**: Keeps UX/UI work on-brand: reads `docs/foundation/brand.md`, avoids its anti-patterns, and refuses generic "Zombie UI" (default library look, filler copy, missing states).
- **`template-leak-check`**: For maintainers of this template only (not installed into other projects): keeps an owner's personal settings out of new installs and tests.
- **`engine-profile-checks`**: For maintainers of this template only (not installed into other projects): rules for adding or fixing an AI CLI engine profile and its probe.

### 4. Model Independence & MCP Presets (`.harness/mcp.json`)
The harness connects to any CLI-driven AI engine (Claude, Codex, Antigravity, local Ollama models) without vendor lock-in. Optional MCP server presets are pre-configured for GitHub PR/issue inspection, Postgres databases, web fetching, and browser control (`playwright`, pinned `@playwright/mcp`). Each role is allowed only the MCP tools that fit it: `mcp__playwright` for DEV_ENGINEER, QA_AUDITOR and UX_DESIGNER, `mcp__fetch` for BA_ANALYST, none for the read-only roles. All presets stay off until you copy one into `mcpServers` and set `"useMcp": true` for the engine.

## Roles on the team

<!-- docs-drift:ignore -->
Orchestrator (plans) → leads: `lead-ba` (specs, `docs/**`), `lead-dev` (code, `src/**`), `lead-qa` (tests: `tests/**`, `test/**`, `__tests__/**`, `src/**/*.test.*`, `src/**/*.spec.*`), `lead-ux` (UX/UI style files `src/**/*.css`, `*.scss`, `*.less`, and UX specs `docs/ux/**/*.md`). Every file has exactly one owner (see `.harness/team.json`). After the check passes, the read-only `reviewer` (checking root-cause fixes & anti-cheating) and `security` (for input, auth, files, network, or dependencies) audit the change and report findings; they never edit. A committed `REVIEW.md` (the file Claude Code's Code Review also reads) tells them what your project wants flagged, at what severity, and what to skip.

### Built-in Tools & Governance Highlights
- **Interactive Launcher & Dashboard:** `npm start` (`node .harness/start.mjs`, `--summary`), `node .harness/hook-session.mjs --brief` (4–8 line status), `npm run ui` (`node .harness/ui.mjs`, read-only local web dashboard on `127.0.0.1`), and `npm run usage` (`node .harness/usage.mjs`, with ≥80% daily quota warnings).
- **Cross-Editor Handoff & Resume:** `node .harness/visible.mjs handoff` and `node .harness/dispatch.mjs --resume-visible [RUN_ID]` preserve partial edits and remap cross-engine models when switching editors or hitting usage caps.
- **Root-Cause & Anti-Cheating Enforcement:** `visible.mjs brief --bugfix`, strict test-file isolation (`isTestFilePath()` prevents non-QA leads from owning test files), Two-Phase Root-Cause retry directives (`daemon.mjs`), and `auditPatchSignals()` flagging `.skip`/`.only`/`.todo`, empty `catch {}` blocks, and missing root-cause notes.
- **Adaptive Scopes & Repo Intelligence:** `install.mjs` and `node .harness/team.mjs adapt-scopes [--apply]` detect project layouts (`app/`, `components/`, `styles/`, `cmd/`, `e2e/`, Go/Python checks) cleanly without overwriting custom rules, while `buildRepoMap()` injects a zero-token stack/entrypoint/hotspot summary into planners and `visible.mjs brief`.
- **Task-Aware Memory & Failure Diagnosis:** `memoryContext()` and `node .harness/memory.mjs context --goal "…" --files "…"` rank relevant `auto-lessons.md` entries to the active goal, files, and failure trace, while `diagnoseVerifyFailure()` injects `[FAILURE DIAGNOSIS]` and `[REPEAT FAILURE]` triage across retries and handoffs.
- **Pre-Commit Patch Safety Gate & Rule Parity:** `scanPatchSafety()` blocks newly introduced secrets, private keys, credentialed URLs (always shown as `(redacted)`), and unresolved git conflict markers in diffs before `visible.mjs verify` or `daemon.mjs` commits/advances `uat`, and `node .harness/doctor.mjs` checks parity across all 6 editor/CLI rule files.
- **Skill Matching & Composition:** `SKILL_MATCH` (`keywords` + explicit/`autoApply` selection) and `additive-union` (`SKILL_COMPOSITION`) explicit tool narrowing ensure skills inject targeted rules cleanly without ever exceeding a role's permissions.

## Many sessions at once (Session A + child sessions)

Talk to one session (Session A): `/harness:sessions` runs up to 4 child sessions, one task each, with clear names
(`FEAT-3 Login page`), follows them up, merges a finished one only after your yes (the check runs first) and then
removes its worktree and branch. Unfinished or idle children are never deleted: they show as HIGH RISK until you
decide. Save uncommitted WIP with `node .harness/sessions.mjs checkpoint <ID>`, inspect or switch engines with
`node .harness/sessions.mjs handoff [ID] [--checkpoint]`, or run headless workers directly in the child worktree via
`node .harness/dispatch.mjs --cwd <worktree> --goal "…" --wait`. Board: `node .harness/sessions.mjs board`. Details: [`docs/WORKFLOW.md`](docs/WORKFLOW.md).

## Maintaining the template

Using the harness in a project and maintaining the harness itself are separate jobs: in a project the harness core is
read-only (fingerprinted, blocked for Claude Code, checked by doctor), and gaps are reported to the template instead of
patched locally. How to report a gap, update a project, and the release checklist (`npm test`, `npm run audit`):
[`docs/MAINTAINING.md`](docs/MAINTAINING.md) ([ខ្មែរ](docs/MAINTAINING.km.md)).

## License

[MIT](LICENSE) © 2026 TAIMO
