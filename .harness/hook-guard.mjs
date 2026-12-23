#!/usr/bin/env node
/**
 * .harness/hook-guard.mjs — Multi-editor PreToolUse guard (Claude Code and Cursor `.claude/settings.json`, Codex `.codex/hooks.json`, Antigravity `.agents/hooks.json`).
 * Blocks unsafe actions BEFORE they happen, instead of only reverting them afterwards.
 *
 *   Protocols supported:
 *     - Claude Code (default): stdin `{ tool_name, tool_input }`, exit 2 + stderr to block, exit 0 to allow.
 *     - Antigravity (`--agy` or camelCase `toolCall` stdin): stdout JSON `{ decision: "allow" | "deny" | "force_ask", reason? }`, exit 0.
 *     - Codex (`--codex`, `.codex/hooks.json`): stdin `{ tool_name, tool_input, cwd }` like Claude Code; shell calls arrive as `Bash`,
 *       file edits as `apply_patch` whose `tool_input.command` is the patch (each `*** Add/Update/Delete File:` and `*** Move to:` path
 *       is checked). Codex cannot ask (an `ask` decision fails and the tool runs), so every "ask" here becomes a deny that tells the
 *       person to do the step themselves. Exit 2 + stderr blocks, also when the guard itself breaks (unreadable call, missing lib
 *       file, crash): it fails closed. Not yet tried in a real Codex session (learn.chatgpt.com/codex/hooks).
 *     - Cursor (1.0.74; detected by CURSOR_VERSION / CURSOR_PROJECT_DIR or `--cursor`): Cursor runs the Claude Code hooks in
 *       `.claude/settings.json` when its Third-Party Imports setting is on (the default), with Claude's tool names mapped
 *       (`Bash` -> `Shell`, `Edit` -> `Write`; it also has `Delete`). Its preToolUse does not enforce "ask" and a hook that
 *       crashes lets the tool run, so here every "ask" becomes a block (exit 2) and the guard fails closed, as for Codex.
 *       Not yet tried in a real Cursor session (cursor.com/docs/reference/third-party-hooks, cursor.com/docs/hooks).
 *
 *   File edits guarded (`Edit|Write|MultiEdit|NotebookEdit|write_file|edit_file|write_to_file|replace_file_content|multi_replace_file_content`):
 *     - Hard deny always: `.env` / `.env.*` (not `.env.example`), `.git/**`, `.harness/releases/**`, and charter `forbiddenPaths` (excl. `.harness/**`).
 *     - Hard deny in installed projects (`.harness/MANIFEST.json` exists): harness core (`.harness/*.mjs`, `.harness/lib/**`, `.harness/MANIFEST.json`)
 *       and runtime hook configs (`.claude/settings.json`, `.agents/hooks.json`, `.codex/hooks.json`).
 *     - Headless worker (`HARNESS_WORKER=1`): enforces `HARNESS_WORKER_READONLY=1` (blocks all writes) and `HARNESS_WORKER_FILES` target scope.
 *     - Antigravity `force_ask` parity: `.harness/charter.md`, `.harness/config.json`, `.harness/team.json`, `.claude/agents/**`, `.claude/commands/**`,
 *       `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`.
 *     - Controller-First Gate (installed projects, opt-out via `"guard": {"controllerFirst": false}` in `config.json`):
 *       requires an active delegated `visible.mjs` run (`.harness/visible/<id>/run.json` in `DELEGATED|FAILED|REVIEW_BLOCKED`) and enforces that the file
 *       is inside `run.assignments` (and the specific lead's slice when agent identity is provided). Records attribution to `.harness/visible/<id>/edits.jsonl`.
 *
 *   Shell commands guarded (`Bash|PowerShell|run_command`):
 *     - Hard deny: `git reset --hard`, `git clean -f`, force pushes, pushes to protected branches, charter `forbiddenTools` (`rm -rf`, `npm publish`,
 *       mutating `git remote`), read-only worker mutations, and shell-based file writes/deletes targeting protected or un-delegated paths.
 *     - Antigravity `force_ask` parity for human-approval commands (`visible.mjs rollback|visual confirm`, `sessions.mjs merge|cleanup`,
 *       `backlog.mjs approve|import|ready|block`, `feature.mjs approve|cancel`, `hunt.mjs approve|cancel`, `team.mjs auto-assign|adapt-scopes --apply`,
 *       `daemon.mjs --autonomous`, `memory.mjs forget|forget-auto|promote`, and non-protected `git push`).
 *
 *   node .harness/hook-guard.mjs --help
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AGY_FLAG = process.argv.includes('--agy');
const CODEX_FLAG = process.argv.includes('--codex');
/**
 * Cursor running the Claude Code hooks (1.0.74). Cursor puts cursor_version / workspace_roots in every hook call and sets
 * CURSOR_VERSION / CURSOR_PROJECT_DIR. Claude Code started from a Cursor terminal may inherit those variables, so the
 * variables count only without CLAUDECODE (set by Claude Code) and without permission_mode (sent only by Claude Code).
 */
export function isCursorHook(call = null, argv = process.argv, env = process.env) {
  if (argv.includes('--agy') || argv.includes('--codex')) return false;
  if (argv.includes('--cursor')) return true;
  if (call && (typeof call.cursor_version === 'string' || Array.isArray(call.workspace_roots))) return true;
  if (env.CLAUDECODE || (call && 'permission_mode' in call)) return false;
  return Boolean(env.CURSOR_VERSION || env.CURSOR_PROJECT_DIR);
}
const CURSOR_FLAG = isCursorHook();

/**
 * A guard that cannot check a step must not let it through unseen (1.0.71, R11). Codex: exit 2 + the reason on stderr, the one
 * block every Codex version honours (a JSON decision it cannot parse, a crash or a missing module would let the tool run,
 * learn.chatgpt.com/codex/hooks). Antigravity: force_ask ("safety gates should exit 0 and print a deny decision even on internal
 * errors", antigravity.google/docs/hooks). Claude Code: ask (it treats a crash as a non-blocking error).
 */
function failClosed(what, { isAgy = AGY_FLAG, isCodex = CODEX_FLAG, isCursor = CURSOR_FLAG } = {}) {
  const why = `the harness guard ${what}, so it could not check this step. Allow it only if you expected it; then run node .harness/doctor.mjs`;
  if (isCodex || isCursor) {
    process.stderr.write(`[harness guard] BLOCKED: ${why.replace('Allow it only if you expected it; then run', `${isCodex ? 'Codex' : 'Cursor'} cannot ask, so it was blocked; run`)}\n`);
    process.exit(2);
  }
  if (isAgy) console.log(JSON.stringify({ decision: 'force_ask', reason: `[harness guard] CONFIRM REQUIRED: ${why}` }));
  else console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: `[harness guard] ${why}` } }));
  process.exit(0);
}

const normScript = (p) => {
  try { p = fs.realpathSync.native(p); } catch { p = path.resolve(p); }
  return process.platform === 'win32' ? p.toLowerCase() : p;
};
const isMain = Boolean(process.argv[1]) && normScript(process.argv[1]) === normScript(fileURLToPath(import.meta.url));

// The guard's own helpers load here and not as static imports: a missing or broken lib file then blocks the step (above)
// instead of crashing before any guard code runs, which every editor treats as "allow".
let governance; let handoff;
try {
  [governance, handoff] = await Promise.all([import('./lib/governance.mjs'), import('./lib/handoff.mjs')]);
} catch (e) {
  if (!isMain) throw e;
  failClosed(`could not load its own files (${String(e?.message || e).split('\n')[0].slice(0, 160)})`);
}
const { readCharter, matchesAny, leadOwns, isTestFilePath, caseInsensitiveFs, projectRelPath } = governance;
const { VISIBLE_TERMINAL, insideTargets } = handoff;

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log('hook-guard.mjs — PreToolUse guard for Claude Code (.claude/settings.json; Cursor runs the same hooks), Codex (.codex/hooks.json, --codex) and Antigravity (.agents/hooks.json, --agy). Reads a tool call JSON on stdin.\nBlocks: edits to .env*, .git/**, .harness/releases/**, charter forbiddenPaths, harness core + hook configs in installed projects; Controller-First Gate (active delegated visible.mjs run + assigned files); headless worker read-only/scope bounds; shell-write bypasses; git reset --hard, git clean -f, force/protected pushes, charter forbiddenTools (rm -rf, npm publish, git remote); plus Antigravity force_ask parity for human-approval commands.');
  process.exit(0);
}

/** The paths a Codex apply_patch touches (`*** Add File:`, `*** Update File:`, `*** Delete File:`, `*** Move to:`). */
export function patchPaths(patch) {
  const out = [];
  for (const line of String(patch || '').split(/\r?\n/)) {
    const m = line.match(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to):\s*(.+?)\s*$/);
    if (m) out.push(m[1]);
  }
  return [...new Set(out)];
}

/** The nearest folder at or above `start` that holds .harness/ (Codex runs hooks in the session's folder, maybe a subfolder). */
function harnessRootFrom(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, '.harness'))) return dir;
    const up = path.dirname(dir);
    if (up === dir) return path.resolve(start);
    dir = up;
  }
}

function readJsonSafe(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

function resolveRoot(call) {
  const fromEnv = process.env.CLAUDE_PROJECT_DIR || process.env.HARNESS_ROOT;
  if (fromEnv) return path.resolve(fromEnv);
  // Cursor sends "cwd": "" and puts the project in workspace_roots (forum.cursor.com, Sep 2026); Antigravity: workspacePaths.
  const fromCall = call?.cwd || (Array.isArray(call?.workspacePaths) && call.workspacePaths[0]) || (Array.isArray(call?.workspace_roots) && call.workspace_roots[0]) || process.env.CURSOR_PROJECT_DIR;
  if (fromCall && typeof fromCall === 'string') return path.resolve(fromCall);
  const cwd = process.cwd();
  if (path.basename(cwd).toLowerCase() === '.agents' && fs.existsSync(path.join(cwd, '..', '.harness'))) {
    return path.resolve(cwd, '..');
  }
  return path.resolve(cwd);
}

function loadProjectConfig(root) {
  return readJsonSafe(path.join(root, '.harness', 'config.json'), {}) || {};
}

function protectedBranches(root) {
  try {
    const g = loadProjectConfig(root).git || {};
    return [...new Set([...(g.protectedBranches || ['main', 'master']), g.integrationBranch].filter((b) => typeof b === 'string' && /^[\w./-]+$/.test(b)))];
  } catch { return ['main', 'master', 'production', 'prod', 'uat']; }
}

function listOpenVisibleRuns(root) {
  const dir = path.join(root, '.harness', 'visible');
  try {
    return fs.readdirSync(dir)
      .map((d) => readJsonSafe(path.join(dir, d, 'run.json'), null))
      .filter((r) => r && !VISIBLE_TERMINAL.has(r.status))
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id || '').localeCompare(String(b.id || '')));
  } catch { return []; }
}

function governedGlobs(root, charter) {
  const out = new Set(charter.allowedPaths?.length ? charter.allowedPaths : ['src/**', 'docs/**', 'tests/**', 'test/**', '__tests__/**']);
  const team = readJsonSafe(path.join(root, '.harness', 'team.json'), null);
  for (const m of team?.members || []) {
    if (m?.level === 'lead' && Array.isArray(m.scope)) {
      for (const s of m.scope) if (typeof s === 'string' && s.trim()) out.add(s.trim());
    }
  }
  return [...out];
}

function recordAttribution(root, runId, entry) {
  try {
    const file = path.join(root, '.harness', 'visible', String(runId), 'edits.jsonl');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, `${JSON.stringify({ ts: new Date().toISOString(), ...entry })}\n`);
  } catch { /* attribution is best-effort and must never break tool calls */ }
}

/**
 * Loop check: many small edits to ONE file in one cycle usually mean the same broken approach tried again and again
 * (a pattern harness builders measured in 2026 traces). Edit LOOP_EDITS, then every LOOP_EVERY more, of the same file
 * since the run's last verify gets a non-blocking note to step back. Never blocks; best effort.
 */
export const LOOP_EDITS = 8;
const LOOP_EVERY = 4;
export function loopNote(root, run, rel) {
  try {
    const file = path.join(root, '.harness', 'visible', String(run.id), 'edits.jsonl');
    const since = run.lastVerify?.at ? Date.parse(run.lastVerify.at) : 0;
    let n = 0;
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line) continue;
      let e; try { e = JSON.parse(line); } catch { continue; }
      if (e.file === rel && (!since || Date.parse(e.ts) > since)) n += 1;
    }
    if (n < LOOP_EDITS || (n - LOOP_EDITS) % LOOP_EVERY !== 0) return '';
    return `[harness loop check] This is edit ${n} to ${rel} in run ${run.id} since its last verify. Many small edits to one file often mean the same approach failing again. Stop, reread the goal, the interface contract and the last error, then try a different approach, or report what blocks you instead of editing again.`;
  } catch { return ''; }
}

const GOVERNANCE_ASK_FILES = new Set([
  '.harness/charter.md',
  '.harness/config.json',
  '.harness/team.json',
  'agents.md',
  'claude.md',
  'gemini.md'
]);

const READONLY_AGENTS = new Set(['reviewer', 'security']);

/**
 * Evaluate a target file path.
 * Returns { decision: 'allow' | 'deny' | 'ask', reason: string, activeRun?: object }.
 */
export function fileGuardDecision(file, root, { isAgy = false, agentId = '', env = process.env, caseInsensitive = caseInsensitiveFs(root) } = {}) {
  if (typeof file !== 'string' || !file) return { decision: 'allow', reason: '' };
  if (env.HARNESS_WORKER === '1' && env.HARNESS_WORKER_READONLY === '1') {
    return { decision: 'deny', reason: `read-only harness worker (${env.HARNESS_WORKER_ID || 'worker'}) may not edit files (${file})` };
  }
  const aid = String(agentId || '').trim().toLowerCase();
  if (aid && READONLY_AGENTS.has(aid)) {
    return { decision: 'deny', reason: `read-only agent (${agentId}) may not edit files (${file})` };
  }
  // Windows and macOS: "SRC/App.js" is the same file as "src/App.js", so paths and patterns are compared without case
  // there (before, a different spelling slipped past the gate and the charter's forbiddenPaths).
  const rel = projectRelPath(root, file, { caseInsensitive });
  if (rel === null) return { decision: 'allow', reason: '' };
  const low = rel.toLowerCase();
  const key = caseInsensitive ? low : rel;
  const fold = (list) => (caseInsensitive ? (list || []).map((g) => String(g).toLowerCase()) : (list || []));
  const base = low.split('/').pop();
  const installed = fs.existsSync(path.join(root, '.harness', 'MANIFEST.json'));

  // 1. Always-blocked critical paths
  if ((base === '.env' || base.startsWith('.env.')) && base !== '.env.example') {
    return { decision: 'deny', reason: `${rel} holds secrets (.env files are never edited by an agent)` };
  }
  if (low === '.git' || low.startsWith('.git/')) {
    return { decision: 'deny', reason: `${rel} is inside .git/` };
  }
  if (low.startsWith('.harness/releases/')) {
    return { decision: 'deny', reason: `${rel} is a release snapshot (never edited)` };
  }

  // 2. Installed-project core & hook-config immutability
  if (installed) {
    if (/^\.harness\/[^/]+\.mjs$/.test(low) || low.startsWith('.harness/lib/') || low === '.harness/manifest.json') {
      return { decision: 'deny', reason: `${rel} is harness core code in an installed project (report the gap to the template instead)` };
    }
    if (low === '.claude/settings.json' || low === '.agents/hooks.json' || low === '.codex/hooks.json') {
      return { decision: 'deny', reason: `${rel} configures harness runtime hooks/permissions (never edited by an agent in an installed project)` };
    }
  }

  // 3. Charter forbiddenPaths (excluding .harness/** which has tiered rules above/below, and preserving .env.example)
  const charter = readCharter(path.join(root, '.harness', 'charter.md'));
  const extraForbidden = (charter.forbiddenPaths || []).filter((g) => {
    const s = String(g).trim().replace(/\\/g, '/');
    if (/^\.?\/?\.harness(?:\/|$)/.test(s)) return false;
    if (base === '.env.example' && /^\.env\*?$/i.test(s)) return false;
    return true;
  });
  if (extraForbidden.length && matchesAny(key, fold(extraForbidden))) {
    return { decision: 'deny', reason: `${rel} is forbidden by .harness/charter.md (forbiddenPaths)` };
  }

  // 4. Headless daemon worker scope & test-isolation enforcement (HARNESS_WORKER=1)
  if (env.HARNESS_WORKER === '1') {
    if (env.HARNESS_WORKER_NO_TESTS === '1' && isTestFilePath(rel)) {
      return { decision: 'deny', reason: `${rel} is a test file and may only be edited by QA_AUDITOR (worker ${env.HARNESS_WORKER_ID || ''})` };
    }
    if (env.HARNESS_WORKER_FILES) {
      let allowed = null;
      try { allowed = JSON.parse(env.HARNESS_WORKER_FILES); } catch { allowed = null; }
      if (Array.isArray(allowed) && allowed.length && !insideTargets(key, fold(allowed))) {
        return { decision: 'deny', reason: `${rel} is outside worker ${env.HARNESS_WORKER_ID || ''} targetFiles (${allowed.join(', ')})` };
      }
    }
    return { decision: 'allow', reason: '' };
  }

  // 5. Governance & rule files: require owner confirmation (Claude uses permissions.ask; Antigravity uses force_ask here)
  if (GOVERNANCE_ASK_FILES.has(low) || low.startsWith('.claude/agents/') || low.startsWith('.claude/commands/')) {
    return { decision: 'ask', reason: `${rel} changes harness governance or agent rules; confirm with the owner first` };
  }

  // 6. Controller-First Gate (active in installed projects by default, or when config.guard.controllerFirst === true)
  const cfg = loadProjectConfig(root);
  const controllerFirst = cfg.guard?.controllerFirst !== undefined ? Boolean(cfg.guard.controllerFirst) : installed;
  if (controllerFirst && !low.startsWith('.harness/') && !low.startsWith('.agent-state/') && !low.startsWith('.claude/') && !low.startsWith('.agents/')) {
    const governed = governedGlobs(root, charter);
    if (matchesAny(key, fold(governed))) {
      const open = listOpenVisibleRuns(root);
      const active = open.length ? open[open.length - 1] : null;
      if (!active) {
        return {
          decision: 'deny',
          reason: `Controller-First Gate: no active harness run (.harness/visible/<id>/run.json) for editing ${rel}. Start a run first: node .harness/visible.mjs brief --goal "<task>"${isAgy ? ' --editor antigravity' : ''} && node .harness/visible.mjs assign <RUN_ID> '<json>' — or, for a small change by one lead, in one step: node .harness/visible.mjs quick --goal "<task>" --files "${rel}"${isAgy ? ' --editor antigravity' : ''}. On Windows PowerShell pass JSON with --file .harness/visible/<RUN_ID>/plan.json. (To opt out: set "guard": {"controllerFirst": false} in .harness/config.json.)`
        };
      }
      if (active.status === 'BRIEFED' || !Array.isArray(active.assignments) || !active.assignments.length) {
        return {
          decision: 'deny',
          reason: `Controller-First Gate: run ${active.id} is ${active.status} (not yet delegated). Run: node .harness/visible.mjs assign ${active.id} '<delegation json>' (on Windows PowerShell: --file .harness/visible/${active.id}/plan.json) before editing ${rel}`
        };
      }
      const leads = active.leads || [];
      const hasQaLead = leads.some((l) => String(l.role).toUpperCase() === 'QA_AUDITOR');
      const foldedLeads = leads.map((l) => ({ ...l, scope: fold(l.scope) }));
      const owner = active.assignments.find((a) => {
        if (!insideTargets(key, fold(a.files))) return false;
        const lead = foldedLeads.find((l) => l.id === a.lead);
        return !lead || !leads.length || leadOwns(lead, key, foldedLeads);
      });
      if (!owner) {
        const assignedList = active.assignments.flatMap((a) => a.files || []).join(', ');
        return {
          decision: 'deny',
          reason: `Controller-First Gate: ${rel} is outside the assigned files of active run ${active.id} (${assignedList || 'none'})`
        };
      }
      const ownerLead = leads.find((l) => l.id === owner.lead);
      if (ownerLead && hasQaLead && String(ownerLead.role).toUpperCase() !== 'QA_AUDITOR' && isTestFilePath(rel)) {
        return {
          decision: 'deny',
          reason: `Controller-First Gate: ${rel} is a test file and may only be owned by lead-qa (run ${active.id})`
        };
      }
      if (aid) {
        const orchId = String(active.orchestrator || 'orchestrator').toLowerCase();
        if (aid === orchId || aid === 'orchestrator') {
          return {
            decision: 'deny',
            reason: `Controller-First Gate: ${active.orchestrator || 'orchestrator'} only plans and delegates — let ${owner.lead} edit ${rel} (run ${active.id})`
          };
        }
        const callerAssign = active.assignments.find((a) => a.lead.toLowerCase() === aid);
        const knownLead = leads.find((l) => String(l.id || '').toLowerCase() === aid);
        const actorLead = callerAssign?.lead || knownLead?.id || '';
        if (actorLead && actorLead !== owner.lead) {
          return {
            decision: 'deny',
            reason: `Controller-First Gate: ${rel} belongs to ${owner.lead}, not ${actorLead} (run ${active.id})`
          };
        }
      }
      return { decision: 'allow', reason: '', activeRun: active, rel };
    }
  }

  return { decision: 'allow', reason: '' };
}

/** Drop heredoc bodies that are data for a program (node - <<'EOF' …), keep those fed into a shell (bash <<EOF …). */
function stripDataHeredocs(cmd) {
  return cmd.replace(/(^|[^\n]*?)<<-?\s*(['"]?)(\w+)\2[^\n]*\n[\s\S]*?\n\s*\3\s*(?=\n|$)/g, (all, before) =>
    (/\b(?:sh|bash|zsh|dash|pwsh|powershell|cmd)\b\s*(?:-\w+\s*)*$/.test(String(before).trim()) ? all : `${before}<<HEREDOC_DATA`));
}

// git's own options may come before the subcommand: git -C dir push, git -c k=v reset, git --git-dir=x push.
const GIT = String.raw`\bgit(?:\.exe)?(?:\s+(?:-C\s+\S+|-c\s+\S+|--(?:git-dir|work-tree|namespace|exec-path)(?:=\S+|\s+\S+)|--no-pager|--paginate|--bare|--no-replace-objects|-P|-p))*\s+`;
const gitCmd = (sub, rest = '', flags = '') => new RegExp(`${GIT}${sub}\\b${rest}`, flags);

function stripDataQuotes(cmd) {
  let out = ''; let i = 0;
  while (i < cmd.length) {
    const ch = cmd[i];
    if (ch !== '"' && ch !== "'") { out += ch; i++; continue; }
    let j = i + 1;
    while (j < cmd.length && cmd[j] !== ch) { if (ch === '"' && cmd[j] === '\\') j++; j++; }
    const quoted = cmd.slice(i, j + 1);
    const segment = out.slice(Math.max(out.lastIndexOf(';'), out.lastIndexOf('&'), out.lastIndexOf('|'), out.lastIndexOf('\n')) + 1);
    const runsAsShell = /\b(?:sh|bash|zsh|dash|pwsh|powershell|cmd)(?:\.exe)?\b[^"']*(?:\s-c|\s-Command|\s\/c|\s-EncodedCommand)\b[^"']*$|\beval\s*$|\bInvoke-Expression\s*$|\biex\s*$/i.test(segment);
    const gitArg = gitCmd('push', `[^"']*$`).test(segment);
    out += runsAsShell || gitArg ? ` ${quoted.slice(1, -1)} ` : '""';
    i = j + 1;
  }
  return out;
}

function currentBranch(root) {
  try {
    const r = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root, encoding: 'utf8', timeout: 3000 });
    const b = r.status === 0 ? r.stdout.trim() : '';
    return b === 'HEAD' ? '' : b;
  } catch { return ''; }
}

const cleanTok = (t) => String(t || '').trim().replace(/^["']|["']$/g, '').replace(/[;,\)]+$/, '');
const looksLikePath = (t) => Boolean(t) && !t.startsWith('-') && !/^https?:\/\//i.test(t) && !/^\/dev\/null$/i.test(t) && t !== 'NUL' && !/^\d+$/.test(t);

/** Extract candidate file paths being written/deleted by shell redirections, file commands, or inline scripts. */
function extractShellWriteTargets(rawCmd, strippedCmd) {
  const targets = new Set();
  const add = (tok) => { const c = cleanTok(tok); if (looksLikePath(c)) targets.add(c); };

  // 1. Redirections (> file, >> file, 1> file) and `| tee [-a] file` on stripped command (ignores quotes in echo/node data)
  const noFdDup = strippedCmd.replace(/\d*>&\d+/g, '');
  for (const m of noFdDup.matchAll(/(?:^|[\s;|&])(?:\d?>>?|\|>)\s*([^\s;&|<>]+)/g)) {
    const tok = m[1];
    if (tok !== '""') add(tok);
  }
  // Also catch quoted redirection targets in raw command (e.g. `echo x > ".env"`)
  const rawNoHeredoc = stripDataHeredocs(rawCmd).replace(/\d*>&\d+/g, '');
  for (const m of rawNoHeredoc.matchAll(/(?:^|[\s;|&])(?:\d?>>?)\s*(['"])([^'"]+)\1/g)) add(m[2]);
  for (const m of rawNoHeredoc.matchAll(/\|\s*tee(?:\s+-[a-z]+)*\s+(['"]?)([^\s;&|'"]+)\1/gi)) add(m[2]);

  // 2. Shell file-mutating commands per segment
  const segments = [];
  const pushSeg = (text, depth = 0) => {
    for (const seg of String(text).split(/[;&|\n]+/)) {
      const s = seg.trim();
      if (!s) continue;
      // code run by another shell (cmd /c "...", powershell -Command "...", bash -c '...') is checked like the outer command
      const inner = depth < 3 && s.match(/^(?:cmd(?:\.exe)?\s+\/[ck]|(?:powershell|pwsh)(?:\.exe)?(?:\s+-(?!c(?:ommand)?\b)\w+)*\s+-c(?:ommand)?|(?:ba|z)?sh\s+-c)\s+([\s\S]+)$/i);
      if (inner) { pushSeg(inner[1].trim().replace(/^(['"])([\s\S]*)\1$/, '$2'), depth + 1); continue; }
      segments.push(s);
    }
  };
  pushSeg(rawNoHeredoc);
  // .NET file APIs from PowerShell: [System.IO.File]::WriteAllText('.env', …), [IO.File]::Delete(…), [IO.Directory]::Delete(…)
  for (const m of rawNoHeredoc.matchAll(/\[(?:System\.)?IO\.(?:File|Directory)\]::(\w+)\s*\(([^)]*)\)/gi)) {
    if (!/^(?:Write|Append|Delete|Move|Copy|Replace|Create|Open(?:Write)?|SetAttributes|Encrypt|Decrypt)/i.test(m[1])) continue;
    for (const a of m[2].matchAll(/(['"])([^'"]+)\1/g)) add(a[2]);
  }
  // PowerShell cmdlets and their aliases, and cmd.exe built-ins, that write, move, rename or delete: every path argument
  // counts, after the switches (-Force, -Recurse, /y) and the parameters that take a non-path value (-Value x, -ItemType File).
  const PS_WRITE = /^(?:Set-Content|Add-Content|Out-File|Clear-Content|Remove-Item|New-Item|Rename-Item|Move-Item|Copy-Item|sc|ac|clc|ri|ni|ren|rni|rename|mi|cpi|move|copy|xcopy|del|erase|rd|rmdir)\b([\s\S]*)$/i;
  const PS_VALUE_PARAM = /^-(?:Value|ItemType|Type|Encoding|Filter|Include|Exclude|Credential|Stream|Width|Delimiter|InputObject)$/i;
  for (const s of segments) {
    const ps = s.match(PS_WRITE);
    if (ps) {
      const toks = [...ps[1].matchAll(/(['"])([^'"]*)\1|(\S+)/g)].map((m) => ({ v: m[2] ?? m[3], quoted: m[2] !== undefined }));
      for (let i = 0; i < toks.length; i++) {
        const { v, quoted } = toks[i];
        if (!quoted && /^-/.test(v)) {
          if (/^-(?:Literal)?Path$|^-FilePath$|^-Destination$|^-NewName$|^-Name$/i.test(v)) { if (toks[i + 1]) add(toks[i + 1].v); i += 1; } else if (PS_VALUE_PARAM.test(v)) i += 1;
          continue;
        }
        if (!quoted && /^\/[a-z?]$/i.test(v)) continue; // cmd switches: /y /q /s
        add(v);
      }
    }
    // POSIX rm / unlink / truncate / touch
    const rm = s.match(/^(?:rm|unlink|truncate|touch)\b([\s\S]*)$/);
    if (rm) {
      for (const tok of rm[1].matchAll(/(?:^|\s)(?:(['"])([^'"]+)\1|([^\s'"]+))/g)) {
        const v = tok[2] ?? tok[3];
        if (looksLikePath(v)) add(v);
      }
    }
    // mv / cp / Move-Item / Copy-Item: last path argument is the destination; for mv source is also removed
    const mvcp = s.match(/^(?:mv|cp|Move-Item|Copy-Item)\b([\s\S]*)$/i);
    if (mvcp) {
      const args = [...mvcp[1].matchAll(/(?:^|\s)(?:(['"])([^'"]+)\1|([^\s'"]+))/g)].map((m) => m[2] ?? m[3]).filter(looksLikePath);
      if (args.length >= 2) {
        add(args[args.length - 1]);
        if (/^(?:mv|Move-Item)/i.test(s)) add(args[0]);
      }
    }
    // sed -i / perl -i in-place edit (last non-flag arg is target file)
    if (/^(?:sed|perl)\b[^\n]*\s-[a-z]*i/i.test(s)) {
      const args = [...s.matchAll(/(?:^|\s)(?:(['"])([^'"]+)\1|([^\s'"]+))/g)].slice(1).map((m) => m[2] ?? m[3]).filter(looksLikePath);
      if (args.length) add(args[args.length - 1]);
    }
  }

  // 3. Inline script writes (node -e / python -c) targeting file paths via known write/delete APIs
  if (/\b(?:node|python3?|py)\b/i.test(rawCmd) && /\b(?:writeFileSync|writeFile|appendFileSync|appendFile|rmSync|unlinkSync|renameSync|copyFileSync|truncateSync|write_text|write_bytes|unlink|rmtree|open)\b/.test(rawCmd)) {
    for (const m of rawCmd.matchAll(/\b(?:writeFileSync|writeFile|appendFileSync|appendFile|rmSync|unlinkSync|renameSync|copyFileSync|truncateSync|rmtree)\s*\(\s*(['"`])([^'"`]+)\1/g)) {
      add(m[2]);
    }
    for (const m of rawCmd.matchAll(/\b(?:copyFileSync|renameSync)\s*\([^,]+,\s*(['"`])([^'"`]+)\1/g)) {
      add(m[2]);
    }
    for (const m of rawCmd.matchAll(/\bopen\s*\(\s*(['"])([^'"]+)\1\s*,\s*['"][wax+]/g)) {
      add(m[2]);
    }
    for (const m of rawCmd.matchAll(/\bPath\s*\(\s*(['"])([^'"]+)\1\s*\)\s*\.\s*(?:write_text|write_bytes|unlink)/g)) {
      add(m[2]);
    }
  }

  return [...targets];
}

const HUMAN_APPROVAL_CMD_RULES = [
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/visible\.mjs["']?\s+rollback\b/i, 'visible.mjs rollback restores files and requires owner confirmation'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/visible\.mjs["']?\s+visual\s+confirm\b/i, 'visible.mjs visual confirm requires the human to inspect the UI and confirm'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/sessions\.mjs["']?\s+merge\b/i, 'sessions.mjs merge lands a branch and requires owner confirmation'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/sessions\.mjs["']?\s+cleanup\b/i, 'sessions.mjs cleanup deletes worktrees/branches and requires owner confirmation'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/backlog\.mjs["']?\s+(?:approve|import|ready|block)\b/i, 'mutating backlog approval/status requires owner confirmation'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/feature\.mjs["']?\s+(?:approve|cancel)\b/i, 'feature.mjs approve/cancel requires owner confirmation'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/hunt\.mjs["']?\s+(?:approve|cancel)\b/i, 'hunt.mjs approve/cancel requires owner confirmation'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/team\.mjs["']?\s+(?:auto-assign|adapt-scopes\b[^\n]*--apply)/i, 'modifying team.json/scopes requires owner confirmation'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/daemon\.mjs["']?[^\n]*--autonomous\b/i, 'starting autonomous daemon requires owner confirmation'],
  [/\bnode(?:\.exe)?\s+["']?(?:\.\/)?\.harness\/memory\.mjs["']?\s+(?:forget|forget-auto|promote)\b/i, 'deleting or promoting memory rules requires owner confirmation']
];

export function commandGuardDecision(cmd, root, { branches = protectedBranches(root), current = () => currentBranch(root), isAgy = false, agentId = '', env = process.env } = {}) {
  const raw = String(cmd || '');
  const c = stripDataQuotes(stripDataHeredocs(raw));

  // 1. Read-only headless worker or read-only agent shell restriction
  const aid = String(agentId || '').trim().toLowerCase();
  const isReadOnlyWorker = env.HARNESS_WORKER === '1' && env.HARNESS_WORKER_READONLY === '1';
  const isReadOnlyAgent = Boolean(aid && READONLY_AGENTS.has(aid));
  if (isReadOnlyWorker || isReadOnlyAgent) {
    const who = isReadOnlyWorker
      ? `read-only harness worker (${env.HARNESS_WORKER_ID || 'worker'})`
      : `read-only agent (${agentId})`;
    const writeTargets = extractShellWriteTargets(raw, c);
    if (writeTargets.length) {
      return { decision: 'deny', reason: `${who} may not write/delete files via shell (${writeTargets.join(', ')})` };
    }
    if (gitCmd('(?:add|commit|checkout|switch|reset|clean|merge|rebase|cherry-pick|push|tag|branch\\s+-[dDmM])').test(c)) {
      return { decision: 'deny', reason: `${who} may not mutate git state` };
    }
  }

  // 2. Destructive git guards (always hard deny)
  if (gitCmd('reset', String.raw`[^;&|\n]*--hard\b`).test(c)) return { decision: 'deny', reason: 'git reset --hard throws away work' };
  if (gitCmd('clean', String.raw`[^;&|\n]*\s-[a-z]*f`, 'i').test(c)) return { decision: 'deny', reason: 'git clean -f deletes untracked files' };
  let hasNonProtectedPush = false;
  for (const m of c.matchAll(gitCmd('push', String.raw`([^;&|\n]*)`, 'g'))) {
    const args = m[1];
    const positional = args.trim().split(/\s+/).filter((a) => a && !a.startsWith('-'));
    if (positional.length <= 1 || positional.slice(1).every((r) => r === 'HEAD')) {
      const cur = current();
      if (cur && branches.includes(cur)) return { decision: 'deny', reason: `push of the current branch '${cur}', which is protected` };
    }
    if (/(?:^|\s)(?:--force(?:-with-lease)?|-f|-[a-z]*f[a-z]*)(?=\s|=|$)/.test(args) || /(?:^|\s)\+\S/.test(args)) return { decision: 'deny', reason: 'force push' };
    if (/(?:^|\s)--(?:all|mirror)\b/.test(args)) return { decision: 'deny', reason: 'git push --all/--mirror reaches protected branches' };
    for (const b of branches) {
      const esc = b.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
      if (new RegExp(`(?:\\s|:|refs/heads/)${esc}(?=\\s|$)`).test(args)) return { decision: 'deny', reason: `push to the protected branch '${b}'` };
    }
    hasNonProtectedPush = true;
  }

  // 3. Charter forbiddenTools enforcement (rm -rf, npm publish, mutating git remote)
  const charter = readCharter(path.join(root, '.harness', 'charter.md'));
  const ft = (charter.forbiddenTools || []).map((t) => String(t).toLowerCase());
  if (ft.some((t) => t.includes('rm -rf'))) {
    if (/\brm\s+(?:-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r|-[a-z]*r\s+-[a-z]*f|-[a-z]*f\s+-[a-z]*r)\b/i.test(c)
      || /\bRemove-Item\b[^\n;&|]*(?:-Recurse[^\n;&|]*-Force|-Force[^\n;&|]*-Recurse)\b/i.test(c)
      || /\brmdir\b[^\n;&|]*(?:\/s[^\n;&|]*\/q|\/q[^\n;&|]*\/s)\b/i.test(c)) {
      return { decision: 'deny', reason: 'recursive force-delete (rm -rf) is forbidden by .harness/charter.md' };
    }
  }
  if (ft.some((t) => t.includes('npm publish')) && /\b(?:npm|pnpm|yarn)\s+publish\b/i.test(c)) {
    return { decision: 'deny', reason: 'npm publish is forbidden by .harness/charter.md' };
  }
  if (ft.some((t) => t.includes('git remote')) && gitCmd('remote', String.raw`\s+(?:add|set-url|remove|rm|rename|prune|set-head|set-branches)\b`).test(c)) {
    return { decision: 'deny', reason: 'modifying git remotes is forbidden by .harness/charter.md' };
  }

  // 4. Shell-write bypass check against fileGuardDecision (also collects attribution for allowed run writes)
  let askReason = '';
  const attributed = [];
  for (const target of extractShellWriteTargets(raw, c)) {
    const res = fileGuardDecision(target, root, { isAgy, agentId, env });
    if (res.decision === 'deny') {
      return { decision: 'deny', reason: `shell command writes/deletes guarded path — ${res.reason}` };
    }
    if (res.decision === 'ask' && !askReason) askReason = `shell command modifies guarded path — ${res.reason}`;
    if (res.decision === 'allow' && res.activeRun) {
      attributed.push({ runId: res.activeRun.id, file: res.rel });
    }
  }
  if (askReason) return { decision: 'ask', reason: askReason };

  // 5. Human-approval CLI commands & non-protected git push (Antigravity force_ask parity)
  for (const [re, reason] of HUMAN_APPROVAL_CMD_RULES) {
    if (re.test(c)) return { decision: 'ask', reason };
  }
  if (hasNonProtectedPush) return { decision: 'ask', reason: 'git push requires explicit owner confirmation' };

  return { decision: 'allow', reason: '', ...(attributed.length ? { attributed } : {}) };
}

// ───────────────────────────── CLI entrypoint ─────────────────────────────
if (isMain) {
  // Codex: a call the guard cannot read is blocked, not waved through (R11). Claude Code and Antigravity keep their old behaviour.
  let input = '';
  try { input = fs.readFileSync(0, 'utf8'); } catch (e) {
    if (CODEX_FLAG || CURSOR_FLAG) failClosed(`could not read the tool call (${String(e?.message || e).slice(0, 120)})`);
    if (AGY_FLAG) console.log(JSON.stringify({ decision: 'allow' }));
    process.exit(0);
  }
  let call;
  try { call = JSON.parse(input); } catch {
    if (CODEX_FLAG || CURSOR_FLAG) failClosed('got a tool call that is not JSON');
    if (AGY_FLAG) console.log(JSON.stringify({ decision: 'allow' }));
    process.exit(0);
  }

  const isCodex = CODEX_FLAG;
  const isAgy = !isCodex && (AGY_FLAG || Boolean(call?.toolCall || call?.hookEventName === 'PreToolUse'));
  const isCursor = !isCodex && !isAgy && isCursorHook(call);
  // A guard that crashes must not let the step through unseen: Antigravity ignores a hook that fails and runs the tool
  // ("safety gates should exit 0 and print a deny decision even on internal errors", antigravity.google/docs/hooks), and
  // Claude Code treats a crash as a non-blocking error. So an internal error asks the person instead of allowing.
  process.on('uncaughtException', (e) => failClosed(`hit an internal error (${String(e?.message || e).slice(0, 160)})`, { isAgy, isCodex, isCursor }));
  const root = isCodex && !process.env.CLAUDE_PROJECT_DIR && !process.env.HARNESS_ROOT ? harnessRootFrom(typeof call?.cwd === 'string' && call.cwd ? call.cwd : process.cwd()) : resolveRoot(call);
  const editor = isAgy ? 'antigravity' : isCodex ? 'codex' : isCursor ? 'cursor' : 'claude-code';
  const tool = String(isAgy ? (call?.toolCall?.name || call?.tool_name || '') : (call?.tool_name || call?.toolCall?.name || ''));
  const ti = (isAgy ? (call?.toolCall?.args || call?.tool_input) : (call?.tool_input || call?.toolCall?.args)) || {};
  const agentId = String(call?.agent_name || call?.subagent_type || call?.agentName || call?.agent || '').trim();

  const emitAllow = () => {
    if (isAgy) console.log(JSON.stringify({ decision: 'allow' }));
    process.exit(0);
  };
  const emitDeny = (why) => {
    if (isAgy) {
      console.log(JSON.stringify({ decision: 'deny', reason: `[harness guard] BLOCKED: ${why}` }));
      process.exit(0);
    }
    process.stderr.write(`[harness guard] BLOCKED: ${why}\nAsk the owner; they run this themselves if it is really wanted.\n`);
    process.exit(2);
  };
  const emitAsk = (why) => {
    // Codex has no "ask": an ask decision fails and the tool runs anyway, so the step is blocked and left to the person.
    if (isCodex) emitDeny(`${why} (this needs the owner's OK, and Codex cannot ask; the owner does this step themselves)`);
    // Cursor accepts "ask" from preToolUse but does not enforce it, and it does not read Claude's ask rules: block instead.
    if (isCursor) emitDeny(`${why} (this needs the owner's OK, and Cursor cannot ask from a hook; the owner does this step themselves)`);
    if (isAgy) {
      console.log(JSON.stringify({ decision: 'force_ask', reason: `[harness guard] CONFIRM REQUIRED: ${why}` }));
      process.exit(0);
    }
    // Claude Code enforces ask rules declaratively in .claude/settings.json
    process.exit(0);
  };

  if (isCodex && /^(apply_patch|Edit|Write)$/i.test(tool) && typeof ti.command === 'string') {
    const base = typeof call?.cwd === 'string' && call.cwd ? call.cwd : process.cwd();
    const results = patchPaths(ti.command).map((p) => [p, fileGuardDecision(path.resolve(base, p), root, { agentId })]);
    for (const [, res] of results) if (res.decision === 'deny') emitDeny(res.reason);
    for (const [, res] of results) if (res.decision === 'ask') emitAsk(res.reason);
    for (const [, res] of results) if (res.activeRun) recordAttribution(root, res.activeRun.id, { agent: agentId || 'orchestrator-or-unknown', editor, tool, file: res.rel });
    emitAllow();
  } else if (/^(Edit|Write|MultiEdit|NotebookEdit|Delete|write_file|edit_file|write_to_file|replace_file_content|multi_replace_file_content)$/i.test(tool)) {
    const targetFile = ti.file_path || ti.notebook_path || ti.Path || ti.TargetFile || ti.AbsolutePath || ti.path || ti.filePath || ti.target_file;
    const res = fileGuardDecision(targetFile, root, { isAgy, agentId });
    if (res.decision === 'deny') emitDeny(res.reason);
    if (res.decision === 'ask') emitAsk(res.reason);
    if (res.activeRun && targetFile) {
      recordAttribution(root, res.activeRun.id, { agent: agentId || 'orchestrator-or-unknown', editor, tool, file: res.rel });
      const note = isAgy || isCodex || isCursor ? '' : loopNote(root, res.activeRun, res.rel); // Antigravity's PreToolUse has no field the model reads
      if (note) { console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: note } })); process.exit(0); }
    }
    emitAllow();
  } else if (/^(Bash|PowerShell|Shell|run_command)$/i.test(tool)) {
    const cmdStr = ti.command || ti.CommandLine || ti.cmd;
    const res = commandGuardDecision(cmdStr, root, { isAgy, agentId });
    if (res.decision === 'deny') emitDeny(res.reason);
    if (res.decision === 'ask') emitAsk(res.reason);
    if (Array.isArray(res.attributed)) {
      for (const a of res.attributed) {
        recordAttribution(root, a.runId, { agent: agentId || 'orchestrator-or-unknown', editor, tool, file: a.file });
      }
    }
    emitAllow();
  }
  emitAllow();
}
