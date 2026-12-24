/**
 * .harness/lib/heal.mjs — `node .harness/doctor.mjs --fix`: put back the harness's own protections when they went missing (1.0.81).
 *
 * The guard, the session note and the Stop gate only work while the app's hook file still names them, and the deny rules
 * only hold while they are still in .claude/settings.json. Those files belong to the project, so a teammate, a tool or an
 * AI can drop an entry, and the harness then runs unguarded with no sign. The installer records what it wired up in
 * MANIFEST.json ("protect"); this module compares the project's files with that record and adds back what is missing.
 * It only ever adds the harness's own entries and deny rules: it never removes or changes anything a project wrote, never
 * touches a file it cannot read as JSON, and leaves every decision (a deliberately disabled hook, a "disableAllHooks"
 * switch, backups of an interrupted task, edited core files) to the person, with the command to use.
 * Zero dependencies — Node.js 18+ standard library only.
 */

import fs from 'node:fs';
import path from 'node:path';

/** Deny rules an installed project gets on top of the template's own (the core and the hook files are the template's). */
export const CORE_DENY = ['Edit(.harness/*.mjs)', 'Edit(.harness/lib/**)', 'Edit(.harness/MANIFEST.json)', 'Edit(.claude/settings.json)', 'Edit(.agents/hooks.json)'];

const readJson = (f) => { try { return { ok: true, data: JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')) }; } catch (e) { return { ok: false, missing: e.code === 'ENOENT', error: e.message }; } };
const HARNESS_SCRIPT = /(hook-session\.mjs|hook-guard\.mjs|hook-stop\.mjs|plan\.mjs hook)/;
/** The harness script a hook entry runs ('' when it runs none): the key that says "this entry is already there". */
export const markerOf = (entry) => (JSON.stringify(entry || {}).match(HARNESS_SCRIPT) || [])[1] || '';

/**
 * What the installer wired up, for MANIFEST.json "protect": only the harness's own hook entries and the template's deny
 * rules, read from the template's own files.
 */
export function protectionSpec(src) {
  const r = (rel) => readJson(path.join(src, rel));
  const claude = r('.claude/settings.json');
  const codex = r('.codex/hooks.json');
  const agents = r('.agents/hooks.json');
  const pick = (hooks = {}) => Object.fromEntries(Object.entries(hooks).map(([ev, list]) => [ev, (Array.isArray(list) ? list : []).filter((g) => markerOf(g))]).filter(([, list]) => list.length));
  return {
    claude: claude.ok ? { hooks: pick(claude.data.hooks), deny: [...(claude.data.permissions?.deny || [])] } : null,
    codex: codex.ok ? { hooks: pick(codex.data.hooks) } : null,
    agents: agents.ok && agents.data['agentic-harness'] ? { entry: agents.data['agentic-harness'] } : null
  };
}

/** Hook events in `spec` whose harness entry is missing from `mine`; returns [{ event, entry }]. */
function missingHooks(mine = {}, spec = {}) {
  const out = [];
  for (const [ev, list] of Object.entries(spec)) {
    const have = JSON.stringify(mine?.[ev] || []);
    for (const entry of list) { const m = markerOf(entry); if (m && !have.includes(m)) out.push({ event: ev, entry }); }
  }
  return out;
}

/**
 * Compare the project's hook files with the record. Returns { fixes, left, noRecord }:
 *   fixes: [{ file, what: [..], apply() }]   what doctor --fix may put back (only harness entries, only added)
 *   left:  [text]                             what it found but leaves to the person, each with the way to do it
 */
export function planHeal(root, { manifest = null, isTemplate = false, pidFile = '', pidAlive = null } = {}) {
  const fixes = []; const left = [];
  const spec = manifest?.protect || null;
  const project = Boolean(manifest) && !isTemplate;

  if (spec?.claude) {
    const f = path.join(root, '.claude', 'settings.json');
    const cur = readJson(f);
    if (cur.ok && cur.data && typeof cur.data === 'object' && !Array.isArray(cur.data)) {
      const hooks = missingHooks(cur.data.hooks, spec.claude.hooks);
      const codexGuarded = (() => { try { return fs.readFileSync(path.join(root, '.codex', 'hooks.json'), 'utf8').includes('hook-guard.mjs'); } catch { return false; } })();
      const wantDeny = [...new Set([...(spec.claude.deny || []), ...(project ? CORE_DENY : []), ...(project && codexGuarded ? ['Edit(.codex/hooks.json)'] : [])])];
      const deny = wantDeny.filter((r) => !(cur.data.permissions?.deny || []).includes(r));
      if (hooks.length || deny.length) {
        fixes.push({
          file: '.claude/settings.json',
          what: [...hooks.map((h) => `${h.event} hook (${markerOf(h.entry)})`), ...(deny.length ? [`deny rule(s) ${deny.join(', ')}`] : [])],
          apply() {
            const d = readJson(f).data; // read again: never write over a change made since the plan
            d.hooks = d.hooks && typeof d.hooks === 'object' ? d.hooks : {};
            for (const h of missingHooks(d.hooks, spec.claude.hooks)) (d.hooks[h.event] = Array.isArray(d.hooks[h.event]) ? d.hooks[h.event] : []).push(structuredClone(h.entry));
            d.permissions = d.permissions && typeof d.permissions === 'object' ? d.permissions : {};
            const have = new Set(Array.isArray(d.permissions.deny) ? d.permissions.deny : []);
            for (const r of wantDeny) have.add(r);
            d.permissions.deny = [...have];
            fs.writeFileSync(f, `${JSON.stringify(d, null, 2)}\n`);
          }
        });
      }
      if (cur.data.disableAllHooks === true) left.push('.claude/settings.json has "disableAllHooks": true, so Claude Code runs no harness hook here. That is a choice for the people on the project: remove the line to turn the hooks back on.');
    } else if (!cur.missing) left.push(`.claude/settings.json is not valid JSON (${String(cur.error).slice(0, 80)}): fix it by hand; doctor --fix does not write over a file it cannot read.`);
    else if (project) left.push('.claude/settings.json is missing: re-install from the template to wire up the Claude Code hooks (npx github:sumtaimo/Agentic-Harness#release .).');
  }

  if (spec?.codex) {
    const f = path.join(root, '.codex', 'hooks.json');
    const cur = readJson(f);
    if (cur.ok && cur.data && typeof cur.data === 'object') {
      const hooks = missingHooks(cur.data.hooks, spec.codex.hooks);
      if (hooks.length) fixes.push({
        file: '.codex/hooks.json',
        what: hooks.map((h) => `${h.event} hook (${markerOf(h.entry)})`),
        apply() {
          const d = readJson(f).data; d.hooks = d.hooks && typeof d.hooks === 'object' ? d.hooks : {};
          for (const h of missingHooks(d.hooks, spec.codex.hooks)) (d.hooks[h.event] = Array.isArray(d.hooks[h.event]) ? d.hooks[h.event] : []).push(structuredClone(h.entry));
          fs.writeFileSync(f, `${JSON.stringify(d, null, 2)}\n`);
        },
        after: 'Codex asks you to trust the changed hooks once (/hooks in Codex).'
      });
    } else if (!cur.missing) left.push(`.codex/hooks.json is not valid JSON (${String(cur.error).slice(0, 80)}): fix it by hand.`);
    // A project without .codex/hooks.json chose not to have it (older installs add it with --codex-hooks): left alone.
  }

  if (spec?.agents) {
    const f = path.join(root, '.agents', 'hooks.json');
    const cur = readJson(f);
    if (cur.ok && cur.data && typeof cur.data === 'object' && !Array.isArray(cur.data)) {
      const mine = cur.data['agentic-harness'];
      if (mine && mine.enabled === false) left.push('.agents/hooks.json: the harness hooks are switched off ("enabled": false). Remove that line to turn the Antigravity guard back on.');
      else {
        const missing = Object.keys(spec.agents.entry).filter((ev) => Array.isArray(spec.agents.entry[ev]) && !(mine && markerOf(mine[ev])));
        if (missing.length) fixes.push({
          file: '.agents/hooks.json',
          what: missing.map((ev) => `${ev} hook (${markerOf(spec.agents.entry[ev])})`),
          apply() {
            const d = readJson(f).data; const e = d['agentic-harness'] && typeof d['agentic-harness'] === 'object' ? d['agentic-harness'] : (d['agentic-harness'] = {});
            for (const ev of missing) if (!markerOf(e[ev])) e[ev] = structuredClone(spec.agents.entry[ev]);
            fs.writeFileSync(f, `${JSON.stringify(d, null, 2)}\n`);
          }
        });
      }
    } else if (!cur.missing) left.push(`.agents/hooks.json is not valid JSON (${String(cur.error).slice(0, 80)}): fix it by hand.`);
  }

  // A controller that died leaves its PID file behind; status then calls it running. Removing the file is safe.
  if (pidFile && fs.existsSync(pidFile) && pidAlive === false) fixes.push({ file: path.relative(root, pidFile).replace(/\\/g, '/'), what: ['the PID file of a controller that is no longer running'], apply() { fs.rmSync(pidFile, { force: true }); } });

  return { fixes, left, noRecord: project && !spec };
}

/** Apply the planned fixes; returns [{ file, what, ok, error }]. One failed file never stops the others. */
export function applyHeal(plan) {
  return plan.fixes.map((x) => { try { x.apply(); return { file: x.file, what: x.what, after: x.after, ok: true }; } catch (e) { return { file: x.file, what: x.what, ok: false, error: e.message }; } });
}
