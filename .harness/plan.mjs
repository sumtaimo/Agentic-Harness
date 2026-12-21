#!/usr/bin/env node
/**
 * .harness/plan.mjs — the Markdown workflow for you and your editor AI (files in .harness/memory/, plain Markdown):
 *   PLAN.md     the steps, worked in order, one at a time; fixes the user gave during a step sit under it
 *   ROADMAP.md  ideas for later (not in the plan until promoted)
 *   HANDOFF.md  where the work stands, for the next agent (cloud <-> local, or another editor)
 *
 *   node .harness/plan.mjs                         show the plan (current step, open fixes, inbox)   [--json]
 *   node .harness/plan.mjs add "<step>" [--after P2]   add a step (at the end, or after P2)
 *   node .harness/plan.mjs start [P3]              start the next open step (or P3); only one at a time
 *   node .harness/plan.mjs done [P2] [--no-next]   finish the current step (refused while it has open fixes); starts the next
 *   node .harness/plan.mjs drop P3 ["why"]         drop a step without doing it
 *   node .harness/plan.mjs note "<what the user said>" [--fix | --idea]
 *                                                  capture a message that came while you were busy:
 *                                                  --fix  = changes the current step (it must be resolved before done)
 *                                                  --idea = for later (ROADMAP.md); neither = guessed, unclear goes to the inbox
 *   node .harness/plan.mjs resolve N3 --how "<what you changed>"   close a fix
 *   node .harness/plan.mjs move N4 fix|idea|step   sort an inbox note
 *   node .harness/plan.mjs roadmap                 show the ideas;  promote R2 = make idea R2 the plan's last step
 *   node .harness/plan.mjs to-backlog P3 [--files a,b] [--check "npm test"] [--role DEV_ENGINEER]
 *                                                  hand a step to the harness backlog (READY) so autopilot runs it
 *   node .harness/plan.mjs handoff [--next "…"] [--note "…"] [--from cloud|local]   write HANDOFF.md (then commit + push it)
 *   node .harness/plan.mjs pickup [--check]        read HANDOFF.md, check its commit is here, mark it picked up;
 *                                                  --check also runs the project's check once, before any new work
 *   node .harness/plan.mjs check                   is HANDOFF.md out of date? (commits since, plan moved on, commits/files it names
 *                                                  that are gone; newest evidence wins)   [--json]
 *   node .harness/plan.mjs checked <run>/<id> --screenshot <png> --note "<what it shows>"
 *                                                  a check HANDOFF.md waits on, seen in a real browser (done-contract evidence)
 *   node .harness/plan.mjs checked <run>/<id> --by "<name>" [--note "…"]   a person looked and said yes (their own terminal)
 *   node .harness/plan.mjs hook                    (Claude Code UserPromptSubmit hook) reminds the AI of the current step
 *   node .harness/plan.mjs hook --agy              (Antigravity PreInvocation hook) the same reminder, once per new user message
 *   node .harness/plan.mjs simple prompt "<goal in plain words>"   simple mode: print the analyst's prompt (read-only agent)
 *   node .harness/plan.mjs simple add --from <file>  add the analyst's plain-language steps (JSON) to PLAN.md
 *
 * Nothing here runs an AI, commits or pushes. Harness workers may only read (show, roadmap).
 */
import { helpIfAsked, plainUserFileErrors } from './lib/common.mjs';

const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith('--') ? argv[0] : 'show';

if (cmd === 'hook') { // must be fast and must never block or fail a prompt
  const agy = argv.includes('--agy');
  let out = agy ? '{}' : '';
  try {
    if (process.env.HARNESS_WORKER !== '1') {
      const { promptHint, agyPlanHook } = await import('./lib/plan.mjs');
      if (agy) out = agyPlanHook(await readStdin(), promptHint);
      else out = promptHint();
    }
  } catch { /* a hook never fails the prompt */ }
  if (out) console.log(out);
  process.exit(0);
}

/** The hook's JSON input (Antigravity sends one object on stdin); '' when nothing comes within a second. */
async function readStdin() {
  if (process.stdin.isTTY) return '';
  return new Promise((resolve) => {
    let data = '';
    const done = () => resolve(data);
    const t = setTimeout(done, 1000);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => { data += c; if (data.length > 1024 * 1024) { clearTimeout(t); done(); } });
    process.stdin.on('end', () => { clearTimeout(t); done(); });
    process.stdin.on('error', () => { clearTimeout(t); done(); });
  });
}

helpIfAsked(import.meta.url);
plainUserFileErrors();
const P = await import('./lib/plan.mjs');

const rest = argv.slice(cmd === argv[0] ? 1 : 0);
const VALUE_FLAGS = ['--after', '--how', '--next', '--note', '--from', '--to', '--files', '--check', '--role', '--screenshot', '--by'];
const has = (f) => rest.includes(f);
const val = (f) => { const i = rest.indexOf(f); return i > -1 && rest[i + 1] !== undefined && !rest[i + 1].startsWith('--') ? rest[i + 1] : undefined; };
const positional = (() => { const out = []; for (let i = 0; i < rest.length; i++) { if (rest[i].startsWith('--')) { if (VALUE_FLAGS.includes(rest[i])) i++; continue; } out.push(rest[i]); } return out; })();
const READ_ONLY = ['show', 'list', 'roadmap', 'ideas'];
if (process.env.HARNESS_WORKER === '1' && !READ_ONLY.includes(cmd)) { console.error('Harness workers may only read the plan (show / roadmap).'); process.exit(2); }

function show() {
  const plan = P.loadPlan();
  const s = P.planSummary(plan);
  if (has('--json')) { console.log(JSON.stringify({ ...s, roadmap: P.readRoadmap().ideas.filter((x) => x.state === ' ').map((x) => ({ id: x.id, text: x.text })) }, null, 2)); return; }
  if (!plan.exists) { console.log('No plan yet. Start one: node .harness/plan.mjs add "<first step>"   (file: .harness/memory/PLAN.md)'); return; }
  const mark = { ' ': '○', '>': '▶', x: '✓', '-': '–' };
  console.log(`Plan: ${s.done}/${s.total} done${s.current ? `, now ${s.current.id}` : ''}  (.harness/memory/PLAN.md)`);
  for (const st of plan.steps) {
    console.log(`  ${mark[st.state] || '?'} ${st.id} ${st.title}`);
    for (const f of st.fixes) console.log(`      ${f.open ? '! open fix' : '  fixed'} ${f.id}: ${f.text}${f.how ? ` (done: ${f.how})` : ''}`);
  }
  if (plan.inbox.length) { console.log(`Inbox (${plan.inbox.length}, sort each: plan.mjs move <id> fix|idea|step):`); for (const x of plan.inbox) console.log(`  ? ${x.id}: ${x.text}`); }
  const open = P.readRoadmap().ideas.filter((x) => x.state === ' ').length;
  if (open) console.log(`Roadmap: ${open} idea(s) for later (node .harness/plan.mjs roadmap)`);
  if (!s.current && s.next) console.log(`Next: node .harness/plan.mjs start   (${s.next.id} "${s.next.title}")`);
}

try {
  switch (cmd) {
    case 'show': case 'list': show(); break;
    case 'add': { const st = P.addStep(positional.join(' '), { after: val('--after') }); console.log(`Added ${st.id}: ${st.title}`); break; }
    case 'start': { const st = P.startStep(positional[0]); console.log(`Started ${st.id}: ${st.title}`); break; }
    case 'done': {
      const r = P.finishStep(positional[0], { next: !has('--no-next') });
      console.log(`Done ${r.done.id}: ${r.done.title}`);
      console.log(r.started ? `Started ${r.started.id}: ${r.started.title}` : 'No open step left in the plan.');
      if (r.inbox) console.log(`The inbox has ${r.inbox} note(s): sort them before you go on (node .harness/plan.mjs show).`);
      break;
    }
    case 'drop': { if (!positional[0]) throw Object.assign(new Error('Usage: node .harness/plan.mjs drop P3 ["why"]'), { code: 'HARNESS_PLAN' }); const st = P.dropStep(positional[0], positional.slice(1).join(' ')); console.log(`Dropped ${st.id}.`); break; }
    case 'note': case 'capture': {
      const kind = has('--fix') ? 'fix' : has('--idea') ? 'idea' : has('--inbox') ? 'inbox' : 'auto';
      const r = P.captureNote(positional.join(' '), kind);
      const guess = r.guessed ? ' (guessed from the wording; move it if wrong: plan.mjs move ' + r.id + ' fix|idea|step)' : '';
      console.log(r.kind === 'fix' ? `Captured ${r.id} as a fix on ${r.step}: it must be resolved before ${r.step} is done${guess}.`
        : r.kind === 'idea' ? `Captured ${r.id} in ROADMAP.md for later${r.guessed ? ' (guessed from the wording)' : ''}. The current step goes on.`
          : `Captured ${r.id} in the plan's inbox: sort it at the next step boundary (plan.mjs move ${r.id} fix|idea|step).`);
      break;
    }
    case 'resolve': { if (!positional[0]) throw Object.assign(new Error('Usage: node .harness/plan.mjs resolve N3 --how "<what you changed>"'), { code: 'HARNESS_PLAN' }); const r = P.resolveFix(positional[0], val('--how') || positional.slice(1).join(' ')); console.log(`Resolved ${r.fix.id} on ${r.step}.`); break; }
    case 'move': { const r = P.moveNote(positional[0], String(positional[1] || '').toLowerCase()); console.log(`Moved ${r.id} → ${r.to === 'idea' ? `ROADMAP.md as ${r.where}` : r.to === 'fix' ? `a fix on ${r.where}` : `plan step ${r.where}`}.`); break; }
    case 'roadmap': case 'ideas': {
      const r = P.readRoadmap();
      if (!r.ideas.length) { console.log('No ideas yet (node .harness/plan.mjs note --idea "<idea>").'); break; }
      for (const x of r.ideas) console.log(`  ${x.state === 'x' ? '✓' : x.state === '-' ? '–' : '○'} ${x.id} ${x.text}${x.step ? ` → ${x.step}` : ''}`);
      break;
    }
    case 'simple': {
      const S = await import('./lib/simple.mjs');
      const sub = positional[0];
      if (sub === 'prompt') {
        const goal = positional.slice(1).join(' ').trim();
        if (!goal) throw Object.assign(new Error('Usage: node .harness/plan.mjs simple prompt "<goal in plain words>"'), { code: 'HARNESS_PLAN' });
        const { readMe } = await import('./lib/common.mjs');
        const fs = (await import('node:fs')).default;
        const language = readMe().fields.find((f) => f.key === 'language i want answers in')?.value || '';
        const foundation = ['product.md', 'domain.md', 'brand.md'].map((f) => `docs/foundation/${f}`).filter((f) => fs.existsSync(f));
        console.log(S.simplePrompt(goal, { language, foundation }));
        break;
      }
      if (sub === 'add') {
        const from = val('--from');
        if (!from) throw Object.assign(new Error('Usage: node .harness/plan.mjs simple add --from <file with the analyst\'s JSON reply>'), { code: 'HARNESS_PLAN' });
        const fs = (await import('node:fs')).default;
        let raw; try { raw = fs.readFileSync(from, 'utf8'); } catch { throw Object.assign(new Error(`Cannot read ${from}.`), { code: 'HARNESS_PLAN' }); }
        const sp = S.parseSimplePlan(raw);
        const added = sp.steps.map((st) => P.addStep(S.stepTitle(st)));
        console.log(`Added ${added.length} plain step(s) to PLAN.md${sp.goal ? ` for: ${sp.goal}` : ''}:`);
        for (const a of added) console.log(`  ○ ${a.id} ${a.title}`);
        for (const w of sp.warnings) console.log(`  ! ${w}`);
        if (sp.questions.length) {
          console.log('Decisions for the person (my pick is marked; nothing starts until they answer):');
          sp.questions.forEach((q, i) => { console.log(`  ? ${i + 1}. ${q.question}`); q.options.forEach((o, j) => console.log(`      ${j + 1}. ${o}${j + 1 === q.pick ? '  ← my pick' : ''}`)); if (q.why) console.log(`      Why: ${q.why}`); });
        }
        console.log('Next: show the person these steps in plain words and ask them to confirm; then work them one at a time (plan.mjs start), each through the normal checked run.');
        break;
      }
      throw Object.assign(new Error('Usage: node .harness/plan.mjs simple prompt "<goal>" | simple add --from <file>'), { code: 'HARNESS_PLAN' });
    }
    case 'promote': { const r = P.promoteIdea(positional[0]); console.log(`${r.idea.id} is now plan step ${r.step.id}: ${r.step.title}`); break; }
    case 'to-backlog': {
      const plan = P.loadPlan();
      const st = plan.steps.find((s) => s.id.toUpperCase() === String(positional[0] || '').toUpperCase());
      if (!st) throw Object.assign(new Error('Usage: node .harness/plan.mjs to-backlog P3 [--files a,b] [--check "npm test"]'), { code: 'HARNESS_PLAN' });
      const { readBacklog, writeBacklog } = await import('./lib/governance.mjs');
      const b = readBacklog();
      const item = { id: `B-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 5)}`, title: st.title, goal: [st.title, ...st.fixes.map((f) => `User correction: ${f.text}`)].join('\n'), priority: 5, status: 'READY', source: 'plan', planStep: st.id, createdAt: new Date().toISOString() };
      const files = String(val('--files') || '').split(',').map((s) => s.trim()).filter(Boolean);
      if (files.length) item.targetFiles = files;
      if (val('--check')) item.verifyCmd = val('--check');
      if (val('--role')) item.role = val('--role').toUpperCase();
      b.tasks.push(item); writeBacklog(b);
      console.log(`Added ${item.id} [READY] ${item.title} (from ${st.id}). Autopilot runs it: /harness:auto or node .harness/daemon.mjs --tick`);
      break;
    }
    case 'handoff': {
      const from = val('--from');
      if (from && !['cloud', 'local'].includes(from)) throw Object.assign(new Error('--from is cloud or local'), { code: 'HARNESS_PLAN' });
      const r = P.writeHandoff({ from: from || undefined, next: val('--next'), note: val('--note') });
      console.log(`Wrote .harness/memory/HANDOFF.md (${r.meta.from} → ${r.meta.to}). Next step: ${r.next}`);
      if (r.git?.dirty.length) console.log(`! ${r.git.dirty.length} uncommitted change(s): the other side will not see them until you commit and push.`);
      console.log('Commit and push it so the other side gets it, e.g.: git add .harness/memory/ && git commit -m "Handoff" && git push');
      break;
    }
    case 'pickup': {
      const r = P.pickupHandoff();
      for (const w of r.warnings) console.log(`! ${w}`);
      const fl = P.freshnessLines(r.freshness);
      if (fl.length) console.log(`${fl.join('\n')}\n`);
      console.log(r.text.replace(/<!-- harness-handoff .*? -->\n?/, '').replace(/<!-- harness-checks-(start|end) -->\n?/g, '').replace(/ <!-- check \{.*?\} -->/g, '').trimEnd());
      if (!r.warnings.length) console.log(`\n(picked up${r.meta.pickedUpBy ? ` by the ${r.meta.pickedUpBy} agent` : ''}; the next session will not be reminded)`);
      // 1.0.67: start from a known state. A check that is already red before you change anything is the other side's
      // news, not your bug (Anthropic's long-running harness runs a basic test at the start of every session).
      const { detectVerifyCmd, loadConfig, ROOT } = await import('./lib/common.mjs');
      let cfg = {}; try { cfg = loadConfig(); } catch { cfg = {}; }
      const det = detectVerifyCmd(ROOT, cfg);
      if (!det?.real) console.log('\nNo project check was found (no test script or test files), so nothing can show whether the code works right now.');
      else if (!has('--check')) console.log(`\nBefore new work, run the project's check once (${det.cmd}): node .harness/plan.mjs pickup --check. If it is already red, that is what you were handed, not something you broke.`);
      else {
        const { spawnSync } = await import('node:child_process');
        const t0 = Date.now();
        const c = spawnSync(det.cmd, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: cfg.verifyTimeoutMs || 600000, maxBuffer: 32 * 1024 * 1024 });
        const outText = `${c.stdout || ''}${c.stderr || ''}`.trim();
        if (c.status === 0) console.log(`\nCheck before new work: PASS (${det.cmd}, ${Math.round((Date.now() - t0) / 1000)} s). You start from working code.`);
        else {
          console.log(`\nCheck before new work: FAIL (exit ${c.status ?? 'timeout'}, ${det.cmd}). It was red before you changed anything: tell the person, and fix it (or ask the other side) before starting the next step.\n${outText.split('\n').slice(-15).join('\n')}`);
          process.exitCode = 3;
        }
      }
      break;
    }
    case 'check': case 'fresh': {
      const h = P.readHandoff();
      const f = P.handoffFreshness({ handoff: h });
      if (!h && !has('--json')) { console.log(f.issues.length ? P.freshnessLines(f).join('\n') : 'No HANDOFF.md yet, and PLAN.md agrees with itself.'); break; }
      if (has('--json')) { console.log(JSON.stringify(f, null, 2)); break; }
      const fl = P.freshnessLines(f);
      console.log(fl.length ? fl.join('\n') : `HANDOFF.md (${h.meta.at || 'no date'}) agrees with git and PLAN.md: no newer commits, plan step or missing commit/file found.`);
      break;
    }
    case 'checked': {
      const key = positional[0];
      const usage = 'Usage: node .harness/plan.mjs checked <run>/<id> --screenshot <png> --note "<what it shows>"   (seen in a browser)\n   or: node .harness/plan.mjs checked <run>/<id> --by "<name>" [--note "<what they checked>"]   (a person looked; in their own terminal)';
      if (!key || !key.includes('/')) throw Object.assign(new Error(usage), { code: 'HARNESS_PLAN' });
      const note = String(val('--note') || '').replace(/\s+/g, ' ').trim();
      const by = String(val('--by') || '').replace(/\s+/g, ' ').trim();
      const shot = val('--screenshot');
      const G = await import('./lib/guard.mjs');
      const { ROOT } = await import('./lib/common.mjs');
      if (by) {
        if (by.length < 2) throw Object.assign(new Error(usage), { code: 'HARNESS_PLAN' });
        const origin = G.checkHumanApprovalOrigin({ root: ROOT, actionRule: 'Bash(node .harness/plan.mjs checked:*)', commandHint: `node .harness/plan.mjs checked ${key} --by "<their name>" --note "<what they checked>"` });
        if (!origin.ok) throw Object.assign(new Error(origin.reason), { code: 'HARNESS_PLAN' });
        const it = P.markHandoffCheck(key, { way: 'human', by, note });
        console.log(`Checked ${it.key}: ${by} looked and said yes. Commit and push .harness/memory/HANDOFF.md so the other side sees it.`);
        break;
      }
      if (!shot || note.length < 10) throw Object.assign(new Error(usage), { code: 'HARNESS_PLAN' });
      const item = P.parseHandoffChecks(P.readHandoff()?.text || '').find((i) => i.key.toLowerCase() === key.toLowerCase());
      const since = Date.parse(item?.meta?.added || '') || 0;
      const ev = G.checkVisualEvidence((await import('node:path')).resolve(shot), { since });
      if (!ev.ok) throw Object.assign(new Error(`Screenshot refused (nothing recorded): ${ev.reason}`), { code: 'HARNESS_PLAN' });
      const it = P.markHandoffCheck(key, { way: 'screenshot', note, sha256: ev.sha256 });
      console.log(`Checked ${it.key}: seen in a browser ("${note.slice(0, 120)}"). Commit and push .harness/memory/HANDOFF.md so the other side sees it.`);
      break;
    }
    default: console.error(`Unknown command "${cmd}". See: node .harness/plan.mjs --help`); process.exit(1);
  }
} catch (e) {
  if (e && e.code === 'HARNESS_PLAN') { console.error(e.message); process.exit(1); }
  throw e;
}
