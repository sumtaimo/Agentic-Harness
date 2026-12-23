/**
 * .harness/lib/plan.mjs — the Markdown workflow: PLAN.md (steps worked in order, one at a time), ROADMAP.md (ideas for
 * later) and HANDOFF.md (where the work stands, for the next agent: cloud <-> local, one editor to another).
 *
 * The files live in .harness/memory/ (committed, kept on upgrade, never shipped from the template, and outside every
 * run's file scope, so a verify never reverts a note captured mid-run). They are plain Markdown a person may edit by
 * hand: the parser keeps every line it does not understand. Node standard library only.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { DIRS, ROOT, gitStatusEntries } from './common.mjs';

export const PLAN_FILES = {
  plan: path.join(DIRS.memory, 'PLAN.md'),
  roadmap: path.join(DIRS.memory, 'ROADMAP.md'),
  handoff: path.join(DIRS.memory, 'HANDOFF.md')
};

const PLAN_HEAD = '# Plan\n\nWork the steps in order, one at a time. `[ ]` to do · `[>]` doing now · `[x]` done · `[-]` dropped.\nManaged with `node .harness/plan.mjs` (hand edits are fine: keep the `- [ ] P1 …` shape).\n';
const ROADMAP_HEAD = '# Roadmap\n\nIdeas for later. They are not in the plan until someone moves one: `node .harness/plan.mjs promote R1`.\n';

const STEP_RE = /^- \[( |>|x|X|-)\] (?:(P\d+) )?(.+)$/;
const FIX_RE = /^\s+- \[( |x|X)\] fix (N\d+)(?: \(([^)]*)\))?: (.*?)(?: — done: (.*))?$/;
const INBOX_RE = /^- (?:\[[ xX]\] )?(?:(N\d+)(?: \(([^)]*)\))?: )?(.+)$/;
const IDEA_RE = /^- (?:\[( |x|X|-)\] )?(?:(R\d+) )?(?:\(([^)]*)\) )?(.+?)(?: → (P\d+))?$/;

const clean = (s, max = 500) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
export const stamp = (d = new Date()) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const utcOffset = (d = new Date()) => { const m = -d.getTimezoneOffset(); const a = Math.abs(m); return `UTC${m < 0 ? '-' : '+'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`; };
const num = (id) => Number(String(id || '').slice(1)) || 0;
const read = (f) => { try { return fs.readFileSync(f, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n'); } catch { return null; } };
const write = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, text); fs.renameSync(tmp, f); };

/** Split Markdown into { head, sections: [{ title, lines }] } at "## " headings. */
function sections(text) {
  const out = { head: [], sections: [] };
  let cur = null;
  for (const line of text.split('\n')) {
    const m = line.match(/^## (.+)$/);
    if (m) { cur = { title: m[1].trim(), lines: [] }; out.sections.push(cur); continue; }
    (cur ? cur.lines : out.head).push(line);
  }
  return out;
}
const trimBlank = (lines) => { const a = [...lines]; while (a.length && !a[0].trim()) a.shift(); while (a.length && !a[a.length - 1].trim()) a.pop(); return a; };

// ───────────────────────────── PLAN.md ─────────────────────────────

export function readPlan(file = PLAN_FILES.plan) {
  const text = read(file);
  const plan = { exists: text !== null, head: PLAN_HEAD, steps: [], stepsIntro: [], inbox: [], inboxIntro: [], other: [] };
  if (text === null) return plan;
  const s = sections(text);
  if (trimBlank(s.head).length) plan.head = trimBlank(s.head).join('\n') + '\n';
  for (const sec of s.sections) {
    if (/^steps\b/i.test(sec.title)) {
      for (const line of sec.lines) {
        const st = line.match(STEP_RE);
        const fx = line.match(FIX_RE);
        const last = plan.steps[plan.steps.length - 1];
        if (st && !/^\s/.test(line)) plan.steps.push({ id: st[2] || null, state: st[1] === 'X' ? 'x' : st[1], title: clean(st[3]), fixes: [], extra: [] });
        else if (fx && last) last.fixes.push({ id: fx[2], open: fx[1] === ' ', at: fx[3] || '', text: clean(fx[4]), how: fx[5] ? clean(fx[5]) : '' });
        else if (last) last.extra.push(line);
        else plan.stepsIntro.push(line);
      }
    } else if (/^inbox\b/i.test(sec.title)) {
      for (const line of sec.lines) {
        const m = line.match(INBOX_RE);
        if (m) plan.inbox.push({ id: m[1] || null, at: m[2] || '', text: clean(m[3]) });
        else plan.inboxIntro.push(line);
      }
    } else plan.other.push(sec);
  }
  for (const st of plan.steps) st.extra = trimBlank(st.extra);
  plan.stepsIntro = trimBlank(plan.stepsIntro);
  plan.inboxIntro = trimBlank(plan.inboxIntro);
  return plan;
}

/** Give every step and note an id (hand-added lines have none yet). */
function assignIds(plan) {
  let p = Math.max(0, ...plan.steps.map((s) => num(s.id)));
  let n = Math.max(0, ...plan.inbox.map((x) => num(x.id)), ...plan.steps.flatMap((s) => s.fixes.map((f) => num(f.id))));
  for (const s of plan.steps) if (!s.id) s.id = `P${++p}`;
  for (const x of plan.inbox) if (!x.id) x.id = `N${++n}`;
  plan.nextNote = () => `N${++n}`;
  plan.nextStep = () => `P${++p}`;
  return plan;
}

export function renderPlan(plan) {
  const out = [plan.head.trimEnd(), '', '## Steps', ''];
  if (plan.stepsIntro.length) out.push(...plan.stepsIntro, '');
  if (!plan.steps.length) out.push('(no steps yet: node .harness/plan.mjs add "<first step>")');
  for (const s of plan.steps) {
    out.push(`- [${s.state}] ${s.id} ${s.title}`);
    for (const f of s.fixes) out.push(`  - [${f.open ? ' ' : 'x'}] fix ${f.id}${f.at ? ` (${f.at})` : ''}: ${f.text}${!f.open && f.how ? ` — done: ${f.how}` : ''}`);
    out.push(...s.extra);
  }
  out.push('', '## Inbox', '');
  out.push(...(plan.inboxIntro.length ? plan.inboxIntro : ['Captured while busy, not sorted yet. Sort each one: `node .harness/plan.mjs move N1 fix|idea|step`.']), '');
  for (const x of plan.inbox) out.push(`- ${x.id}${x.at ? ` (${x.at})` : ''}: ${x.text}`);
  for (const sec of plan.other) out.push('', `## ${sec.title}`, ...trimBlank(sec.lines).length ? ['', ...trimBlank(sec.lines)] : []);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export function savePlan(plan, file = PLAN_FILES.plan) { assignIds(plan); write(file, renderPlan(plan)); return plan; }
export function loadPlan(file = PLAN_FILES.plan) { return assignIds(readPlan(file)); }

export const currentStep = (plan) => plan.steps.find((s) => s.state === '>') || null;
export const nextOpenStep = (plan) => plan.steps.find((s) => s.state === ' ') || null;
const findStep = (plan, id) => plan.steps.find((s) => s.id.toUpperCase() === String(id || '').toUpperCase());

export function planSummary(plan = loadPlan()) {
  const cur = currentStep(plan);
  const live = plan.steps.filter((s) => s.state !== '-');
  return {
    exists: plan.exists,
    total: live.length,
    done: live.filter((s) => s.state === 'x').length,
    current: cur ? { id: cur.id, title: cur.title, position: live.indexOf(cur) + 1, openFixes: cur.fixes.filter((f) => f.open).map((f) => ({ id: f.id, text: f.text })) } : null,
    next: nextOpenStep(plan) ? { id: nextOpenStep(plan).id, title: nextOpenStep(plan).title } : null,
    inbox: plan.inbox.map((x) => ({ id: x.id, text: x.text })),
    openFixes: plan.steps.flatMap((s) => s.fixes.filter((f) => f.open).map((f) => ({ id: f.id, step: s.id, text: f.text })))
  };
}

const fail = (message) => { throw Object.assign(new Error(message), { code: 'HARNESS_PLAN' }); };

export function addStep(title, { after = null } = {}) {
  const t = clean(title, 300); if (!t) fail('Say what the step is: node .harness/plan.mjs add "<step>"');
  const plan = loadPlan();
  const step = { id: plan.nextStep(), state: ' ', title: t, fixes: [], extra: [] };
  const at = after ? plan.steps.indexOf(findStep(plan, after)) : -1;
  if (after && at < 0) fail(`No step ${after} in the plan.`);
  if (at > -1) plan.steps.splice(at + 1, 0, step); else plan.steps.push(step);
  savePlan(plan);
  return step;
}

export function startStep(id = null) {
  const plan = loadPlan();
  const cur = currentStep(plan);
  const s = id ? findStep(plan, id) : (cur || nextOpenStep(plan));
  if (!s) fail(id ? `No step ${id} in the plan.` : 'Nothing left to start: every step is done or dropped. Add one: node .harness/plan.mjs add "<step>"');
  if (s.state === 'x' || s.state === '-') fail(`${s.id} is already ${s.state === 'x' ? 'done' : 'dropped'}.`);
  if (cur && cur !== s) fail(`${cur.id} "${cur.title}" is the step in progress. Finish it first (plan.mjs done ${cur.id}), or say why you switch: drop it (plan.mjs drop ${cur.id}) and start ${s.id}.`);
  s.state = '>';
  savePlan(plan);
  return s;
}

/** Finish a step. Refused while it has an open fix: a correction the user gave during the step must be dealt with. */
export function finishStep(id = null, { next = true } = {}) {
  const plan = loadPlan();
  const s = id ? findStep(plan, id) : currentStep(plan);
  if (!s) fail(id ? `No step ${id} in the plan.` : 'No step is in progress. Name one: node .harness/plan.mjs done P2');
  const open = s.fixes.filter((f) => f.open);
  if (open.length) fail(`${s.id} still has ${open.length} open fix(es) from the user: ${open.map((f) => `${f.id} "${f.text.slice(0, 80)}"`).join('; ')}. Do them, then: node .harness/plan.mjs resolve ${open[0].id} --how "<what you changed>"`);
  s.state = 'x';
  let started = null;
  if (next && !currentStep(plan)) { started = nextOpenStep(plan); if (started) started.state = '>'; }
  savePlan(plan);
  return { done: s, started, inbox: plan.inbox.length };
}

export function dropStep(id, why = '') {
  const plan = loadPlan();
  const s = findStep(plan, id); if (!s) fail(`No step ${id} in the plan.`);
  s.state = '-';
  if (clean(why)) s.title = `${s.title} (dropped: ${clean(why, 200)})`;
  savePlan(plan);
  return s;
}

// Words that usually mean "change what you are doing now" vs "for later". English and Khmer; a hint, never a verdict:
// the AI passes --fix or --idea when it knows, and anything unclear lands in the inbox to be sorted.
const FIX_WORDS = /\b(no|wrong|instead|actually|should(?:n't| not)? be|don'?t|do not|stop|fix|change|rename|not like that|use .{1,40} not|missing|forgot|broken|bug)\b|កែ|ខុស|មិនមែន|ជំនួស|ឈប់|ដូរ/i;
const IDEA_WORDS = /\b(idea|later|someday|maybe|could we|what if|would be nice|in the future|next version|future|roadmap|eventually|one day)\b|គំនិត|ពេលក្រោយ|អនាគត|ថ្ងៃក្រោយ|កំណែក្រោយ/i;

export function classifyNote(text, { hasCurrent = false } = {}) {
  const fix = FIX_WORDS.test(text); const idea = IDEA_WORDS.test(text);
  if (idea && !fix) return 'idea';
  if (fix && !idea && hasCurrent) return 'fix';
  return 'inbox';
}

/** Capture what the user said while the agent was busy. kind: fix | idea | inbox | auto. */
export function captureNote(text, kind = 'auto') {
  const t = clean(text); if (!t) fail('Give the note text: node .harness/plan.mjs note "<what the user said>"');
  const plan = loadPlan();
  const cur = currentStep(plan);
  let k = kind === 'auto' ? classifyNote(t, { hasCurrent: !!cur }) : kind;
  if (k === 'idea') { const r = addIdea(t); return { kind: 'idea', id: r.id, guessed: kind === 'auto' }; }
  if (k === 'fix' && !cur) k = 'inbox'; // nothing in progress to attach it to
  const id = plan.nextNote();
  if (k === 'fix') cur.fixes.push({ id, open: true, at: stamp(), text: t, how: '' });
  else plan.inbox.push({ id, at: stamp(), text: t });
  savePlan(plan);
  return { kind: k, id, step: k === 'fix' ? cur.id : null, guessed: kind === 'auto' };
}

export function resolveFix(id, how = '') {
  const plan = loadPlan();
  for (const s of plan.steps) {
    const f = s.fixes.find((x) => x.id.toUpperCase() === String(id).toUpperCase());
    if (!f) continue;
    if (!clean(how)) fail(`Say what you did about it: node .harness/plan.mjs resolve ${f.id} --how "<what changed>"`);
    f.open = false; f.how = clean(how, 300);
    savePlan(plan);
    return { fix: f, step: s.id };
  }
  fail(`No fix ${id} in the plan (inbox notes are sorted with: node .harness/plan.mjs move ${id} fix|idea|step).`);
}

/** Sort an inbox note (or re-file a fix): fix -> current step, idea -> ROADMAP.md, step -> a new plan step at the end. */
export function moveNote(id, to) {
  if (!['fix', 'idea', 'step'].includes(to)) fail('Move it to one of: fix, idea, step');
  const plan = loadPlan();
  const U = String(id).toUpperCase();
  let note = null;
  const i = plan.inbox.findIndex((x) => x.id.toUpperCase() === U);
  if (i > -1) note = plan.inbox.splice(i, 1)[0];
  else for (const s of plan.steps) { const j = s.fixes.findIndex((f) => f.id.toUpperCase() === U); if (j > -1) { note = s.fixes.splice(j, 1)[0]; break; } }
  if (!note) fail(`No note ${id} in the plan.`);
  let where;
  if (to === 'fix') { const cur = currentStep(plan); if (!cur) fail('No step is in progress to attach a fix to. Start one first: node .harness/plan.mjs start'); cur.fixes.push({ id: note.id, open: true, at: note.at, text: note.text, how: '' }); where = cur.id; }
  else if (to === 'step') { const st = { id: plan.nextStep(), state: ' ', title: note.text.slice(0, 300), fixes: [], extra: [] }; plan.steps.push(st); where = st.id; }
  savePlan(plan);
  if (to === 'idea') where = addIdea(note.text, { at: note.at }).id;
  return { id: note.id, to, where };
}

// ───────────────────────────── ROADMAP.md ─────────────────────────────

export function readRoadmap(file = PLAN_FILES.roadmap) {
  const text = read(file);
  const r = { exists: text !== null, head: ROADMAP_HEAD, ideas: [], intro: [], other: [] };
  const s = sections(text || '');
  if (trimBlank(s.head).length) r.head = trimBlank(s.head).join('\n') + '\n';
  for (const sec of s.sections) {
    if (!/^ideas\b/i.test(sec.title)) { r.other.push(sec); continue; }
    for (const line of sec.lines) {
      const m = !/^\s/.test(line) && line.match(IDEA_RE);
      if (m) r.ideas.push({ id: m[2] || null, state: (m[1] || ' ').toLowerCase(), at: m[3] || '', text: clean(m[4]), step: m[5] || '' });
      else r.intro.push(line);
    }
  }
  r.intro = trimBlank(r.intro);
  let n = Math.max(0, ...r.ideas.map((x) => num(x.id)));
  for (const x of r.ideas) if (!x.id) x.id = `R${++n}`;
  r.nextIdea = () => `R${++n}`;
  return r;
}

export function renderRoadmap(r) {
  const out = [r.head.trimEnd(), '', '## Ideas', ''];
  if (r.intro.length) out.push(...r.intro, '');
  if (!r.ideas.length) out.push('(no ideas yet: node .harness/plan.mjs note --idea "<idea>")');
  for (const x of r.ideas) out.push(`- [${x.state}] ${x.id} ${x.at ? `(${x.at}) ` : ''}${x.text}${x.step ? ` → ${x.step}` : ''}`);
  for (const sec of r.other) out.push('', `## ${sec.title}`, ...trimBlank(sec.lines).length ? ['', ...trimBlank(sec.lines)] : []);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export function addIdea(text, { at = stamp().slice(0, 10) } = {}) {
  const r = readRoadmap();
  const idea = { id: r.nextIdea(), state: ' ', at: String(at).slice(0, 10), text: clean(text), step: '' };
  r.ideas.push(idea);
  write(PLAN_FILES.roadmap, renderRoadmap(r));
  return idea;
}

/** Move a roadmap idea into the plan as its last step; the idea stays listed, ticked, with the step id. */
export function promoteIdea(id) {
  const r = readRoadmap();
  const idea = r.ideas.find((x) => x.id.toUpperCase() === String(id).toUpperCase());
  if (!idea) fail(`No idea ${id} in the roadmap.`);
  if (idea.step) fail(`${idea.id} is already in the plan as ${idea.step}.`);
  const step = addStep(idea.text);
  idea.state = 'x'; idea.step = step.id;
  write(PLAN_FILES.roadmap, renderRoadmap(r));
  return { idea, step };
}

// ───────────────────────────── HANDOFF.md ─────────────────────────────

/** Where this agent runs. A hint for the handoff text; --from overrides it. */
export function detectSide(env = process.env) {
  return env.HARNESS_SIDE === 'cloud' || env.HARNESS_SIDE === 'local' ? env.HARNESS_SIDE
    : (env.CLAUDE_CODE_REMOTE || env.CODESPACES || env.GITPOD_WORKSPACE_ID || env.CLOUD_SHELL || env.GITHUB_ACTIONS) ? 'cloud' : 'local';
}

const git = (args, cwd = ROOT) => { try { const r = spawnSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 8000 }); return r.status === 0 ? r.stdout.trim() : null; } catch { return null; } };
const gitOk = (args) => git(args) !== null;

export function gitFacts() {
  const head = git(['rev-parse', 'HEAD']);
  if (!head) return null;
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  const upstream = git(['rev-parse', '--abbrev-ref', '@{upstream}']);
  const counts = upstream ? (git(['rev-list', '--left-right', '--count', `${upstream}...HEAD`]) || '').split(/\s+/).map(Number) : null;
  // Not git()'s trimmed output: trimming takes the leading space of " M src/a.js" and cut "s" off the first path.
  const dirty = (gitStatusEntries(ROOT) || []).map((e) => e.file).filter((f) => !f.startsWith('.harness/memory/HANDOFF.md'));
  return { head, short: head.slice(0, 9), branch, upstream, behind: counts ? counts[0] : null, ahead: counts ? counts[1] : null, dirty };
}

const thisHost = () => process.env.HARNESS_HOST || os.hostname();
/** A handoff waits for someone else: not picked up yet, and not written on this very machine (its writer knows it). */
const waitingHandoff = () => { const h = readHandoff(); return h && h.meta.at && !h.meta.pickedUpAt && h.meta.host !== thisHost() ? h : null; };

const HEADER_RE = /<!-- harness-handoff (\{.*?\}) -->/;

export function readHandoff(file = PLAN_FILES.handoff) {
  const text = read(file);
  if (text === null) return null;
  let meta = {};
  try { meta = JSON.parse((text.match(HEADER_RE) || [])[1] || '{}'); } catch { meta = {}; }
  return { text, meta };
}

export function writeHandoff({ from = detectSide(), to = null, next = '', note = '', extra = [], checks = [] } = {}) {
  const before = readHandoff();
  const keep = carriedChecks(before).filter((i) => !checks.some((c) => c.key === i.key));
  const side = from === 'cloud' ? 'cloud' : 'local';
  const other = to || (side === 'cloud' ? 'local' : 'cloud');
  const g = gitFacts();
  const p = planSummary();
  const meta = { at: new Date().toISOString(), from: side, to: other, branch: g?.branch || null, head: g?.head || null, host: thisHost(), ...(p.exists ? { plan: { done: p.done, total: p.total, current: p.current?.id || null, currentTitle: p.current ? clean(p.current.title, 120) : '' } } : {}) };
  const nextText = clean(next, 600) || (p.current ? `Finish ${p.current.id} "${p.current.title}"${p.current.openFixes.length ? ` (open fixes: ${p.current.openFixes.map((f) => f.id).join(', ')})` : ''}.` : p.next ? `Start ${p.next.id} "${p.next.title}": node .harness/plan.mjs start` : '(not given: ask the user what is next)');
  const L = ['# Handoff', '', `<!-- harness-handoff ${JSON.stringify(meta)} -->`, `Written ${stamp()} (${utcOffset()}) by the ${side} agent, for the ${other} agent. Replaced by the next handoff (git keeps the old ones).`, '', '## Where things are', ''];
  if (g) {
    L.push(`- Branch: ${g.branch} at ${g.short}${g.upstream ? ` (${g.ahead ? `${g.ahead} commit(s) NOT pushed to ${g.upstream}` : `pushed to ${g.upstream}`}${g.behind ? `, ${g.behind} behind it` : ''})` : ' (no upstream: nothing is pushed)'}`);
    L.push(g.dirty.length ? `- Uncommitted changes (${g.dirty.length}), which the other side will NOT see until committed and pushed: ${g.dirty.slice(0, 12).join(', ')}${g.dirty.length > 12 ? ', …' : ''}` : '- Uncommitted changes: none');
  } else L.push('- Not a git repository: copy this folder by hand, the other side cannot pull it.');
  if (p.exists) {
    L.push(`- Plan: ${p.done}/${p.total} step(s) done${p.current ? `; now ${p.current.id} "${p.current.title}"` : ''}${p.next && (!p.current || p.next.id !== p.current.id) ? `; next ${p.next.id} "${p.next.title}"` : ''}`);
    if (p.openFixes.length) L.push(`- Open fixes from the user: ${p.openFixes.map((f) => `${f.id} (${f.step}) "${f.text.slice(0, 100)}"`).join('; ')}`);
    if (p.inbox.length) L.push(`- Inbox: ${p.inbox.length} note(s) not sorted yet (node .harness/plan.mjs show)`);
  } else L.push('- Plan: none yet (.harness/memory/PLAN.md)');
  for (const e of extra) L.push(`- ${e}`);
  const checkLines = renderChecks([...keep, ...checks]);
  if (checkLines.length) L.push('', ...checkLines);
  L.push('', '## Next step', '', nextText);
  if (clean(note)) L.push('', '## Notes from the last agent', '', clean(note, 2000));
  L.push('', '## Who does what', '',
    '- Cloud agent: reads, edits, tests, commits and pushes the working branch. It cannot use this person\'s own AI tool sign-ins (headless dispatch/daemon), see their screen, or read git-ignored personal files (me.md, approvals.json, .env).',
    '- Local agent: headless harness runs with the allowed AI tools, visual (screen) checks, anything that needs secrets or this machine.',
    `- Picking up: git pull, then node .harness/plan.mjs pickup (it checks that the commit above is here, then shows this note).`,
    '- Handing back: node .harness/plan.mjs handoff --next "<the next step>" --note "<what the other side must know>", commit and push it.');
  write(PLAN_FILES.handoff, L.join('\n') + '\n');
  return { meta, git: g, plan: p, next: nextText };
}

// ───────────── HANDOFF.md: checks waiting for a browser or a person (1.0.63) ─────────────
//
// A done-contract criterion that needs browser or human evidence cannot be closed by an agent without a browser (a cloud
// agent). verify lists it here, in its own marked section of HANDOFF.md, so the local agent (or the person) sees it at
// pickup. The section survives the next handoff while an item is open, so it is never lost when the other side writes its
// own handoff. Each line: "- [ ] <run>/<id> (browser|human) <criterion> — check: <how>", a hidden JSON note at its end.

const CHECKS_START = '<!-- harness-checks-start -->';
const CHECKS_END = '<!-- harness-checks-end -->';
export const CHECKS_HEADING = '## Waiting for a browser or a person';
const CHECK_LINE_RE = /^- \[( |x|X)\] (\S+\/C\d+) \((browser|human)\) (.*?)(?:\s*<!-- check (\{.*?\}) -->)?\s*$/;

/** The checks listed in a HANDOFF.md text: [{ key, run, id, evidence, text, done, meta }]. Lines it does not understand are skipped. */
export function parseHandoffChecks(text = '') {
  const a = text.indexOf(CHECKS_START); const b = text.indexOf(CHECKS_END);
  if (a < 0 || b < a) return [];
  return text.slice(a + CHECKS_START.length, b).split('\n').map((line) => {
    const m = line.trim().match(CHECK_LINE_RE);
    if (!m) return null;
    let meta = {};
    try { meta = m[5] ? JSON.parse(m[5]) : {}; } catch { meta = {}; }
    const [run, id] = [m[2].slice(0, m[2].lastIndexOf('/')), m[2].slice(m[2].lastIndexOf('/') + 1)];
    return { key: m[2], run, id, evidence: m[3], text: m[4].replace(/\s+✓ .*$/, '').trim(), done: m[1] !== ' ', meta };
  }).filter(Boolean);
}

function renderChecks(items) {
  if (!items.length) return [];
  const open = items.filter((i) => !i.done).length;
  return [CHECKS_HEADING, '', CHECKS_START,
    `${open ? `${open} done-contract check(s) an agent without a browser could not do. Open the page in a real browser (or ask the person), then mark each one: node .harness/plan.mjs checked <run>/<id> --screenshot <png> --note "<what it shows>" (a person who looked: --by "<name>", in their own terminal). A "(human)" check needs a person.` : 'All checked: the side that wrote them picks the results up with node .harness/plan.mjs pickup.'}`,
    ...items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.key} (${i.evidence}) ${clean(i.text, 400)}${i.done ? ` ✓ ${i.meta.way === 'human' ? `a person (${clean(i.meta.by, 80)}) said yes` : 'seen in a browser'}${i.meta.note ? `: ${clean(i.meta.note, 200)}` : ''}` : ''} <!-- check ${JSON.stringify(i.meta || {})} -->`),
    CHECKS_END];
}

/** Put the checks section into a handoff text: replace it, or add it before "## Next step". */
function withChecks(text, items) {
  const lines = renderChecks(items);
  const a = text.indexOf(CHECKS_START); const b = text.indexOf(CHECKS_END);
  if (a >= 0 && b > a) {
    const head = text.lastIndexOf(CHECKS_HEADING, a);
    const from = head >= 0 && head < a ? head : a;
    const rest = text.slice(b + CHECKS_END.length).replace(/^\n+/, '');
    return lines.length ? `${text.slice(0, from)}${lines.join('\n')}\n\n${rest}` : `${text.slice(0, from).replace(/\n+$/, '\n\n')}${rest}`;
  }
  if (!lines.length) return text;
  const at = text.indexOf('\n## Next step');
  return at >= 0 ? `${text.slice(0, at + 1)}${lines.join('\n')}\n\n${text.slice(at + 1)}` : `${text.replace(/\n+$/, '')}\n\n${lines.join('\n')}\n`;
}

/** Which checks a new handoff carries: every open one, and a done one only once (so the other side sees the result). */
function carriedChecks(h) {
  if (!h) return [];
  return parseHandoffChecks(h.text).filter((i) => !i.done || !i.meta.carried).map((i) => (i.done ? { ...i, meta: { ...i.meta, carried: true } } : i));
}

/**
 * verify: hand the checks of a run that this agent cannot do to the other side. A waiting handoff written here gets them
 * in place; otherwise a new handoff is written (with the open checks of the old one kept). Returns { file, added, fresh }.
 */
export function handOffChecks(items = [], { from = detectSide() } = {}) {
  const at = new Date().toISOString();
  const h = readHandoff();
  const have = h ? parseHandoffChecks(h.text) : [];
  const add = items.filter((i) => !have.some((x) => x.key === i.key && !x.done)).map((i) => ({ key: i.key, run: i.key.split('/')[0], id: i.key.split('/')[1], evidence: i.evidence, text: i.text, done: false, meta: { added: at } }));
  if (!add.length) return { file: PLAN_FILES.handoff, added: [], fresh: false };
  const ownWaiting = h && !h.meta.pickedUpAt && h.meta.host === thisHost();
  if (ownWaiting) {
    const merged = [...have.filter((x) => !add.some((a) => a.key === x.key)), ...add];
    const meta = { ...h.meta, at };
    write(PLAN_FILES.handoff, withChecks(h.text, merged).replace(HEADER_RE, `<!-- harness-handoff ${JSON.stringify(meta)} -->`));
    return { file: PLAN_FILES.handoff, added: add.map((a) => a.key), fresh: false };
  }
  writeHandoff({ from, next: `Check in a real browser what the ${from === 'cloud' ? 'cloud' : 'other'} agent could not see: the list under "${CHECKS_HEADING.slice(3)}".`, note: h ? `The earlier handoff (${h.meta.at || '?'}) is in git history.` : '', checks: add });
  return { file: PLAN_FILES.handoff, added: add.map((a) => a.key), fresh: true };
}

/** Mark one check done in HANDOFF.md (the local side saw it in a browser, or a person said yes). Returns the item. */
export function markHandoffCheck(key, { way, by = '', note = '', sha256 = '' } = {}) {
  const h = readHandoff();
  const items = h ? parseHandoffChecks(h.text) : [];
  const item = items.find((i) => i.key.toLowerCase() === String(key || '').toLowerCase());
  if (!item) fail(`No check "${key}" in .harness/memory/HANDOFF.md${items.length ? ` (it lists: ${items.map((i) => i.key).join(', ')})` : ' (it lists none)'}. git pull first if the other side just wrote it.`);
  if (item.evidence === 'human' && way !== 'human') fail(`${item.key} needs a person: a screenshot is not enough. The person who looked runs, in their own terminal: node .harness/plan.mjs checked ${item.key} --by "<name>" --note "<what they checked>"`);
  item.done = true;
  item.meta = { ...item.meta, done: new Date().toISOString(), way, ...(by ? { by: clean(by, 80) } : {}), ...(note ? { note: clean(note, 200) } : {}), ...(sha256 ? { sha256 } : {}), host: thisHost() };
  delete item.meta.carried;
  write(PLAN_FILES.handoff, withChecks(h.text, items));
  return item;
}

/** The done checks for one run (for visible.mjs to record as evidence): [{ id, way, by, at }]. */
export function doneChecksFor(runId) {
  const h = readHandoff();
  return (h ? parseHandoffChecks(h.text) : []).filter((i) => i.done && i.run === runId).map((i) => ({ id: i.id, way: i.meta.way === 'human' ? 'human' : 'screenshot', by: i.meta.by || '', at: i.meta.done || '' }));
}

/** Close the checks of a run that were done on this machine (visual attach/confirm) so the other side does not redo them. */
export function closeHandoffChecks(runId, ids = [], { way = 'screenshot', by = '', note = '' } = {}) {
  const h = readHandoff();
  if (!h) return [];
  const items = parseHandoffChecks(h.text);
  const hit = items.filter((i) => !i.done && i.run === runId && ids.includes(i.id) && (i.evidence === 'browser' || way === 'human'));
  if (!hit.length) return [];
  for (const i of hit) { i.done = true; i.meta = { ...i.meta, done: new Date().toISOString(), way, ...(by ? { by: clean(by, 80) } : {}), ...(note ? { note: clean(note, 200) } : {}), host: thisHost() }; }
  write(PLAN_FILES.handoff, withChecks(h.text, items));
  return hit.map((i) => i.key);
}

// ───────────── Freshness: HANDOFF.md / PLAN.md against git and each other (1.0.64) ─────────────
//
// A note is a claim from the moment it was written. Before an agent acts on HANDOFF.md, the harness checks it against
// newer evidence, without a model: commits made since it was written (code that changed after the note), the plan's
// state now (PLAN.md moved on), commits and files it names that this folder does not have. The rule is "newest evidence
// wins": git now, then whichever of PLAN.md and HANDOFF.md changed last, then the older note.

const HEX_RE = /(?<![\w/.-])([0-9a-f]{7,40})(?![\w/-])/g;
const PATH_RE = /`([^`\s<>*{}|]+)`/g;
const looksLikePath = (t) => !/^[a-z]+:\/\//i.test(t) && !t.startsWith('-') && !/^node\s/.test(t) && (t.includes('/') || /\.[A-Za-z0-9]{1,6}$/.test(t)) && !/^\.?\.?\/?$/.test(t) && !/\.\.\./.test(t);

/** The plan line a handoff recorded: from its header (1.0.64+) or its "- Plan: …" line (older handoffs). */
function handoffPlanClaim(h) {
  if (h.meta?.plan) return h.meta.plan;
  const m = (h.text.match(/^- Plan: (\d+)\/(\d+) step\(s\) done(?:; now (P\d+) "([^"]*)")?/m) || []);
  return m[0] ? { done: Number(m[1]), total: Number(m[2]), current: m[3] || null, currentTitle: m[4] || '' } : null;
}

/** The handoff text an agent wrote by hand or that names things (not the generated "Who does what" block or the header). */
const claimText = (text) => text.replace(HEADER_RE, '').replace(/\n## Who does what[\s\S]*$/, '').replace(/<!-- check \{.*?\} -->/g, '');

/** PLAN.md against itself (hand edits): two steps in progress, or a done step with an open fix. [{ kind, text }] */
export function planConflicts(p = (() => { try { return loadPlan(); } catch { return null; } })()) {
  const issues = [];
  if (p?.exists) {
    const inProgress = p.steps.filter((x) => x.state === '>');
    if (inProgress.length > 1) issues.push({ kind: 'plan-conflict', text: `PLAN.md has ${inProgress.length} steps in progress (${inProgress.map((x) => x.id).join(', ')}); only one can be. Ask the person which one is current, then fix PLAN.md.` });
    const doneOpen = p.steps.filter((x) => x.state === 'x' && x.fixes.some((f) => f.open));
    if (doneOpen.length) issues.push({ kind: 'plan-conflict', text: `PLAN.md marks ${doneOpen.map((x) => x.id).join(', ')} done, but ${doneOpen.length > 1 ? 'they have' : 'it has'} an open fix from the user (${doneOpen.flatMap((x) => x.fixes.filter((f) => f.open).map((f) => f.id)).join(', ')}): the step is not done until the fix is resolved.` });
  }
  return issues;
}

/**
 * Check HANDOFF.md against git and PLAN.md. Returns { issues: [{ kind, text }], now } (no handoff: no issues).
 * kinds: commits-since, plan-moved, plan-conflict, unknown-commit, missing-path, old.
 */
export function handoffFreshness({ handoff = readHandoff(), plan = null, now = Date.now() } = {}) {
  const issues = [];
  if (!handoff) return { issues: plan || fs.existsSync(PLAN_FILES.plan) ? planConflicts(plan || undefined) : [], now: null };
  const g = gitFacts();
  const meta = handoff.meta || {};
  const at = Date.parse(meta.at || '');
  // 1. code changed after the note: commits since its head that touch more than the handoff itself
  if (g && meta.head && gitOk(['cat-file', '-e', `${meta.head}^{commit}`]) && gitOk(['merge-base', '--is-ancestor', meta.head, 'HEAD'])) {
    const n = Number(git(['rev-list', '--count', `${meta.head}..HEAD`, '--', '.', ':(exclude).harness/memory/HANDOFF.md']) || 0);
    if (n > 0) {
      const last = git(['log', '-1', '--format=%h %s (%cr)', `${meta.head}..HEAD`, '--', '.', ':(exclude).harness/memory/HANDOFF.md']) || '';
      issues.push({ kind: 'commits-since', text: `${n} commit(s) changed the project after HANDOFF.md was written (newest: ${last.slice(0, 140)}). Where they differ, the code and git log win over the note: read them before acting on its next step.` });
    }
  }
  // 2. the plan moved on after the note
  const claim = handoffPlanClaim(handoff);
  const p = plan || (() => { try { return loadPlan(); } catch { return null; } })();
  if (claim && p?.exists) {
    const s = planSummary(p);
    const step = claim.current ? p.steps.find((x) => x.id === claim.current) : null;
    if (step && (step.state === 'x' || step.state === '-')) issues.push({ kind: 'plan-moved', text: `HANDOFF.md was written while ${claim.current} "${clean(claim.currentTitle || step.title, 80)}" was in progress; PLAN.md now shows it ${step.state === 'x' ? 'done' : 'dropped'}${s.current ? ` and ${s.current.id} "${clean(s.current.title, 80)}" in progress` : s.next ? `, next ${s.next.id} "${clean(s.next.title, 80)}"` : ''}. PLAN.md is newer: go by it.` });
    else if (Number.isFinite(claim.done) && s.done > claim.done && !step) issues.push({ kind: 'plan-moved', text: `HANDOFF.md says ${claim.done}/${claim.total} plan step(s) were done; PLAN.md now says ${s.done}/${s.total}. PLAN.md is newer: go by it.` });
  }
  issues.push(...planConflicts(p));
  // 3. commits and files the note names that this folder does not have
  const body = claimText(handoff.text);
  if (g) {
    const seen = new Set();
    for (const m of body.matchAll(HEX_RE)) {
      const h = m[1];
      if (seen.has(h) || !/[a-f]/.test(h) || !/\d/.test(h) || (meta.head && meta.head.startsWith(h))) continue;
      seen.add(h);
      if (!gitOk(['cat-file', '-e', `${h}^{commit}`])) issues.push({ kind: 'unknown-commit', text: `HANDOFF.md names commit ${h}, which this folder does not have: git pull (or fetch the branch it is on) before trusting what it says about it.` });
      if (seen.size > 20) break;
    }
  }
  const named = new Set();
  for (const m of body.matchAll(PATH_RE)) {
    const t = m[1].replace(/[),.:;]+$/, '').replace(/:\d+(:\d+)?$/, '');
    if (named.has(t) || !looksLikePath(t) || path.isAbsolute(t)) continue;
    named.add(t);
    let exists = false;
    try { exists = fs.existsSync(path.join(ROOT, t)); } catch { exists = true; }
    if (!exists && g && git(['ls-files', '--error-unmatch', t]) === null && git(['log', '-1', '--format=%h', '--', t])) {
      const gone = git(['log', '-1', '--format=%h (%cr)', '--diff-filter=DR', '--', t]);
      issues.push({ kind: 'missing-path', text: `HANDOFF.md names \`${t}\`, which no longer exists${gone ? ` (removed or renamed in ${gone})` : ''}: find where it went before following that line.` });
    }
    if (named.size > 40) break;
  }
  // 4. an old note nobody picked up
  if (Number.isFinite(at) && !meta.pickedUpAt && now - at > 7 * 24 * 3600 * 1000) issues.push({ kind: 'old', text: `HANDOFF.md is ${Math.round((now - at) / 86400000)} days old and was never picked up: treat it as history, and check its next step against PLAN.md and git log first.` });
  return { issues, now: g ? { branch: g.branch, short: g.short, ahead: g.ahead, behind: g.behind, upstream: g.upstream, dirty: g.dirty.length } : null };
}

/** The freshness result as report lines (empty when nothing is out of date). */
export function freshnessLines(f = handoffFreshness()) {
  if (!f.issues.length) return [];
  return ['Out of date or contradicted (newest evidence wins: git now, then the newer of PLAN.md and HANDOFF.md):', ...f.issues.map((i) => `  ! ${i.text}`),
    ...(f.now ? [`  Now, from git: branch ${f.now.branch} at ${f.now.short}${f.now.upstream ? (f.now.ahead ? `, ${f.now.ahead} commit(s) not pushed to ${f.now.upstream}` : `, pushed to ${f.now.upstream}`) + (f.now.behind ? `, ${f.now.behind} behind it` : '') : ', no upstream'}, ${f.now.dirty} uncommitted change(s).`] : [])];
}

/** Read the handoff, check that its commit is in this folder, and mark it picked up. Never changes code. */
export function pickupHandoff({ side = detectSide() } = {}) {
  const h = readHandoff();
  if (!h) fail('No handoff yet (.harness/memory/HANDOFF.md). Ask the other side to run: node .harness/plan.mjs handoff');
  const warnings = [];
  let freshness = { issues: [], now: null };
  try { freshness = handoffFreshness({ handoff: h }); } catch { /* a check never blocks a pickup */ }
  const g = gitFacts();
  if (h.meta.head && g) {
    if (!gitOk(['cat-file', '-e', `${h.meta.head}^{commit}`])) warnings.push(`This folder does not have the handoff's commit ${h.meta.head.slice(0, 9)} yet: git pull${h.meta.branch ? ` (branch ${h.meta.branch})` : ''} first.`);
    else if (!gitOk(['merge-base', '--is-ancestor', h.meta.head, 'HEAD'])) warnings.push(`Your HEAD ${g.short} does not contain the handoff's commit ${h.meta.head.slice(0, 9)}: switch to or merge ${h.meta.branch || 'that branch'} first.`);
    if (h.meta.branch && g.branch && h.meta.branch !== g.branch) warnings.push(`The handoff was written on branch ${h.meta.branch}; you are on ${g.branch}.`);
  }
  if (!warnings.length && !h.meta.pickedUpAt) {
    const meta = { ...h.meta, pickedUpAt: new Date().toISOString(), pickedUpBy: side };
    write(PLAN_FILES.handoff, h.text.replace(HEADER_RE, `<!-- harness-handoff ${JSON.stringify(meta)} -->`));
    h.meta = meta;
  }
  return { ...h, warnings, freshness };
}

const ago = (iso) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return !Number.isFinite(m) ? '' : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };

/** One or two lines for session start and status: the current step, open fixes, unsorted notes, a waiting handoff. */
export function planStatusLines() {
  const out = [];
  const p = planSummary();
  if (p.exists && p.total) {
    const parts = [p.current ? `now ${p.current.id} "${p.current.title}" (${p.current.position}/${p.total})` : p.next ? `next ${p.next.id} "${p.next.title}" (not started)` : `all ${p.total} step(s) done or dropped`];
    if (p.openFixes.length) parts.push(`${p.openFixes.length} open fix(es) from the user`);
    if (p.inbox.length) parts.push(`${p.inbox.length} note(s) to sort`);
    out.push(`Plan (.harness/memory/PLAN.md): ${parts.join(', ')} — node .harness/plan.mjs`);
  }
  const h = waitingHandoff();
  if (h) out.push(`HANDOFF.md from the ${h.meta.from || '?'} agent (${ago(h.meta.at)}) is not picked up yet: read it first with node .harness/plan.mjs pickup --check (it also runs the project check once, so you know what you were handed)`);
  try { for (const c of planConflicts()) out.push(c.text); } catch { /* never block a session */ }
  if (h) {
    try {
      const f = handoffFreshness({ handoff: h });
      if (f.issues.length) out.push(`HANDOFF.md may be out of date (${f.issues.length} sign(s): ${f.issues[0].text.slice(0, 160)}${f.issues[0].text.length > 160 ? '…' : ''}). Newest evidence wins: node .harness/plan.mjs check`);
    } catch { /* never block a session */ }
  }
  const checks = parseHandoffChecks(readHandoff()?.text || '').filter((i) => !i.done);
  if (checks.length) out.push(`HANDOFF.md: ${checks.length} check(s) wait for a browser or a person (${checks.slice(0, 4).map((i) => `${i.key} ${i.evidence}`).join(', ')}${checks.length > 4 ? ', …' : ''}). With a browser: open the page, then node .harness/plan.mjs checked <run>/<id> --screenshot <png> --note "…"`);
  return out;
}

/** The UserPromptSubmit hint: while a step is in progress, every new message is checked against it. */
/**
 * Antigravity has no prompt-submit hook; PreInvocation runs before EVERY model call. So the reminder is injected once per
 * new user message: the hook remembers a fingerprint of the last message it answered (.harness/plan-hook.tmp, git-ignored)
 * and stays silent ({}) until the person writes something new. Output: Antigravity's injectSteps JSON, or {}.
 */
export function agyPlanHook(rawInput, hint = promptHint) {
  let input = {};
  try { input = JSON.parse(String(rawInput || '{}')) || {}; } catch { input = {}; }
  const said = String(input.lastUserInput ?? '');
  const mark = crypto.createHash('sha256').update(`${input.conversationId || ''}\0${said}`).digest('hex').slice(0, 16);
  const stateFile = path.join(ROOT, '.harness', 'plan-hook.tmp');
  let last = '';
  try { last = fs.readFileSync(stateFile, 'utf8').trim(); } catch { /* first message */ }
  if (said && last === mark) return '{}';
  try { fs.writeFileSync(stateFile, `${mark}\n`); } catch { /* read-only checkout: remind every call rather than never */ }
  const h = hint();
  return h ? JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: h } }] }) : '{}';
}

export function promptHint() {
  const p = planSummary();
  const lines = [];
  if (p.current) lines.push(`[Plan] You are on ${p.current.id} "${p.current.title}" (step ${p.current.position} of ${p.total}). If this message changes that step, capture it first: node .harness/plan.mjs note --fix "<their words>". If it is a new idea, node .harness/plan.mjs note --idea "<their words>". Then carry on with ${p.current.id}; do not drop it unless the user says so.`);
  const h = waitingHandoff();
  if (h) lines.push(`[Plan] HANDOFF.md from the ${h.meta.from || '?'} agent is not picked up yet: node .harness/plan.mjs pickup --check before you change anything.`);
  return lines.join('\n');
}
