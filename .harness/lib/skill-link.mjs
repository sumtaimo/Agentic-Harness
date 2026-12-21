/**
 * .harness/lib/skill-link.mjs — bring your own skills.
 *
 * Editors read skills in the open SKILL.md format from the project. .agents/skills/<name>/ is the shared folder (Codex,
 * Gemini CLI, Antigravity, Copilot, Cursor and Devin/Windsurf read it; `npx skills add …` installs there too); Claude Code
 * reads only .claude/skills/, and some apps have a folder of their own (SKILL_APPS lists who reads which). The harness's
 * workers get a skill only through a pointer in .harness/skills/<name>/SKILL.md that says which roles get it and which
 * words in a task bring it in. linkSkill() writes that pointer for any SKILL.md inside the project; findLocalSkills()
 * lists the skills in those folders and whether they are linked. Nothing here downloads anything.
 *
 * Up to 1.0.58 the harness installed and fetched skills from Skill Foundry. That is gone; skills Skill Foundry put in a
 * project stay where they are and keep working through their existing pointers, like any linked local skill.
 */
import fs from 'node:fs';
import path from 'node:path';
import { scanInjection } from './guard.mjs';

// Which apps read a project skill from which folder, from each app's own documentation (December 2026): Codex
// (learn.chatgpt.com/docs/build-skills), Gemini CLI (geminicli.com/docs/cli/skills), Antigravity
// (antigravity.google/docs/skills; .agent/skills is its legacy folder), GitHub Copilot (docs.github.com, customization
// cheat sheet), Devin Desktop, formerly Windsurf (docs.devin.ai, customizations; .windsurf/skills is legacy), Cursor
// (.cursor/skills and .agents/skills), Claude Code (.claude/skills).
export const SKILL_APPS = {
  '.agents/skills': ['Codex', 'Gemini CLI', 'Antigravity', 'Copilot', 'Cursor', 'Devin/Windsurf'],
  '.claude/skills': ['Claude Code', 'Copilot'],
  '.github/skills': ['Copilot'],
  '.gemini/skills': ['Gemini CLI'],
  '.cursor/skills': ['Cursor'],
  '.devin/skills': ['Devin/Windsurf'],
  '.windsurf/skills': ['Devin/Windsurf'],
  '.agent/skills': ['Antigravity']
};
export const SKILL_FOLDERS = Object.keys(SKILL_APPS);
/** The apps that read at least one of these skill folders. */
export const appsFor = (folders) => [...new Set(folders.flatMap((f) => SKILL_APPS[f] || []))];
export const LINK_MARK = 'harness-link';
const NAME_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const STUB_MARK = 'starter-stub: agentic-harness';
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const posix = (p) => p.split(path.sep).join('/');

/** name, description and keywords from a SKILL.md's frontmatter (single-line values, or a folded/literal block). */
export function readSkillMeta(text) {
  const m = String(text || '').replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const meta = {};
  if (!m) return meta;
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z][\w-]*)\s*:\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^[>|][-+]?$/.test(v)) { // YAML block: the indented lines under it
      const parts = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) parts.push(lines[++i].trim());
      v = parts.join(' ');
    }
    if (/^\[.*\]$/.test(v)) { try { v = JSON.parse(v); } catch { v = v.slice(1, -1).split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean); } }
    else v = v.replace(/^["']|["']$/g, '');
    meta[kv[1]] = v;
  }
  return meta;
}

const pointerFile = (root, name) => path.join(root, '.harness', 'skills', name, 'SKILL.md');
const isStub = (text) => text.includes(STUB_MARK);

/** Is .harness/skills/<name>/SKILL.md a real pointer or skill (not missing, not the harness's starter stub)? */
export function isLinked(root, name) {
  const t = read(pointerFile(root, name));
  return Boolean(t) && !isStub(t);
}

/**
 * The SKILL.md skills in every app's skill folder (SKILL_FOLDERS): [{ name, dir, folder, description, linked, foundry, engine }].
 * `foundry` marks a skill Skill Foundry once installed (.foundry.json); it is a plain local skill now.
 */
export function findLocalSkills(root) {
  const out = []; const seen = new Set();
  for (const folder of SKILL_FOLDERS) {
    const base = path.join(root, ...folder.split('/'));
    let dirs = [];
    try { dirs = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { continue; }
    for (const d of dirs) {
      const file = path.join(base, d.name, 'SKILL.md');
      if (!fs.existsSync(file)) continue;
      const meta = readSkillMeta(read(file));
      const name = String(meta.name || d.name).toLowerCase();
      const key = `${folder}/${d.name}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        name, dir: `${folder}/${d.name}`, folder,
        description: String(meta.description || '').replace(/\s+/g, ' ').trim().slice(0, 300),
        linked: isLinked(root, name),
        foundry: fs.existsSync(path.join(base, d.name, '.foundry.json')),
        engine: fs.existsSync(path.join(base, d.name, 'engine'))
      });
    }
  }
  return out;
}

const fail = (msg) => Object.assign(new Error(msg), { code: 'SKILL_LINK' });

/**
 * Link a SKILL.md inside the project to roles: writes .harness/skills/<name>/SKILL.md (a short pointer, the skill stays
 * where it is). src is the skill's folder or its SKILL.md. roles must be known roles. Keywords come from --keywords, else
 * the skill's own "keywords"; with none, autoApply must be asked for (every task of those roles gets it).
 * A starter stub with the same name is kept as SKILL.md.orig; anything else already there is never overwritten.
 * Returns { name, file, source, roles, keywords, autoApply, replacedStub }.
 */
export function linkSkill(root, src, { roles = [], keywords = [], autoApply = false, knownRoles = [] } = {}) {
  if (!src) throw fail('Say which skill: node .harness/team.mjs link-skill <folder or SKILL.md> --roles QA_AUDITOR');
  let abs = path.resolve(root, src);
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) abs = path.join(abs, 'SKILL.md');
  const rel = posix(path.relative(root, abs));
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) throw fail(`${src} is outside this project. Copy the skill into .agents/skills/ or .claude/skills/ first, so everyone who clones the project gets it (personal skills stay in your own skills folder and are not given to harness workers).`);
  if (/^\.harness\//.test(rel)) throw fail('That is already a harness skill pointer; link the skill folder it points to instead.');
  if (!fs.existsSync(abs)) throw fail(`No SKILL.md at ${rel}.`);
  const text = read(abs);
  const meta = readSkillMeta(text);
  const name = String(meta.name || path.basename(path.dirname(abs))).toLowerCase();
  if (!NAME_RE.test(name)) throw fail(`The skill's name "${name}" must be lower-case letters, digits and hyphens (64 at most). Fix "name:" in ${rel}.`);
  const description = String(meta.description || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!description) throw fail(`${rel} has no "description:" in its frontmatter; the agents need it to know when the skill applies.`);
  const R = [...new Set(roles.map((r) => String(r).trim().toUpperCase()).filter(Boolean))];
  if (!R.length) throw fail(`Say which roles get it: --roles ${knownRoles.length ? knownRoles.join(',') : 'QA_AUDITOR'} (one or more).`);
  const unknown = knownRoles.length ? R.filter((r) => !knownRoles.includes(r)) : [];
  if (unknown.length) throw fail(`Unknown role(s): ${unknown.join(', ')}. Known: ${knownRoles.join(', ')}.`);
  const own = Array.isArray(meta.keywords) ? meta.keywords : [];
  const K = [...new Set((keywords.length ? keywords : own).map((k) => String(k).trim().toLowerCase()).filter(Boolean))].slice(0, 12);
  if (!K.length && !autoApply) throw fail('Say which words in a task bring this skill in: --keywords "test case,regression" (or --auto to give it to every task of those roles).');
  const inj = scanInjection([description, ...K].join('\n'));
  if (inj.length) throw fail(`Refused: the skill's description or keywords try to give instructions (${inj.slice(0, 2).map((x) => x.reason || x).join('; ')}).`);
  const file = pointerFile(root, name);
  const existing = read(file);
  let replacedStub = false;
  if (existing) {
    if (isStub(existing)) { fs.copyFileSync(file, `${file}.orig`); replacedStub = true; }
    else if (!existing.includes(`installed-by: ${LINK_MARK}`)) throw fail(`.harness/skills/${name}/SKILL.md already exists and is not a link made by this command, so it was left alone. Rename the skill, or remove that file yourself if it is no longer used.`);
  }
  const body = [
    '---',
    'schema_version: 1',
    `name: ${name}`,
    `description: ${description}`,
    `roles: ${JSON.stringify(R)}`,
    `keywords: ${JSON.stringify(K)}`,
    `autoApply: ${autoApply ? 'true' : 'false'}`,
    `installed-by: ${LINK_MARK}`,
    `source: ${rel}`,
    '---',
    `# ${name}`,
    '',
    `When the task matches this skill (${description}), read \`${rel}\` and follow it, starting from the goal the user states. When the task does not match, ignore this skill.`,
    ''
  ].join('\n');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
  return { name, file: posix(path.relative(root, file)), source: rel, roles: R, keywords: K, autoApply: Boolean(autoApply), replacedStub };
}
