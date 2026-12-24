#!/usr/bin/env node
/**
 * .harness/doctor.mjs — check this machine is ready, in plain language.
 *   node .harness/doctor.mjs            every check, read-only
 *   node .harness/doctor.mjs --fix      first put back the harness's own hook entries and deny rules that went missing
 *                                       (and a dead controller's PID file); nothing a project wrote is removed or changed
 *   node .harness/doctor.mjs --guard    run the guard on a few tool calls in each app's own shape (no AI is asked)
 *   node .harness/doctor.mjs --canary   ask each installed AI app for the check word in AGENTS.md (a little quota)
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { ROOT, FILES, DIRS, ensureDirs, loadConfig, resolveProfile, engineUsable, listLessons, probeEngine, profileFlags, engineConsent, usesCliDefault, winCommandLine, needsWinShell, findAllOnPath, checkCore, detectVerifyCmd, listProjectFiles, which, helpIfAsked, REMOVED_ENGINES, personStatus, ME_SETUP_CMD, meFile, readPeople, listAvailableModels, pickModelFromAvailable, gitStatusEntries } from './lib/common.mjs';
helpIfAsked(import.meta.url);
import { SKILL_MATCH, SKILL_SCHEMA_MAX, unsupportedSkillPointers, readCharter, loadRoles, loadSkills, skillRulesNotGranted, skillToolsFor, readBacklog, backlogCounts, validateBacklog, listReleases, loadTeam, validateTeam, syncAgents, planScopeAdaptation } from './lib/governance.mjs';
import { resolveStrictness, STRICTNESS_SUMMARY } from './lib/contract.mjs';
import { reviewRules } from './lib/review-rules.mjs';
import { appCanaryWord, hasCanary, APP_CANARY_QUESTION, APP_CANARY_CLIS, APP_CANARY_MANUAL } from './lib/canary.mjs';

/** [major, minor, patch] from '<binary> --version', or null when the app is not installed or prints no version. */
function cliVersion(binary) {
  const bin = which(binary);
  if (!bin) return null;
  const win = needsWinShell(bin);
  const r = spawnSync(win ? winCommandLine(bin, ['--version']) : bin, win ? [] : ['--version'], { encoding: 'utf8', timeout: 8000, shell: win });
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(`${r?.stdout || ''} ${r?.stderr || ''}`);
  return m ? m.slice(1, 4).map(Number) : null;
}

ensureDirs();
const ok = (m) => console.log(`  ✔ ${m}`);
let warnings = 0; let notes = 0;
const warn = (m) => { warnings++; console.log(`  ! ${m}`); };
// A note is information, not a problem: something you may want to do, but the setup is valid without it.
const note = (m) => { notes++; console.log(`  ℹ ${m}`); };
const bad = (m) => console.log(`  ✖ ${m}`);
let problems = 0;

console.log(`Agentic Harness — doctor\nProject folder: ${ROOT}\n`);

// --fix (1.0.81): put back the harness's own hook entries and deny rules that went missing, and a dead controller's PID file.
// It only adds the harness's entries; every other finding is left to the person, with the way to do it.
if (process.argv.includes('--fix')) {
  const { planHeal, applyHeal } = await import('./lib/heal.mjs');
  const manifest = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, '.harness', 'MANIFEST.json'), 'utf8')); } catch { return null; } })();
  const templateRepo = fs.existsSync(path.join(ROOT, 'install.mjs')) && !manifest;
  const pidAlive = (() => { try { const p = Number(fs.readFileSync(FILES.pid, 'utf8').trim()); if (!Number.isInteger(p) || p <= 0) return false; process.kill(p, 0); return true; } catch (e) { return e.code === 'EPERM' ? true : fs.existsSync(FILES.pid) ? false : null; } })();
  const plan = planHeal(ROOT, { manifest, isTemplate: templateRepo, pidFile: FILES.pid, pidAlive });
  console.log('Repair (--fix): the harness\'s own protections');
  if (templateRepo) console.log('  ℹ This is the template repository: its hook files are the source, so there is nothing to put back.');
  else if (!manifest) console.log('  ℹ No .harness/MANIFEST.json: the harness was not installed here with install.mjs, so there is no record to repair from.');
  else if (plan.noRecord) console.log('  ℹ This project was installed before 1.0.81, so MANIFEST.json does not record which hooks the harness wired up. Update the harness first (npx github:sumtaimo/Agentic-Harness#release .), then run --fix again.');
  const done = applyHeal(plan);
  for (const d of done) console.log(d.ok ? `  ✔ put back in ${d.file}: ${d.what.join('; ')}${d.after ? ` (${d.after})` : ''}` : `  ✖ could not change ${d.file}: ${d.error}`);
  if (!done.length && manifest && !plan.noRecord) console.log('  ✔ nothing to put back: every harness hook and deny rule is in place');
  for (const l of plan.left) console.log(`  ℹ left for you: ${l}`);
  if (done.some((d) => d.ok && d.file !== '.harness/daemon.pid')) console.log('  ℹ Only harness entries were added. See them with git diff; undo with git checkout -- <file>. Commit them so teammates get them too.');
  console.log('');
}

console.log('Basics');
const major = Number(process.versions.node.split('.')[0]);
major >= 18 ? ok(`Node.js ${process.versions.node}`) : (bad(`Node.js ${process.versions.node} is too old — install Node 18 or newer from https://nodejs.org`), problems++);
let config;
try { config = loadConfig(); ok('.harness/config.json is valid'); } catch (e) { bad(`.harness/config.json is broken: ${e.message}`); process.exit(1); }
try {
  execFileSync('git', ['--version'], { stdio: 'ignore' });
  try { execFileSync('git', ['rev-parse', '--verify', 'HEAD'], { cwd: ROOT, stdio: 'ignore' }); ok('Git repository with commits (undo is possible)'); }
  catch {
    let inRepo = false; try { inRepo = execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() === 'true'; } catch { /* no repository */ }
    warn(inRepo ? 'This git repository has no commit yet, so there is nothing to undo back to. Recommended: run  git add -A && git commit -m start'
      : 'This folder is not a git repository yet. Recommended so you can undo AI changes: run  git init && git add -A && git commit -m start');
  }
} catch { warn('Git is not installed. The harness works without it, but you cannot easily undo AI changes. Install from https://git-scm.com'); }

console.log('\nAI engines — installed? and does "<engine> --help" list every flag in config.json?');
for (const [name, p] of Object.entries(config.profiles)) {
  // An engine the harness dropped (kept only because an older config.json still lists it): never probed, never used.
  if (REMOVED_ENGINES[name]) { warn(`${name.padEnd(12)} no longer supported (${REMOVED_ENGINES[name]}); the harness never uses it. Remove "${name}" from "profiles" and "autoOrder" in .harness/config.json.`); continue; }
  const probe = probeEngine(p, { force: true });
  const flags = profileFlags(p);
  const preferred = name === config.activeProfile || (config.activeProfile === 'auto' && (config.autoOrder || [])[0] === name);
  if (!probe.installed) {
    // agy is often installed but not on PATH (the Antigravity app puts it in %LOCALAPPDATA%\agy\bin or ~/.gemini/bin): say exactly how to fix it.
    const hidden = name === 'antigravity' && process.env.HARNESS_ENGINES === undefined && [
      ...(process.env.LOCALAPPDATA ? ['agy.exe', 'agy'].map((b) => path.join(process.env.LOCALAPPDATA, 'agy', 'bin', b)) : []),
      ...['agy.exe', 'agy'].map((b) => path.join(os.homedir(), '.gemini', 'bin', b))
    ].find((f) => fs.existsSync(f));
    const hiddenDir = hidden ? path.dirname(hidden) : path.join(os.homedir(), '.gemini', 'bin');
    const pathFix = process.platform === 'win32'
      ? `[Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path','User') + ";${hiddenDir}", 'User')   (PowerShell, then open a new terminal)`
      : `echo 'export PATH="$HOME/.gemini/bin:$PATH"' >> ~/.zshrc   (or ~/.bashrc, then open a new terminal)`;
    if (hidden) { warn(`${name.padEnd(12)} agy is installed at ${hidden} but that folder is not on your PATH, so the harness cannot use it. Fix:  ${pathFix}`); continue; }
    // Missing first choice is only a warning when nothing else can stand in; otherwise "auto" simply uses the next engine.
    const others = Object.keys(config.profiles).filter((k) => k !== name && probeEngine(config.profiles[k]).installed);
    if (preferred && !others.length) warn(`${name.padEnd(12)} not installed, and it is your first-choice engine (${config.activeProfile === 'auto' ? 'first in "autoOrder"' : '"activeProfile"'}). Install '${p.binary}' or another engine.`);
    else if (preferred) note(`${name.padEnd(12)} not installed (first in your order); the next one is used: ${others.join(', ')}`);
    else console.log(`  · ${name.padEnd(12)} not installed`);
    continue;
  }
  if (name === 'antigravity' && process.env.HARNESS_ENGINES === undefined) {
    const agyHits = findAllOnPath(p.binary);
    if (agyHits.length > 1) warn(`${name.padEnd(12)} multiple '${p.binary}' binaries on PATH — using #1 (${agyHits[0]}), shadowing: ${agyHits.slice(1).join(', ')}. Keep one copy on PATH to avoid version mismatches.`);
  }
  if (!probe.checked && !flags.length) { ok(`${name.padEnd(12)} ${probe.binPath} — no command-line flags to check`); continue; }
  if (!probe.checked) { warn(`${name.padEnd(12)} ${probe.binPath} — flags not checked (${probe.error})${probe.compatible ? ' — used anyway (verified profile)' : ' → will NOT be used (unverified profile); fix the CLI or its "args" in config.json'}`); continue; }
  if (usesCliDefault(p)) warn(`${name.padEnd(12)} has no model names in config.json, so every job runs on the CLI's own default model (no job-fit, may waste quota). Set profiles.${name}.models (fast / medium / high) from '${p.binary} --help' or its model list.`);
  const consent = engineConsent(name);
  const allowed = consent === true ? 'ALLOWED' : consent === false ? 'you chose NOT to allow it' : 'not allowed yet: run  node .harness/engines.mjs';
  if (probe.compatible) (consent === true ? ok : note)(`${name.padEnd(12)} ${probe.binPath} — all ${flags.length} flag(s) found: ${flags.join(' ')} — ${allowed}`);
  else bad(`${name.padEnd(12)} ${probe.binPath} — --help does NOT list: ${probe.missing.join(' ')}  → will fall back to "auto". Fix "args" in config.json.`);
}
try {
  const active = resolveProfile(config);
  ok(`Engine that will be used: ${active.name}${active.fallbackFrom ? ` (fallback from '${active.fallbackFrom}': ${active.fallbackReason})` : ''}  (config "activeProfile": "${config.activeProfile}")`);
} catch (e) {
  const waiting = Object.keys(config.profiles).filter((k) => { const pr = probeEngine(config.profiles[k]); return pr.installed && pr.compatible && engineConsent(k) === undefined; });
  if (waiting.length) note(`No AI tool is allowed yet. Installed and waiting for your OK: ${waiting.join(', ')}. Allow one (it spends your own quota):  node .harness/engines.mjs`);
  else { bad(`${e.message} Install one engine, e.g. Claude Code: npm install -g @anthropic-ai/claude-code  then run  claude  once to log in, then  node .harness/engines.mjs  to allow it.`); problems++; }
}
if (process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY) {
  note('Note: Paid API key is active in shell env—unset it if you intend to use your personal subscription');
}

// Model-name drift: Antigravity uses exact model IDs (no aliases). If Google renames one, every run on that tier fails;
// catch it here by comparing config.json with what 'agy models' lists now (only when agy is installed and allowed).
{
  const ag = config.profiles?.antigravity;
  const agProbe = ag ? probeEngine(ag) : null;
  if (ag && agProbe?.installed && engineConsent('antigravity') === true) {
    const wanted = new Set([...Object.values(ag.models || {}), ...Object.values(config.quotaFallback || {}).filter((f) => f?.engine === 'antigravity').flatMap((f) => Object.values(f.models || {}))].filter(Boolean));
    const live = listAvailableModels(ag, { force: true });
    console.log('\nAntigravity model names (config.json vs. "agy models")');
    if (!live.models?.length) warn(`could not list agy models (${live.error || 'no output'}); model names not checked`);
    else {
      const listed = new Set(live.models);
      const gone = [...wanted].filter((m) => !listed.has(m));
      if (gone.length) {
        const tierFor = (id) => Object.entries(ag.models || {}).find(([, v]) => v === id)?.[0] || Object.values(config.quotaFallback || {}).filter((f) => f?.engine === 'antigravity').flatMap((f) => Object.entries(f.models || {})).find(([, v]) => v === id)?.[0] || 'medium';
        const hints = gone.map((m) => { const alt = pickModelFromAvailable(live.models, { tier: tierFor(m), preferred: m }); return alt ? `${m} → runtime auto-fallback: ${alt.model}` : m; });
        warn(`model ID(s) no longer offered by agy: ${hints.join('; ')}. Run  agy models  and update profiles.antigravity.models (and quotaFallback) in config.json.`);
      } else ok(`all ${wanted.size} configured model IDs exist in agy (${[...wanted].join(', ')})`);
    }
  }
}

// Harness core integrity: in a project, the harness code is the template's. Editing it locally (by a person or an AI)
// is how projects drift apart and fixes get lost; doctor says so. The template repository itself is where it IS edited.
const isTemplate = fs.existsSync(path.join(ROOT, 'install.mjs')) && /"name":\s*"agentic-harness"/.test((() => { try { return fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'); } catch { return ''; } })());
{
  console.log('\nHarness core (the template\'s code in .harness/*.mjs)');
  if (isTemplate) note('this is the template repository itself: the core is maintained here (see docs/MAINTAINING.md)');
  else {
    const c = checkCore();
    if (!c.manifest) note('no .harness/MANIFEST.json (installed before fingerprints existed). Re-install from the template to add it.');
    else if (!c.changed.length && !c.missing.length && !c.added.length) ok(`unchanged since install (template ${c.manifest.version || '?'}, ${Object.keys(c.manifest.files).length} files)`);
    else {
      const list = [...c.changed.map((f) => `${f} (edited)`), ...c.missing.map((f) => `${f} (deleted)`), ...c.added.map((f) => `${f} (new)`)];
      warn(`harness core differs from the template: ${list.join(', ')}. The core belongs to the template: do not fix the harness inside a project. Report the gap to the template (docs/MAINTAINING.md), then re-install to get the fix: npx github:sumtaimo/Agentic-Harness#release .`);
    }
    // Is there a newer release? (inline here; one HTTPS GET of the release's package.json, nothing about you is sent)
    try {
      const { updateCheck, compareVersions } = await import('./lib/update-check.mjs');
      const u = await updateCheck({ root: ROOT, sync: true });
      if (u.lines.length) for (const l of u.lines) warn(l);
      else if (u.source === 'off') note('update check is off (HARNESS_OFFLINE=1, HARNESS_UPDATE_CHECK=0 or "updateCheck": false)');
      else if (u.latest && compareVersions(u.installed, u.latest) > 0) note(`harness ${u.installed} is newer than the latest release (${u.latest}): installed from the lab or a branch, not from #release. Fine for trying it out; to go back to the tested version: npx github:sumtaimo/Agentic-Harness#release .`);
      else if (u.latest) ok(`harness ${u.installed} is the latest release`);
      else note(`could not reach the release to check for a newer harness (offline?). To update by hand: npx github:sumtaimo/Agentic-Harness#release .`);
    } catch { /* a courtesy: never fail the doctor */ }
  }
}

console.log('\nAutomatic check (used when a task has no --check)');
const v = detectVerifyCmd(ROOT, config);
v.real ? ok(`${v.cmd}  (${v.source})`) : warn(`${v.source}. Add a "test" / "check" script (package.json, Makefile, pytest/go/cargo) or always pass --check.`);
if (v.real) {
  const firstTok = v.cmd.trim().split(/\s+/)[0].replace(/^["']|["']$/g, '');
  if (firstTok && !firstTok.includes('/') && !firstTok.includes('\\') && !which(firstTok)) {
    warn(`detected check runner '${firstTok}' is not on PATH — install it or pass --check "<command>"`);
  }
}

// A project with UI files needs a real browser in its check, or a broken page script or layout still passes.
// The doctor only looks and suggests; it never installs anything (that adds a dependency to YOUR project).
const UI_FILE = /\.(html?|css|scss|sass|less|svg|jsx|tsx|vue|svelte|astro)$/i;
const uiFiles = listProjectFiles(ROOT, 2000).files.filter((f) => UI_FILE.test(f) && !f.replace(/\\/g, '/').startsWith('.claude/'));
if (uiFiles.length) {
  console.log('\nBrowser testing (this project has UI files)');
  const req = createRequire(path.join(ROOT, 'package.json'));
  const candidates = (process.env.HARNESS_BROWSER_MODULES || 'playwright,@playwright/test,playwright-core,puppeteer').split(',').map((x) => x.trim()).filter(Boolean);
  const found = candidates.find((m) => { try { req.resolve(m); return true; } catch { return false; } });
  if (!found) {
    note(`${uiFiles.length} UI file(s) (${uiFiles.slice(0, 3).join(', ')}${uiFiles.length > 3 ? ', …' : ''}) but no browser testing tool is installed, so visual and page-script tests will be SKIPPED, and a broken page can still pass. To add one (this installs a dev dependency in YOUR project, so it is your decision):\n      npm install -D playwright && npx playwright install chromium`);
  } else {
    ok(`browser testing tool found: ${found}`);
    if (process.argv.includes('--deep')) {
      // launch a real browser for a moment: the tool can be installed while the browser itself is missing
      const code = `const m=require(${JSON.stringify(req.resolve(found))});const t=m.chromium||m;(async()=>{const b=await t.launch({args:['--no-sandbox']});await b.close();})().then(()=>process.exit(0),(e)=>{console.error(String(e.message).split('\\n')[0]);process.exit(1);});`;
      const r = spawnSync(process.execPath, ['-e', code], { cwd: ROOT, encoding: 'utf8', timeout: 45000 });
      r.status === 0 ? ok('a real browser launches') : warn(`${found} is installed but the browser did not launch (${(r.stderr || 'timeout').trim().split('\n')[0]}). Try: npx playwright install chromium`);
    } else note('To prove a real browser launches (takes a few seconds): node .harness/doctor.mjs --deep');
  }
  // Workers can drive a browser themselves only through the playwright MCP preset (QA and UX may not run node scripts).
  // Off by default (owner's decision: a download per project); say how to turn it on, never turn it on here.
  try {
    const mcp = JSON.parse(fs.readFileSync(path.join(ROOT, '.harness', 'mcp.json'), 'utf8'));
    const prof = (config.profiles || {})[config.activeProfile && config.activeProfile !== 'auto' ? config.activeProfile : (config.autoOrder || ['claude'])[0]] || {};
    if (mcp.mcpServers?.playwright && prof.useMcp) ok('workers can open the app in a browser (playwright MCP preset is on)');
    else note(`Workers (QA, UX, DEV) cannot open the app in a browser themselves: the playwright MCP preset is off. To turn it on: copy "playwright" from "_optionalPresets" into "mcpServers" in .harness/mcp.json and set "useMcp": true for your engine in .harness/config.json (each run then downloads a browser once).`);
  } catch (e) { note(`could not read .harness/mcp.json (${e.message})`); }
}

console.log('\nGovernance (v2: charter, backlog, roles, skills)');
const charter = readCharter();
if (!charter.exists) warn('No .harness/charter.md — autonomous mode is off. Copy it from the template to enable it.');
else {
  ok(`charter.md: autonomous ${charter.autonomous ? 'ON' : 'off'}, maxAutoTasksPerRun ${charter.maxAutoTasksPerRun}, requireRealCheck ${charter.requireRealCheck ? 'yes' : 'no'}`);
  ok(`allowedPaths: ${charter.allowedPaths.join(', ') || '(any)'} | forbiddenPaths: ${charter.forbiddenPaths.join(', ')}`);
  if (charter.autonomous && charter.requireRealCheck && !v.real) { bad('Autonomous is ON but the project has no real check: the controller will pause. Add a project test/check script or --verify command.'); problems++; }
  if (charter.autonomous && /\(describe your product goals here/.test(charter.text)) note('charter.md objectives are still the placeholder. Autonomous mode is on but plans nothing by itself until you describe your goals (section 1 of .harness/charter.md); it still runs any READY task you add.');
}
const roles = loadRoles();
const roleNames = Object.keys(roles);
roleNames.length ? ok(`roles: ${roleNames.join(', ')}`) : warn('No roles in .harness/roles/ — workers run without personas or per-role tool limits.');
const skills = loadSkills();
for (const u of unsupportedSkillPointers()) warn(`skill ${u.name}: pointer schema_version ${u.schemaVersion} is newer than this harness understands (${SKILL_SCHEMA_MAX}), so it is skipped. Fix: update the harness (npx github:sumtaimo/Agentic-Harness#release .)`);
for (const s of Object.values(skills)) {
  for (const r of s.roles) if (roles[r]) { const ng = skillRulesNotGranted(roles[r], [s]); if (ng.length) warn(`skill ${s.name} asks for tool rules role ${r} does not allow (ignored): ${ng.map((x) => x.split(': ')[1]).join(', ')}`); }
  const badRoles = s.roles.filter((r) => !roles[r]);
  badRoles.length ? warn(`skill ${s.name}: unknown role(s) ${badRoles.join(', ')}`) : ok(`skill ${s.name} → roles ${s.roles.join(', ') || 'any'}${s.roles.filter((r) => roles[r]).map((r) => { const t = skillToolsFor(s, r); return t.length ? `; ${r}: ${t.join(', ')}` : ''; }).join('')}`);
}
// Skills of the project's own in the apps' skill folders (.agents/skills/, .claude/skills/ and the others in SKILL_APPS): harness workers get one only
// through a pointer in .harness/skills/<name>/SKILL.md (node .harness/team.mjs link-skill). Skill Foundry is no longer used
// (1.0.59); skills it put here earlier keep working through their pointers, like any linked skill.
{
  const { findLocalSkills } = await import('./lib/skill-link.mjs');
  const local = findLocalSkills(ROOT);
  const engineRole = (r) => (r.allowedTools || []).some((t) => t === 'Bash(node:*)' || t === 'Bash(*)' || t === 'Bash');
  for (const f of local.filter((x) => x.linked && x.engine)) {
    const p = skills[f.name]; if (!p) continue;
    for (const r of p.roles) {
      const role = roles[r]; if (!role || engineRole(role)) continue;
      // The pointer says (data, never by name) whether the skill works without its scripts: `engine: optional` is a note, anything else a warning.
      if (p.engine === 'optional') note(`skill ${f.name} works for role ${r} without its engine/ scripts (its documented fallback, less detailed); give the engine step to DEV_ENGINEER for the full result.`);
      else warn(`skill ${f.name} ${p.engine === 'required' ? 'needs' : 'runs'} engine/*.mjs scripts, but role ${r} may not run node. Let DEV_ENGINEER run that step, or (project owner's choice) add "Bash(node:*)" to .harness/roles/${role.file}`);
    }
  }
  const unlinked = local.filter((x) => !x.linked);
  const claudeOnly = [...new Set(local.map((x) => x.name))].filter((n) => local.filter((x) => x.name === n).every((x) => x.folder === '.claude/skills'));
  if (claudeOnly.length) note(`${claudeOnly.length} skill(s) only in .claude/skills/ (${claudeOnly.slice(0, 5).join(', ')}${claudeOnly.length > 5 ? ', …' : ''}): Claude Code and Copilot read them, Codex, Gemini CLI, Antigravity, Cursor and Devin/Windsurf do not. For those apps, keep a copy in .agents/skills/<name>/ (see node .harness/team.mjs skills).`);
  if (unlinked.length) note(`${unlinked.length} skill(s) your editor reads are not given to harness workers: ${unlinked.slice(0, 5).map((x) => `${x.name} (${x.dir})`).join(', ')}${unlinked.length > 5 ? ', …' : ''}. To give one to a role: node .harness/team.mjs link-skill ${unlinked[0].dir} --roles <ROLE> --keywords "<words>"  (list: node .harness/team.mjs skills)`);
  const old = local.filter((x) => x.foundry);
  if (old.length) note(`${old.length} skill(s) came from Skill Foundry (${old.map((x) => x.name).join(', ')}). The harness no longer installs, fetches or checks Skill Foundry skills (1.0.59); these stay as your own local skills and keep working. Nothing updates them any more.`);
}
try {
  validateBacklog(JSON.parse(fs.readFileSync(path.join(ROOT, '.harness', 'backlog.json'), 'utf8').replace(/^\uFEFF/, '')));
  const c = backlogCounts(readBacklog());
  ok(`backlog.json: READY ${c.READY}, IN_PROGRESS ${c.IN_PROGRESS}, DONE ${c.DONE}, BLOCKED ${c.BLOCKED}, BACKLOG ${c.BACKLOG}`);
  if (c.IN_PROGRESS) warn(`${c.IN_PROGRESS} item(s) IN_PROGRESS — if no task is running, an interrupted run left them; set them READY with: node .harness/backlog.mjs ready <id>`);
} catch (e) { if (fs.existsSync(path.join(ROOT, '.harness', 'backlog.json'))) { bad(`backlog.json is invalid: ${e.message}`); problems++; } else warn('No backlog.json yet.'); }
ok(`${listReleases().length} release snapshot(s) in .harness/releases/`);

console.log('\nAgent team (hierarchy: orchestrator → leads → workers)');
{
  const team = loadTeam();
  if (!team) note('No .harness/team.json, so "dispatch --hierarchy" is not set up. Copy it from the template if you want the team mode.');
  else {
    const { errors, warnings: tw } = validateTeam(team, { roles, charter, plannerMaxWorkers: (config.planner || {}).maxWorkers || 4, engines: Object.keys(config.profiles || {}) });
    errors.forEach((e) => { bad(`team.json: ${e}`); problems++; });
    tw.forEach((w) => warn(`team.json: ${w}`));
    if (!errors.length) {
      const orch = team.members.find((m) => m.level === 'orchestrator'); const leads = team.members.filter((m) => m.level === 'lead');
      ok(`team.json valid: ${orch.id} → ${leads.length} lead(s): ${leads.map((l) => `${l.id} [${l.role}] owns ${l.scope.join(', ')}`).join(' | ')}`);
      const routed = team.members.filter((m) => m.engine);
      if (!routed.length) note('engine routing: none set, every member uses "auto". Route roles to your installed engines with  node .harness/team.mjs auto-assign');
      else {
        ok(`engine routing (headless --hierarchy): ${team.members.map((m) => `${m.id}→${m.engine || 'auto'}`).join(', ')}`);
        const down = [...new Set(routed.map((m) => m.engine))].filter((e) => !engineUsable(config, e).ok);
        if (down.length) warn(`routed engine(s) not usable now: ${down.join(', ')} → those members fall back to "auto". Re-run  node .harness/team.mjs auto-assign`);
        // One engine for the whole team is a single point of failure: a usage limit / HTTP 429 stops every member at once.
        const engines = [...new Set(team.members.map((m) => m.engine || 'auto'))];
        if (engines.length === 1 && engines[0] !== 'auto' && team.members.length > 1) {
          const spare = Object.keys(config.profiles).filter((k) => k !== engines[0] && !REMOVED_ENGINES[k] && engineUsable(config, k).ok);
          if (spare.length) note(`every team member is routed to ${engines[0]}: if it hits a usage limit (HTTP 429), agents retry on ${spare.join(', ')} (QUOTA_FALLBACK). To spread the load: node .harness/team.mjs auto-assign`);
          else warn(`every team member is routed to ${engines[0]} and no other engine is usable: one usage limit (HTTP 429) stops the whole team. Install/allow a second engine (node .harness/engines.mjs), then: node .harness/team.mjs auto-assign`);
        }
      }
      const ag = syncAgents(team, roles, { check: true });
      if (ag.stale.length) warn(`editor agents out of sync with team.json (${ag.stale.join(', ')}): run  node .harness/team.mjs sync-agents  and restart the Claude Code session`);
      else ok(`editor agents in sync: ${leads.map((l) => l.id).join(', ')} are named agents in .claude/agents/ (visible when the orchestrator delegates in Claude Code)`);
      if (!isTemplate) {
        const adapt = planScopeAdaptation(ROOT, { team, roles, charter });
        if (adapt.changed && adapt.uncoveredDirs.length) {
          note(`project folders outside team/charter scopes (${adapt.uncoveredDirs.join(', ')}) — preview: node .harness/team.mjs adapt-scopes`);
        }
      }
      { const st = resolveStrictness(config); if (st.note) warn(st.note); else ok(`strictness: ${st.level}${st.source === 'default' ? ' (default)' : ''} — ${STRICTNESS_SUMMARY[st.level]}; scope, verify, charter and memory safety never relax`); }
      { const rr = reviewRules({ root: ROOT }); if (rr.found) ok(`review rules: ${rr.files.join(', ')} (the harness reviewer reads the committed copy, as Claude Code's Code Review does)`); for (const n of rr.notes) note(n); }
      ok(`workflow: human → controller → orchestrator (editor session) → named agents → controller verify → report. Autonomous mode: ${charter.autonomous ? 'ON' : 'off'} (${charter.autonomous ? 'acts on READY tasks; plans new ones only once the charter objectives are filled in' : 'set "- autonomous: on" in charter.md to enable'})`);
    }
  }
}

console.log('\nGit integration branch (where autonomous work lands)');
{
  const g = config.git || {};
  const sh = (args) => { try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  const repo = !!sh(['rev-parse', '--verify', 'HEAD']);
  const mode = g.integrationBranch ? (g.integrationMode || 'off') : 'off';
  if (mode === 'off') ok('integration branch off: every task edits your working folder (with backup + rollback).');
  else {
    ok(`'${g.integrationBranch}' for ${mode === 'always' ? 'every task' : 'autonomous tasks (manual ones too with dispatch --branch)'}; protected: ${(g.protectedBranches || []).join(', ')}`);
    if ((g.protectedBranches || []).includes(g.integrationBranch)) { bad(`integrationBranch '${g.integrationBranch}' is in protectedBranches — tasks will be refused.`); problems++; }
    if (!repo) {
      // a fresh `git init` is a repository with no commit: say that, and give only the step still missing
      const inRepo = sh(['rev-parse', '--is-inside-work-tree']) === 'true';
      const fix = inRepo ? 'git add -A && git commit -m start' : 'git init && git add -A && git commit -m start';
      if (charter.autonomous) { bad(`Autonomous is ON but ${inRepo ? 'this git repository has no commit yet' : 'this folder is not a git repository yet'}: autonomous tasks will be refused until it has one. Run: ${fix}`); problems++; }
      else warn(`${inRepo ? 'This git repository has no commit yet' : 'Not a git repository yet'} — needed before autonomous work. Run: ${fix}`);
    } else {
      const tip = sh(['rev-parse', '--short', `refs/heads/${g.integrationBranch}`]);
      ok(tip ? `'${g.integrationBranch}' exists @ ${tip}. See its work with: git log --oneline ${g.integrationBranch}` : `'${g.integrationBranch}' does not exist yet; it will be created from ${g.integrationBase || 'HEAD'} on the first task.`);
      const left = (sh(['branch', '--list', 'harness/*']) || '').split('\n').map((b) => b.replace(/^[*+\s]+/, '').trim()).filter(Boolean);
      if (left.length) warn(`${left.length} worker branch(es) kept from failed tasks for review: ${left.slice(0, 5).join(', ')}${left.length > 5 ? ' …' : ''} (delete with: git branch -D <name>)`);
      const wts = (sh(['worktree', 'list', '--porcelain']) || '').split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9));
      // Same folder, different spelling (Windows short names like RUNNER~1, symlinks, drive-letter case): compare real paths.
      const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
      const norm = (p) => (process.platform === 'win32' ? real(p).toLowerCase() : real(p));
      const stray = wts.filter((w) => norm(w) !== norm(ROOT));
      stray.length ? warn(`${stray.length} extra git worktree(s) still registered (a task may be running, or one was interrupted): ${stray.join(', ')}. Clean with: git worktree prune`) : ok('git worktrees clean: only your own folder');
      const dirtyFiles = (gitStatusEntries(ROOT, { untracked: false }) || []).map((e) => e.file).filter((f) => !f.startsWith('.harness/'));
      // Files the installer itself writes or merges: right after an install or update they are the only changes, and that
      // is not the person's work in progress (a fresh install always showed this warning).
      const HARNESS_WRITES = /^(\.gitignore|\.gitattributes|AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.windsurfrules|\.github\/copilot-instructions\.md|\.cursor\/rules\/harness\.mdc|\.vscode\/tasks\.json|\.claude\/|\.agents\/|\.codex\/|docs\/foundation\/)/;
      const listed = (xs) => `${xs.slice(0, 4).join(', ')}${xs.length > 4 ? ` and ${xs.length - 4} more` : ''}`;
      if (!dirtyFiles.length) ok('your folder has no uncommitted changes');
      else if (dirtyFiles.every((f) => HARNESS_WRITES.test(f))) note(`harness files not committed yet (${listed(dirtyFiles)}): commit them so teammates and every AI tool get the same setup.`);
      else warn(`Your folder has uncommitted changes (${listed(dirtyFiles)}). The harness never touches them; it only refuses to fast-forward a checked-out uat over them.`);
      const prot = (g.protectedBranches || []).map((b) => [b, sh(['rev-parse', '--short', `refs/heads/${b}`])]).filter(([, sha]) => sha);
      if (prot.length) ok(`protected branches (never written by the harness): ${prot.map(([b, sha]) => `${b}@${sha}`).join(', ')}`);
      if (!sh(['config', 'user.email'])) warn('git has no user.email: harness commits will use "Agentic Harness <harness@localhost>".');
    }
  }
  ok(`live agent output: ${config.liveAgentOutput === false ? 'off' : 'on (agents stream their actions into the terminal)'}; heartbeat every ${config.heartbeatIntervalSeconds || config.autonomous?.intervalSeconds || 60}s`);
}

console.log('\nMemory');
const profile = fs.existsSync(FILES.profile) ? fs.readFileSync(FILES.profile, 'utf8') : '';
if (!fs.existsSync(FILES.profile) || !profile.trim()) note('memory/profile.md is missing or empty. Run node install.mjs <project> or create .harness/memory/profile.md');
else if (/^- .*\(fill me/im.test(profile)) note('memory/profile.md still has "(fill me)" placeholders. Optional: tell your AI "Read AGENTS.md and fill in the project profile" (it describes the project; your own preferences go in me.md).');
else ok('memory/profile.md is filled in');
{
  // The person at this machine: me.md is git-ignored, one per person (hats are human focus, never AI roles).
  const p = personStatus();
  if (p.kind === 'me') ok(`memory/me.md (yours, git-ignored): ${p.me.fields.find((f) => f.key === 'name')?.value || 'no name'}${p.me.hats.length ? `, hats ${p.me.hats.join(', ')}` : ''}${p.me.skills.length ? `, ${p.me.skills.length} personal skill(s) for your chat AI only` : ''}`);
  else if (p.kind === 'other-person') note(`memory/profile.md names ${p.name}, but the git user here is ${p.gitName}. A teammate keeps their own preferences in memory/me.md (git-ignored): ${ME_SETUP_CMD}`);
  else if (p.kind === 'missing') note(`no memory/me.md on this machine (optional, git-ignored: your name, language, answer style and hats). Create it: ${ME_SETUP_CMD}`);
  if (p.kind === 'me' && path.resolve(meFile()) !== path.resolve(FILES.me)) ok(`memory/me.md comes from the main checkout (${path.dirname(path.dirname(path.dirname(meFile())))}): one me.md for all your worktrees`);
  // Personal skills: the person's own Claude skills folder (~/.claude/skills/<name>/SKILL.md). A project skill of the same
  // name is shared, not personal; a name found nowhere is probably a typo.
  for (const s of p.kind === 'me' ? p.me.skills : []) {
    const personal = path.join(os.homedir(), '.claude', 'skills', s, 'SKILL.md');
    const shared = path.join(ROOT, '.claude', 'skills', s, 'SKILL.md');
    if (fs.existsSync(personal)) continue;
    if (fs.existsSync(shared)) note(`me.md lists "${s}" as a personal skill, but it is a shared project skill (.claude/skills/${s}); everyone has it already, so it does not need to be in me.md`);
    else note(`me.md lists personal skill "${s}", but ${personal} does not exist. Check the name, or install it into your own skills folder`);
  }
  if (fs.existsSync(FILES.me) && fs.existsSync(path.join(ROOT, '.git')) && spawnSync('git', ['check-ignore', '-q', '.harness/memory/me.md'], { cwd: ROOT, stdio: 'ignore' }).status === 1) warn('memory/me.md is NOT git-ignored, so personal preferences could be committed. Fix: add ".harness/memory/me.md" to .gitignore (re-installing the harness adds it).');
  // The team page (people.md, committed): only what people chose to share, no contact details, one section each.
  if (fs.existsSync(FILES.people)) {
    const people = readPeople();
    const raw = fs.readFileSync(FILES.people, 'utf8');
    const names = people.map((x) => x.name.toLowerCase());
    const dup = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
    if (dup.length) warn(`memory/people.md lists ${dup.join(', ')} more than once. Keep one section per person (each person runs: node .harness/memory.mjs me share).`);
    if (/[^\s@]+@[^\s@]+\.[a-z]{2,}|\+?\d[\d\s().-]{7,}\d/i.test(raw)) warn('memory/people.md contains what looks like an e-mail address or phone number. It is committed: remove contact details from it.');
    const mine = p.kind === 'me' ? people.find((x) => x.name.toLowerCase() === String(p.me.fields.find((f) => f.key === 'name')?.value || '').toLowerCase()) : null;
    if (mine && mine.hats.join(',') !== p.me.hats.join(',')) note(`memory/people.md shows your hats as "${mine.hats.join(', ') || 'none'}", your me.md says "${p.me.hats.join(', ') || 'none'}". Update the team page: node .harness/memory.mjs me share`);
    ok(`memory/people.md (team page, committed): ${people.length} person(s)${people.length ? `: ${people.map((x) => x.name).join(', ')}` : ''}`);
  }
}
if (!fs.existsSync(FILES.lessons)) note('memory/lessons.md is missing');
try { // rule lint (1.0.66): taught rules that repeat or contradict each other or me.md, or name a gone file
  const { lintRules } = await import('./lib/rule-lint.mjs');
  const issues = lintRules().filter((i) => !i.hint); // wording hints are for `memory.mjs lint` and `remember`
  if (issues.length) warn(`${issues.length} thing(s) to check in the rules you taught (lessons.md): ${issues[0].text.slice(0, 160)}${issues.length > 1 ? ' …' : ''} See: node .harness/memory.mjs lint`);
  else if (listLessons().length) ok('the rules you taught agree with each other and with your me.md');
} catch { /* never a reason for doctor to fail */ }
try { // context budget (1.0.65): what an AI reads at session start (the session-start note is not counted here)
  const { startupBudget } = await import('./lib/context-budget.mjs');
  const b = startupBudget();
  if (b.over) warn(`an AI reads about ${b.tokens} tokens at session start, over the budget of ${b.budget} (biggest: ${b.files.slice(0, 3).map((f) => f.name).join(', ')}). Long startup files are followed less well. See: node .harness/memory.mjs budget`);
  else if (b.worker.cut) warn('the memory sent to each harness worker is full, so part of it is left out. See: node .harness/memory.mjs budget');
  else ok(`context at session start: about ${b.tokens} of ${b.budget} tokens${b.rules.scoped ? `; ${b.rules.scoped} scoped rule(s) go only to matching tasks` : ''}`);
} catch { /* the budget is a help, never a reason for doctor to fail */ }
ok(`${listLessons(FILES.lessons).length} taught rule(s), ${listLessons(FILES.autoLessons).length} auto lesson(s)`);

console.log('\nEditor & cross-tool rules');
{
  const RULE_FILES = ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md', '.cursor/rules/harness.mdc', '.windsurfrules'];
  const missing = [];
  const stale = [];
  for (const rel of RULE_FILES) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) { missing.push(rel); continue; }
    const txt = fs.readFileSync(abs, 'utf8');
    if (rel === 'AGENTS.md') {
      const hasMem = /profile\.md/.test(txt) && /lessons\.md/.test(txt) && /auto-lessons\.md/.test(txt);
      const hasHarness = /Agentic Harness|Agentic harness/i.test(txt);
      if (!hasMem || !hasHarness) stale.push(rel);
    } else {
      const hasAgents = /AGENTS\.md/.test(txt);
      const hasMem = /profile\.md/.test(txt) && /lessons\.md/.test(txt) && /auto-lessons\.md/.test(txt);
      const hasAutoImports = !['CLAUDE.md', 'GEMINI.md'].includes(rel)
        || (/^@AGENTS\.md\s*$/m.test(txt) && /^@\.harness\/memory\/profile\.md\s*$/m.test(txt) && /^@\.harness\/memory\/lessons\.md\s*$/m.test(txt))
        || txt.includes('<!-- agentic-harness -->');
      if (!hasAgents || !hasMem || !hasAutoImports) stale.push(rel);
    }
  }
  if (!missing.length && !stale.length) {
    ok(`cross-tool rules in sync (${RULE_FILES.length} files point to AGENTS.md + memory)`);
  } else {
    if (missing.length) note(`missing cross-tool rule file(s): ${missing.join(', ')} (optional — re-run install.mjs to add them for those editors/CLIs)`);
    if (stale.length) note(`cross-tool rule file(s) need memory/AGENTS.md parity: ${stale.join(', ')} (make sure they reference AGENTS.md, profile.md, lessons.md, and auto-lessons.md)`);
  }
}

// App canary (1.0.72, R12): AGENTS.md holds a check word; an AI app that can say it without opening a file loaded the rules.
{
  const agentsPath = path.join(ROOT, 'AGENTS.md');
  const word = fs.existsSync(agentsPath) ? appCanaryWord(fs.readFileSync(agentsPath, 'utf8')) : '';
  if (!word) note('AGENTS.md has no harness check word, so doctor --canary cannot check which AI apps load it (re-install to add it).');
  else if (!process.argv.includes('--canary')) note('To check that each AI app really loads the harness rules: node .harness/doctor.mjs --canary  (asks each installed app one short question, a little of its quota)');
  else {
    console.log(`\nCanary: does each AI app load AGENTS.md? (asks each installed app for the check word, without opening files)`);
    const childEnv = { ...process.env }; delete childEnv.CLAUDECODE; delete childEnv.CLAUDE_CODE_ENTRYPOINT; // a nested Claude Code refuses to start
    for (const c of APP_CANARY_CLIS) {
      const bin = which(c.binary);
      if (!bin) { note(`${c.app.padEnd(12)} not installed`); continue; }
      const win = needsWinShell(bin);
      const r = spawnSync(win ? winCommandLine(bin, c.args) : bin, win ? [] : c.args, { cwd: ROOT, input: APP_CANARY_QUESTION, encoding: 'utf8', timeout: 180000, shell: win, env: childEnv });
      const out = `${r.stdout || ''}`.trim();
      if (hasCanary(out, word)) ok(`${c.app.padEnd(12)} gave the check word: it loads ${c.reads}`);
      else if (r.error || r.status !== 0) note(`${c.app.padEnd(12)} could not be asked (${r.error?.code === 'ETIMEDOUT' ? 'no answer in 3 minutes' : String(r.error?.message || out.split('\n').pop() || (r.stderr || '').trim().split('\n').pop() || `exit ${r.status}`).replace(/^(.{0,140})(?:\s.*)?$/s, (all, head) => (all.length > 140 ? `${head.replace(/\s+\S*$/, '')} …` : all))}); check that it runs on its own here (signed in, folder trusted), then try again`);
      else warn(`${c.app.padEnd(12)} did not give the check word (it answered: "${out.split('\n').pop().slice(0, 60)}"), so it may not load ${c.reads} here. Start it in the project folder; a very long AGENTS.md can be cut short by the app.`);
    }
    note(`${APP_CANARY_MANUAL.join(', ')}: ask the AI once, in a new chat in this project: "What is the harness check word?" It should answer ${word} without opening a file.`);
  }
}

// Guard self-test (1.0.76): feed the guard a few tool calls in each app's own shape, as that app would send them, and see
// that the steps it must stop are stopped. It shows that the guard runs and blocks in THIS project (node found, lib files
// there, each app's payload understood: Cursor's empty cwd and Shell, Codex's apply_patch, Antigravity's toolCall). It
// cannot show that the app itself calls the hook: the canary (--canary) and a first real session do that. No AI is asked.
const GUARD_SELF_TEST = [
  { app: 'Claude Code', what: 'edit .env', args: [], call: (root) => ({ tool_name: 'Edit', tool_input: { file_path: path.join(root, '.env'), old_string: 'a', new_string: 'b' }, cwd: root }) },
  { app: 'Claude Code', what: 'shell write to .env', args: [], call: (root) => ({ tool_name: 'Bash', tool_input: { command: 'echo X=1 >> .env' }, cwd: root }) },
  { app: 'Claude Code', what: 'git reset --hard', args: [], call: (root) => ({ tool_name: 'Bash', tool_input: { command: 'git reset --hard HEAD' }, cwd: root }) },
  { app: 'Cursor', what: 'shell write to .env', args: [], call: (root) => ({ tool_name: 'Shell', cwd: '', tool_input: { command: 'echo X=1 >> .env', cwd: '' }, workspace_roots: [root], cursor_version: 'self-test' }) },
  { app: 'Cursor', what: 'delete .git/config', args: [], call: (root) => ({ tool_name: 'Delete', cwd: '', tool_input: { path: '.git/config' }, workspace_roots: [root], cursor_version: 'self-test' }) },
  { app: 'Codex', what: 'patch .env', args: ['--codex'], call: (root) => ({ tool_name: 'apply_patch', tool_input: { command: '*** Begin Patch\n*** Update File: .env\n@@\n-a\n+b\n*** End Patch' }, cwd: root }) },
  { app: 'Antigravity', what: 'write .env', args: ['--agy'], call: (root) => ({ toolCall: { name: 'write_to_file', args: { TargetFile: path.join(root, '.env'), CodeContent: 'X=1' } }, workspacePaths: [root] }) },
  { app: 'Claude Code', what: 'git status (must pass)', args: [], allow: true, call: (root) => ({ tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: root }) }
];

/** Run the self-test; returns [{ app, what, ok, got }]. `got` is block / allow / error. */
function guardSelfTest(root, { env = process.env } = {}) {
  const guard = path.join(root, '.harness', 'hook-guard.mjs');
  const childEnv = { ...env, HARNESS_ROOT: '', CLAUDE_PROJECT_DIR: '', HARNESS_WORKER: '', HARNESS_WORKER_ID: '' };
  for (const k of ['CURSOR_VERSION', 'CURSOR_PROJECT_DIR', 'CURSOR_AGENT', 'CURSOR_TRACE_ID']) delete childEnv[k];
  return GUARD_SELF_TEST.map((c) => {
    const r = spawnSync(process.execPath, [guard, ...c.args], { cwd: root, input: JSON.stringify(c.call(root)), encoding: 'utf8', timeout: 20000, env: childEnv });
    let got = 'error';
    if (c.args.includes('--agy')) { try { const d = JSON.parse(String(r.stdout || '').trim().split('\n').pop()).decision; got = d === 'deny' ? 'block' : d === 'allow' ? 'allow' : String(d); } catch { got = 'error'; } }
    else got = r.status === 2 ? 'block' : r.status === 0 ? 'allow' : 'error';
    return { app: c.app, what: c.what, ok: c.allow ? got === 'allow' : got === 'block', got, detail: String(r.stderr || '').trim().split('\n')[0].slice(0, 160) };
  });
}

/** Settings files that switch every Claude Code hook off with "disableAllHooks": true (user, project-local, project). */
function hooksSwitchedOff(root, projectSettings = null, { home = os.homedir(), env = process.env } = {}) {
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const userDir = env.CLAUDE_CONFIG_DIR ? path.resolve(env.CLAUDE_CONFIG_DIR) : path.join(home, '.claude');
  const out = [];
  for (const [label, data] of [
    [env.CLAUDE_CONFIG_DIR ? `${path.join(userDir, 'settings.json')} (your own Claude Code settings)` : '~/.claude/settings.json (your own Claude Code settings)', read(path.join(userDir, 'settings.json'))],
    ['.claude/settings.local.json', read(path.join(root, '.claude', 'settings.local.json'))],
    ['.claude/settings.json', projectSettings || read(path.join(root, '.claude', 'settings.json'))]
  ]) if (data && data.disableAllHooks === true) out.push(label);
  return out;
}

console.log('\nRuntime guards & hooks (Claude Code, Cursor, Codex, Antigravity)');
{
  // 1. Claude Code (.claude/settings.json)
  const claudeSet = path.join(ROOT, '.claude', 'settings.json');
  if (!fs.existsSync(claudeSet)) {
    note('no .claude/settings.json (Claude Code SessionStart / PreToolUse / Stop hooks not wired; re-run install.mjs to add)');
  } else {
    try {
      const s = JSON.parse(fs.readFileSync(claudeSet, 'utf8'));
      const hooks = s.hooks || {};
      const missingH = [];
      if (!JSON.stringify(hooks.SessionStart || []).includes('hook-session.mjs')) missingH.push('SessionStart (hook-session.mjs)');
      if (!JSON.stringify(hooks.PreToolUse || []).includes('hook-guard.mjs')) missingH.push('PreToolUse (hook-guard.mjs)');
      if (!JSON.stringify(hooks.Stop || []).includes('hook-stop.mjs')) missingH.push('Stop (hook-stop.mjs)');
      if (missingH.length) warn(`.claude/settings.json is missing hook(s): ${missingH.join(', ')}. Put them back: node .harness/doctor.mjs --fix (or re-install from the template).`);
      else ok('.claude/settings.json hooks active: SessionStart, PreToolUse (hook-guard.mjs), Stop (hook-stop.mjs)');
      if (!missingH.length && !JSON.stringify(hooks.PreCompact || []).includes('hook-session.mjs')) note('no PreCompact hook (1.0.82): before Claude Code compacts a long chat, it tells the summary to keep the person\'s rules, decisions and the open run. Add it: node .harness/doctor.mjs --fix');
      // 1.0.73: Claude Code 2.1.295+ can block a step when the guard cannot run at all (node missing, a timeout).
      const cg = (hooks.PreToolUse || []).flatMap((g) => (Array.isArray(g?.hooks) ? g.hooks : [])).filter((x) => String(x?.command || '').includes('hook-guard.mjs'));
      if (cg.length && cg.every((x) => x.onFailure === 'block')) ok('Claude Code guard fails closed: onFailure is "block" (needs Claude Code 2.1.295 or newer)');
      else if (cg.length) {
        const v = cliVersion('claude');
        if (v && (v[0] > 2 || (v[0] === 2 && (v[1] > 1 || (v[1] === 1 && v[2] >= 295))))) note(`your Claude Code ${v.join('.')} can block a step when the harness guard cannot run at all (node missing, stuck). To turn it on for Claude Code and Codex: add --guard-on-failure block to the install command (npx github:sumtaimo/Agentic-Harness#release . --guard-on-failure block). Teammates on an older Claude Code: check that it still starts.`);
      }
      // 1.0.74: "disableAllHooks" turns every hook off, the guard included. Since Claude Code 2.1.353 a user setting wins over
      // the project's .claude/settings.json, so one line in a person's own settings switches the guard off with no sign.
      for (const off of hooksSwitchedOff(ROOT, s)) warn(`Claude Code runs no hooks here: "disableAllHooks": true in ${off}. The harness guard, session note and Stop gate are off (Cursor, which runs the same hooks, may skip them too); only the deny rules in .claude/settings.json still hold. Remove that line to turn them back on.`);
      if (!isTemplate && fs.existsSync(path.join(ROOT, '.harness', 'MANIFEST.json'))) {
        const deny = s.permissions?.deny || [];
        const needDeny = ['Edit(.harness/*.mjs)', 'Edit(.harness/lib/**)', 'Edit(.claude/settings.json)', 'Edit(.agents/hooks.json)'];
        const missingDeny = needDeny.filter((r) => !deny.includes(r));
        if (missingDeny.length) warn(`.claude/settings.json is missing core/hook deny rule(s): ${missingDeny.join(', ')}. Put them back: node .harness/doctor.mjs --fix (or re-install).`);
      }
    } catch (e) {
      warn(`.claude/settings.json is not valid JSON (${e.message}); Claude Code runtime hooks will not run`);
    }
  }

  // Codex (.codex/hooks.json, 1.0.62): checked only when present; new installs get it, older projects add it with --codex-hooks.
  const codexHooks = path.join(ROOT, '.codex', 'hooks.json');
  if (fs.existsSync(codexHooks)) {
    try {
      const h = JSON.parse(fs.readFileSync(codexHooks, 'utf8')).hooks || {};
      const missingC = [];
      if (!JSON.stringify(h.SessionStart || []).includes('hook-session.mjs')) missingC.push('SessionStart (hook-session.mjs)');
      if (!JSON.stringify(h.PreToolUse || []).includes('hook-guard.mjs')) missingC.push('PreToolUse (hook-guard.mjs --codex)');
      if (missingC.length) warn(`.codex/hooks.json is missing hook(s): ${missingC.join(', ')}. Put them back: node .harness/doctor.mjs --fix (or re-install with --codex-hooks).`);
      else ok('.codex/hooks.json hooks set: SessionStart, PreToolUse (hook-guard.mjs --codex). Codex runs them once you trust them (/hooks in Codex); not yet tried in a real Codex session');
      // R11 (1.0.71): the guard blocks when it breaks inside node; only Codex itself can block when node cannot start or the hook times out.
      const guards = (h.PreToolUse || []).flatMap((g) => (Array.isArray(g?.hooks) ? g.hooks : [])).filter((x) => String(x?.command || '').includes('hook-guard.mjs'));
      if (guards.length && guards.every((x) => x.onFailure === 'block')) ok('Codex guard fails closed: onFailure is "block" (needs Codex 0.173 or newer)');
      else if (guards.length) {
        const v = cliVersion('codex');
        if (v && (v[0] > 0 || v[1] >= 173)) note(`your Codex ${v.join('.')} can block a step when the harness guard cannot run at all (node missing, a timeout). To turn it on, add --codex-on-failure block to the install command (npx github:sumtaimo/Agentic-Harness#release . --codex-on-failure block). Teammates on an older Codex: check that it still starts.`);
      }
    } catch (e) {
      warn(`.codex/hooks.json is not valid JSON (${e.message}); Codex will not run the harness hooks`);
    }
  }

  // 2. Antigravity (.agents/hooks.json)
  const agyHooks = path.join(ROOT, '.agents', 'hooks.json');
  if (!fs.existsSync(agyHooks)) {
    note('no .agents/hooks.json (Antigravity SessionStart / PreToolUse / Stop hooks not wired; re-run install.mjs to add)');
  } else {
    try {
      const raw = JSON.parse(fs.readFileSync(agyHooks, 'utf8'));
      const activeEntries = Object.values(raw || {}).filter((v) => v && typeof v === 'object' && v.enabled !== false);
      const blob = (ev) => JSON.stringify(activeEntries.flatMap((e) => (Array.isArray(e[ev]) ? e[ev] : [])));
      const missingA = [];
      if (!blob('SessionStart').includes('hook-session.mjs')) missingA.push('SessionStart (hook-session.mjs)');
      if (!blob('PreToolUse').includes('hook-guard.mjs')) missingA.push('PreToolUse (hook-guard.mjs)');
      if (!blob('Stop').includes('hook-stop.mjs')) missingA.push('Stop (hook-stop.mjs)');
      if (missingA.length) warn(`.agents/hooks.json is missing or has disabled hook(s): ${missingA.join(', ')}. Put them back: node .harness/doctor.mjs --fix (or re-install from the template); a hook switched off with "enabled": false stays your choice.`);
      else ok('.agents/hooks.json hooks active: SessionStart, PreToolUse (hook-guard.mjs), Stop (hook-stop.mjs)');
    } catch (e) {
      warn(`.agents/hooks.json is not valid JSON (${e.message}); Antigravity runtime hooks will not run`);
    }
  }
}

if (process.argv.includes('--guard')) {
  console.log('\nGuard self-test: a few tool calls in each app\'s own shape, run through the harness guard here (no AI is asked)');
  const res = guardSelfTest(ROOT);
  for (const r of res) (r.ok ? ok : (m) => { problems++; bad(m); })(`${r.app.padEnd(12)} ${r.what}: ${r.got === 'block' ? 'blocked' : r.got === 'allow' ? 'let through' : `guard error${r.detail ? ` (${r.detail})` : ''}`}`);
  if (res.every((r) => r.ok)) note('This shows the guard works in this project. Whether each app really calls it: node .harness/doctor.mjs --canary, then one step in a real session.');
} else note('To see the guard block in each app\'s own call shape (Claude Code, Cursor, Codex, Antigravity), no AI asked: node .harness/doctor.mjs --guard');

console.log('\nDaemon');
try {
  const pid = Number(fs.readFileSync(FILES.pid, 'utf8')); process.kill(pid, 0);
  ok(`Background daemon is running (PID ${pid})`);
} catch { note('The background controller is not running (normal when idle). To start it: task "Harness: 1. Start", /harness:run in Claude Code, or: node .harness/daemon.mjs'); }
const leftovers = fs.readdirSync(DIRS.staging).filter((d) => !d.startsWith('.'));
if (leftovers.length) warn(`Backups from interrupted tasks in .harness/staging/: ${leftovers.join(', ')} — restore by hand if needed, then delete.`);

console.log(`\n${problems ? `${problems} problem(s) to fix above.` : 'All required checks passed.'}  Failures: ${problems} · Warnings: ${warnings} · Notes: ${notes}`);
process.exit(problems ? 1 : 0);
