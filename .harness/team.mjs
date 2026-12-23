#!/usr/bin/env node
/**
 * .harness/team.mjs — the agent team.
 *
 *   node .harness/team.mjs show        the hierarchy with every member's set-up (role, engine, scope, tools, budget)
 *   node .harness/team.mjs validate    check the guardrails; exit 0 = valid, 1 = errors (it also lists warnings)
 *   node .harness/team.mjs sync-agents [--check]
 *        write the leads as NAMED agents for the editor (.claude/agents/<lead>.md), generated from team.json + roles,
 *        so you see "lead-dev" etc. working in your Claude Code session. --check only reports whether they are in sync.
 *   node .harness/team.mjs auto-assign [--dry-run]
 *        detect which AI CLIs are usable here (claude, agy, codex) and route each role to one of them in
 *        team.json ("engine" per member). Only the "engine" fields change. --dry-run prints the routing without writing.
 *        HARNESS_ENGINES="claude,codex" skips detection and routes to exactly those engines.
 *   node .harness/team.mjs adapt-scopes [--apply]
 *        detect framework/project folders (app/, components/, styles/, cmd/, etc.) and add uncovered scopes to
 *        team.json, charter.md, and roles/*.json without removing existing custom rules. Default is a read-only preview;
 *        pass --apply to write changes and re-sync .claude/agents/*.md.
 *
 *   node .harness/team.mjs skills
 *        the SKILL.md skills in .claude/skills/ and .agents/skills/ (where editors read them) and whether harness workers get them.
 *   node .harness/team.mjs link-skill <skill folder or SKILL.md> --roles QA_AUDITOR[,BA_ANALYST] [--keywords "a,b" | --auto]
 *        give a skill of your own to harness workers of those roles: writes the pointer .harness/skills/<name>/SKILL.md.
 *
 * show / validate / skills / sync-agents --check / adapt-scopes (without --apply) are read-only. The team lives in .harness/team.json (plain JSON).
 * After editing team.json or a role, run sync-agents again.
 */

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, ensureDirs, loadConfig, detectEngines, HARNESS_DIR, memberModels, helpIfAsked, engineUsable } from './lib/common.mjs';
helpIfAsked(import.meta.url);
import { askEngineConsent } from './lib/consent.mjs';
import { readCharter, loadRoles, loadTeam, validateTeam, describeMember, syncAgents, planEngineRouting, applyEngineRouting, applyAdaptedScopes } from './lib/governance.mjs';

ensureDirs();
const cmd = process.argv[2] || 'show';
const team = loadTeam();
if (!team) {
  // A broken file is not a missing one: never send the person to overwrite their team with the template's.
  const f = path.join(HARNESS_DIR, 'team.json');
  if (fs.existsSync(f)) {
    let why = 'it is not a JSON object';
    try { JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { why = e.message; }
    console.error(`.harness/team.json is not valid JSON (${why}). Fix that line; your team is still in the file (git diff .harness/team.json shows what changed).`);
  } else console.error('No .harness/team.json found. Copy it from the template to use the team hierarchy.');
  process.exit(1);
}
const config = loadConfig();
const roles = loadRoles();
const charter = readCharter();
const maxWorkers = (config.planner || {}).maxWorkers || 4;
const engines = Object.keys(config.profiles || {});
const { errors, warnings } = validateTeam(team, { roles, charter, plannerMaxWorkers: maxWorkers, engines });
const LABEL = { antigravity: 'antigravity (agy)' };
const label = (e) => (e ? LABEL[e] || e : 'auto');
// Which model each agent gets, by job (same rules as the controller). The default model of a CLI is never chosen silently.
// "auto" runs on the first AI tool in autoOrder that is installed and allowed; show that one's models, not a tool the
// person does not have. With none allowed yet the models are not known, so say so instead of naming another tool's.
let autoPicked;
const autoEngine = () => {
  if (autoPicked === undefined) { autoPicked = null; for (const k of config.autoOrder || []) { try { if (engineUsable(config, k).ok) { autoPicked = k; break; } } catch { /* not usable */ } } }
  return autoPicked;
};
const mm = (m, cfgTeam = config) => {
  const isAuto = !m.engine || m.engine === 'auto';
  if (isAuto && !autoEngine()) { const none = 'chosen when an allowed AI tool runs it (none allowed yet: node .harness/engines.mjs)'; return { plan: none, work: none, engine: 'auto', unknown: true }; }
  const r = memberModels(cfgTeam, isAuto ? { ...m, engine: autoEngine() } : m);
  const f = (x) => `${x.model || 'CLI default (no model names set!)'} [${x.tier}]`;
  return { plan: f(r.plan), work: f(r.work), engine: r.engine };
};

if (cmd === 'validate') {
  errors.forEach((e) => console.log(`  ✖ ${e}`));
  warnings.forEach((w) => console.log(`  ! ${w}`));
  console.log(errors.length ? `\nTeam is INVALID: ${errors.length} error(s). Nothing will start until they are fixed.` : `Team is valid.${warnings.length ? ` (${warnings.length} warning(s))` : ''}`);
  process.exit(errors.length ? 1 : 0);
} else if (cmd === 'adapt-scopes') {
  const apply = process.argv.includes('--apply');
  const res = applyAdaptedScopes(ROOT, { dryRun: !apply });
  const l = res.layout;
  const detected = [
    l.rootCodeFiles?.length ? `top-level code: ${l.rootCodeFiles.join(', ')}` : '',
    l.extraCodeDirs.length ? `code: ${l.extraCodeDirs.join(', ')}` : '',
    l.extraStyleDirs.length ? `styles/ui: ${l.extraStyleDirs.join(', ')}` : '',
    l.extraTestDirs.length ? `tests: ${l.extraTestDirs.join(', ')}` : '',
    l.extraDocDirs.length ? `docs: ${l.extraDocDirs.join(', ')}` : '',
    l.hasGo ? 'lang: Go' : '',
    l.hasPy ? 'lang: Python' : ''
  ].filter(Boolean);
  console.log(`Detected extra layout signals: ${detected.length ? detected.join(' | ') : 'standard template layout only'}`);
  if (res.errors?.length) {
    res.errors.forEach((e) => console.error(`  ✖ ${e}`));
    console.error('\nRefused to adapt scopes because the resulting team would not validate.');
    process.exit(1);
  }
  if (!res.changed) {
    console.log('\nTeam and charter scopes already cover the detected project folders; nothing to change.');
    process.exit(0);
  }
  console.log('');
  for (const c of res.changes) {
    const what = c.target === 'team' ? `team ${c.id} [${c.role}]` : c.target === 'role' ? `role .harness/roles/${c.id}` : `.harness/${c.id}`;
    console.log(`  + ${what.padEnd(32)} add: ${c.added.join(', ')}`);
  }
  if (!apply) {
    console.log('\nPreview only (no files changed). Run with --apply to write these additions:\n  node .harness/team.mjs adapt-scopes --apply');
    process.exit(0);
  }
  console.log(`\nApplied scope updates to: ${res.writtenFiles.join(', ')}`);
  if (res.syncedAgents.length) console.log(`Synced editor agents: ${res.syncedAgents.join(', ')}`);
  console.log('Undo (if tracked in git): git checkout -- .harness/team.json .harness/charter.md .harness/roles/ .claude/agents/');
} else if (cmd === 'auto-assign') {
  const dry = process.argv.includes('--dry-run');
  if (process.env.HARNESS_ENGINES === undefined) await askEngineConsent(config, Object.keys(config.profiles)); // a logged-in tool is never routed to silently
  const { usable, skipped } = detectEngines(config);
  console.log(`Usable AI engines on this machine: ${usable.length ? usable.map(label).join(', ') : 'none'}`);
  skipped.forEach((s) => console.log(`  · ${label(s.name)}: ${s.why}`));
  const routing = planEngineRouting(usable);
  if (!routing) {
    console.log('\nNo engine to route to, so team.json was not changed (members keep "auto"). Install and log in to one CLI (see docs/MULTI-MODEL-SETUP.md in the harness repo), then run this again.');
    process.exit(0);
  }
  const mode = usable.length >= 3 ? '3+ engines: planning / coding / QA each get their own' : usable.length === 2 ? '2 engines: planning on one, coding + QA on the other' : '1 engine: it does every role';
  console.log(`\nRouting (${mode}):\n  planning / research (PO_ARCHITECT, BA_ANALYST) → ${label(routing.plan)}\n  coding (DEV_ENGINEER, UX_DESIGNER)             → ${label(routing.code)}\n  QA / review (QA_AUDITOR)                       → ${label(routing.qa)}`);
  const next = applyEngineRouting(team, routing);
  console.log('');
  next.members.forEach((m) => { const x = mm(m); console.log(`  ${m.id.padEnd(14)} [${m.role}]  → ${label(m.engine)}  ${x.unknown ? `models ${x.plan}` : `plans on ${x.plan}, workers on ${x.work}`}${(team.members.find((o) => o.id === m.id) || {}).engine === m.engine ? '' : '   (changed)'}`); });
  const changed = JSON.stringify(next) !== JSON.stringify(team);
  if (dry) { console.log('\n--dry-run: team.json was not changed.'); process.exit(0); }
  if (!changed) { console.log('\nteam.json already has this routing; nothing changed.'); process.exit(0); }
  const file = path.join(HARNESS_DIR, 'team.json');
  fs.writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`);
  console.log('\nWrote the "engine" of each member to .harness/team.json. The routing applies to the headless team mode (dispatch --hierarchy);\nan explicit --engine on a task still overrides it. Undo: git checkout -- .harness/team.json');
} else if (cmd === 'sync-agents') {
  if (errors.length) { console.error(`team.json is invalid, so no agents were written: ${errors.join('; ')}`); process.exit(1); }
  const check = process.argv.includes('--check');
  const r = syncAgents(team, roles, { check });
  if (check) {
    r.stale.forEach((f) => console.log(`  ✖ .claude/agents/${f} is missing or out of date`));
    console.log(r.stale.length ? `\n${r.stale.length} agent file(s) out of sync. Run: node .harness/team.mjs sync-agents` : 'Editor agents are in sync with team.json.');
    process.exit(r.stale.length ? 1 : 0);
  }
  r.written.forEach((f) => console.log(`  wrote .claude/agents/${f}`));
  r.unchanged.forEach((f) => console.log(`  kept  .claude/agents/${f} (already up to date)`));
  console.log('\nThe leads are now named agents in your editor session. If Claude Code is already open, restart the session so it loads them.');
} else if (cmd === 'show') {
  const orch = team.members.find((m) => m.level === 'orchestrator');
  const leads = team.members.filter((m) => m.level === 'lead');
  const money = (b) => [b.maxCostUsd !== undefined ? `max $${b.maxCostUsd}` : '', b.maxMinutes !== undefined ? `${b.maxMinutes} min` : ''].filter(Boolean).join(', ') || 'no cap';
  const tools = (t) => (t.length ? t.map((x) => x.replace('{targetFiles}', '<its files>')).join(', ') : '(none)');
  console.log('Agent team (level 1 → 2 → 3)\n');
  if (orch) {
    const d = describeMember(orch, roles);
    console.log(`L1  ${d.id}  [${d.role}]  engine: ${label(d.engine)}  budget: ${money(d.budget)}`);
    console.log(`      plans and delegates; read-only. Tools: ${tools(d.tools)}`);
    console.log(`      model: ${mm(orch).plan}`);
  }
  leads.forEach((l, i) => {
    const d = describeMember(l, roles);
    const last = i === leads.length - 1;
    console.log(`${last ? '└─' : '├─'} L2  ${d.id}  [${d.role}]  engine: ${label(d.engine)}  budget: ${money(d.budget)}`);
    const pad = last ? '   ' : '│  ';
    console.log(`${pad}   owns: ${d.scope.join(', ')}  |  up to ${d.maxWorkers} worker(s)`);
    { const x = mm(l); console.log(x.unknown ? `${pad}   models: ${x.plan}` : `${pad}   models (${label(x.engine)}): plans on ${x.plan}; its workers on ${x.work}. A retry after a failed check moves one tier up.`); }
    console.log(`${pad}   └─ L3 workers (created by ${d.id}, role ${d.role}, engine ${label(d.engine)}) tools: ${tools(d.tools)}`);
  });
  console.log(`\nRun a task through it:  node .harness/dispatch.mjs --goal "…" --hierarchy [--max-cost <usd>] --wait`);
  console.log('Route roles to your installed engines:  node .harness/team.mjs auto-assign [--dry-run]');
  console.log('Adapt scopes to project layout:         node .harness/team.mjs adapt-scopes [--apply]');
  console.log(errors.length ? `\n✖ ${errors.length} error(s) — run "node .harness/team.mjs validate"` : '\n✔ team is valid');
  if (warnings.length) warnings.forEach((w) => console.log(`! ${w}`));
} else if (cmd === 'skills') {
  // Bring your own skills: what is in each app's skill folder, which apps read it, and whether harness workers get it.
  const { findLocalSkills, appsFor, SKILL_APPS } = await import('./lib/skill-link.mjs');
  const found = findLocalSkills(ROOT);
  if (!found.length) console.log('No SKILL.md skills in this project yet.\nAdd one to .agents/skills/<name>/ (the folder most AI apps read; yours, or for example  npx skills add <owner/repo> ), then link it to the roles that should get it:\n  node .harness/team.mjs link-skill .agents/skills/<name> --roles QA_AUDITOR --keywords "test case,regression"');
  else {
    console.log('Skills in this project (your AI apps read them; harness workers get only the linked ones):\n');
    const byName = new Map();
    for (const f of found) byName.set(f.name, [...(byName.get(f.name) || []), f]);
    for (const [name, fs_] of byName) {
      const f = fs_[0];
      console.log(`  ${fs_.some((x) => x.linked) ? '✔ linked ' : '· not linked'}  ${name}  (${fs_.map((x) => x.dir).join(', ')})${f.description ? ` — ${f.description.slice(0, 90)}${f.description.length > 90 ? '…' : ''}` : ''}`);
      console.log(`      read by: ${appsFor(fs_.map((x) => x.folder)).join(', ')}`);
    }
    const claudeOnly = [...byName].filter(([, fs_]) => fs_.every((x) => x.folder === '.claude/skills')).map(([n]) => n);
    const noClaude = [...byName].filter(([, fs_]) => !fs_.some((x) => x.folder === '.claude/skills')).map(([n]) => n);
    if (claudeOnly.length) console.log(`\n${claudeOnly.join(', ')}: only Claude Code and Copilot read .claude/skills/. For ${SKILL_APPS['.agents/skills'].filter((a) => a !== 'Copilot').join(', ')} too, keep a copy in .agents/skills/<name>/.`);
    if (noClaude.length && found.some((x) => x.folder !== '.claude/skills')) console.log(`${claudeOnly.length ? '' : '\n'}${noClaude.join(', ')}: Claude Code reads only .claude/skills/; if you use Claude Code, keep a copy there too.`);
    const todo = found.filter((f) => !f.linked);
    if (todo.length) console.log(`\nLink one:  node .harness/team.mjs link-skill ${todo[0].dir} --roles <ROLE[,ROLE]> --keywords "<words a task uses>"\nRoles: ${Object.keys(roles).join(', ')}`);
  }
} else if (cmd === 'link-skill') {
  const { linkSkill } = await import('./lib/skill-link.mjs');
  const argv = process.argv.slice(3);
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : ''; };
  const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  const src = argv.find((a, i) => !a.startsWith('--') && !['--roles', '--keywords'].includes(argv[i - 1]));
  try {
    const r = linkSkill(ROOT, src, { roles: list(opt('--roles')), keywords: list(opt('--keywords')), autoApply: argv.includes('--auto'), knownRoles: Object.keys(roles) });
    console.log(`Linked ${r.name} (${r.source}) → ${r.file}\n  roles: ${r.roles.join(', ')}\n  ${r.autoApply ? 'every task of those roles gets it' : `a task that says ${r.keywords.map((k) => `"${k}"`).join(', ')} gets it`}${r.replacedStub ? `\n  the harness's starter skill with this name was kept as ${r.file}.orig` : ''}\nCommit .harness/skills/${r.name}/ with the skill so your team gets it too.`);
  } catch (e) {
    if (e.code !== 'SKILL_LINK') throw e;
    console.error(e.message);
    process.exit(1);
  }
} else {
  console.error('Usage: team.mjs show | validate | sync-agents [--check] | auto-assign [--dry-run] | adapt-scopes [--apply] | skills | link-skill <skill folder> --roles <ROLE,…> [--keywords "a,b" | --auto]');
  process.exit(1);
}
