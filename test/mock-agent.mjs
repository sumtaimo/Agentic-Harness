#!/usr/bin/env node
// A fake AI engine for tests. Reads the prompt from stdin and follows simple commands
// found in it, so harness logic can be tested without calling a real (paid) AI.
//   WRITE <file> <text>        always write the file
//   FIX <file> <text>          write the file only if the prompt contains a previous verifier error
//   FAIL                       exit 1
//   SLEEP <ms>                 wait (to prove workers run in parallel)
//   SAY <text> / DENY <file>   (stream mode) an assistant message / a permission denial
// With argument FMT=stream it prints Claude-style stream-json events instead of one JSON result.
// It also saves the full prompt it received to .mock-prompts/<worker-id>.txt
import fs from 'node:fs';
import path from 'node:path';
// Run from a harness worktree? Log at the real project root so tests can find the files.
const wtMarker = `${path.sep}.harness${path.sep}worktrees${path.sep}`;
const projectRoot = process.cwd().includes(wtMarker) ? process.cwd().split(wtMarker)[0] : process.cwd();
const MP = path.join(projectRoot, '.mock-prompts');

let prompt = '';
for await (const chunk of process.stdin) prompt += chunk;
const id = process.env.HARNESS_WORKER_ID || 'unknown';
fs.mkdirSync(MP, { recursive: true });
fs.writeFileSync(path.join(MP, `${id}.txt`), prompt);

fs.writeFileSync(path.join(MP, `${id}.args.json`), JSON.stringify(process.argv.slice(2)));
fs.writeFileSync(path.join(MP, `${id}.env.json`), JSON.stringify({
  cwd: process.cwd(),
  HARNESS_WORKER: process.env.HARNESS_WORKER || null,
  HARNESS_WORKER_ID: process.env.HARNESS_WORKER_ID || null,
  HARNESS_WORKER_READONLY: process.env.HARNESS_WORKER_READONLY || null,
  HARNESS_WORKER_FILES: process.env.HARNESS_WORKER_FILES || null,
  HARNESS_WORKER_NO_TESTS: process.env.HARNESS_WORKER_NO_TESTS || null
}));
fs.appendFileSync(path.join(MP, 'timeline.txt'), `${Date.now()} start ${id}\n`);

// Cost the mock reports: planners (orchestrator / lead / PO / planner) read PLANCOST=0.04 anywhere in their prompt;
// a worker reads MOCKCOST=0.04 only from ITS OWN task instructions (so it cannot leak into the planners' prompts).
const mockCost = Number((prompt.match(/PLANCOST=([\d.]+)/) || [])[1] || 0);
const workerCost = Number(((prompt.split('[TASK INSTRUCTIONS]:')[1] || '').match(/MOCKCOST=([\d.]+)/) || [])[1] || 0);

// ORCHESTRATOR mode (hierarchy level 1): echo back "ORCH_JSON {...}" from the goal (one line).
if (prompt.startsWith('[HARNESS ORCHESTRATOR]')) {
  fs.appendFileSync(path.join(MP, 'orch-calls.txt'), `${process.argv.slice(2).join(' ')}\n`);
  const plan = (prompt.match(/ORCH_JSON (\{.*\})/) || [])[1] || 'not json';
  console.log(JSON.stringify({ type: 'result', is_error: false, result: plan, total_cost_usd: mockCost }));
  process.exit(0);
}

// LEAD mode (hierarchy level 2): echo back "LEAD_JSON {...}" found in ITS OWN assignment (not the overall goal).
if (prompt.startsWith('[HARNESS LEAD ')) {
  fs.appendFileSync(path.join(MP, 'lead-calls.txt'), `${id} ${process.argv.slice(2).join(' ')}\n`);
  const own = prompt.split('[YOUR ASSIGNED FILES]')[0].split(/\[ASSIGNMENT from [^\]]*\]:/)[1] || '';
  const plan = (own.match(/LEAD_JSON (\{.*\})/) || [])[1] || 'not json';
  console.log(JSON.stringify({ type: 'result', is_error: false, result: plan, total_cost_usd: mockCost }));
  process.exit(0);
}

// HUNTER mode: echo back "HUNT_JSON {...}" from the hunt focus (one line).
if (prompt.startsWith('[HARNESS HUNTER]')) {
  fs.appendFileSync(path.join(MP, 'hunt-calls.txt'), `${process.argv.slice(2).join(' ')}\n`);
  fs.writeFileSync(path.join(MP, 'hunter.txt'), prompt);
  const file = (prompt.match(/HUNT_FILE=(\S+)/) || [])[1];
  const plan = file ? fs.readFileSync(file, 'utf8') : (prompt.match(/HUNT_JSON (\{.*\})/) || [])[1] || 'not json';
  console.log(JSON.stringify({ type: 'result', is_error: false, result: plan, total_cost_usd: mockCost }));
  process.exit(0);
}

// Planner modes also report which installed skill folders their working folder can read (a skill pointer says "read .claude/skills/<name>/SKILL.md").
if (/^\[HARNESS (FEATURE_BA|HUNTER|PO_ARCHITECT)\]/.test(prompt)) {
  try { fs.writeFileSync(path.join(MP, 'cwd-skills.txt'), fs.readdirSync(path.join(process.cwd(), '.claude', 'skills')).sort().join(',')); } catch { fs.writeFileSync(path.join(MP, 'cwd-skills.txt'), '(none)'); }
}

// FEATURE_BA mode: echo back "FEATURE_JSON {...}" from the owner goal (one line).
if (prompt.startsWith('[HARNESS FEATURE_BA]')) {
  fs.appendFileSync(path.join(MP, 'feature-calls.txt'), `${process.argv.slice(2).join(' ')}\n`);
  fs.writeFileSync(path.join(MP, 'feature-ba.txt'), prompt);
  const plan = (prompt.match(/FEATURE_JSON (\{.*\})/) || [])[1] || 'not json';
  console.log(JSON.stringify({ type: 'result', is_error: false, result: plan, total_cost_usd: mockCost }));
  process.exit(0);
}

// PO_ARCHITECT mode: echo back the task list embedded in charter.md as "PO_JSON {...}" (one line).
if (prompt.startsWith('[HARNESS PO_ARCHITECT]')) {
  fs.appendFileSync(path.join(MP, 'po-calls.txt'), `${process.argv.slice(2).join(' ')}\n`);
  fs.writeFileSync(path.join(MP, 'po.txt'), prompt);
  const plan = (prompt.match(/PO_JSON (\{.*\})/) || [])[1] || 'not json';
  console.log(JSON.stringify({ type: 'result', is_error: false, result: plan, total_cost_usd: mockCost }));
  process.exit(0);
}

// JUDGE mode (headless reviewer gate): APPROVE by default; "JUDGE_BLOCK_CYCLES=N" anywhere in the task blocks cycles 1..N
// with a high finding; "JUDGE_GARBAGE" answers without a verdict (the controller must fail closed).
if (prompt.startsWith('[HARNESS JUDGE]')) {
  fs.appendFileSync(path.join(MP, 'judge-calls.txt'), `${process.argv.slice(2).join(' ')}\n`);
  fs.writeFileSync(path.join(MP, 'judge.txt'), prompt);
  const cycle = Number((prompt.match(/Cycle: (\d+)/) || [])[1] || 1);
  const blockUpTo = Number((prompt.match(/JUDGE_BLOCK_CYCLES=(\d+)/) || [])[1] || 0);
  const scores = { correctness: 5, acceptance: 5, tests: 5, rootCause: 5, safety: 5, intentFit: 5, states: 'n/a', craft: 4 };
  const doneVsGood = { intent: 'do what the mock task asked', weak: ['mock judge: nothing weak found; checked the changed files only'] };
  const verdict = cycle <= blockUpTo
    ? { verdict: 'NEEDS_FIX', scores: { ...scores, correctness: 2 }, doneVsGood, findings: [{ severity: 'high', file: 'src/x.js', line: 1, issue: 'mock judge: wrong behavior', fix: 'apply the FIX line' }], summary: 'needs a fix' }
    : { verdict: 'APPROVE', scores, doneVsGood, findings: [], summary: 'mock judge approves' };
  const text = prompt.includes('JUDGE_GARBAGE') ? 'Looks fine to me.' : `Reviewed.\n\`\`\`json\n${JSON.stringify(verdict)}\n\`\`\``;
  console.log(JSON.stringify({ type: 'result', is_error: false, result: text, total_cost_usd: mockCost }));
  process.exit(0);
}

// ADVISOR mode (stronger-model advice after the same failure twice): a fixed piece of advice, the prompt saved.
if (prompt.startsWith('[HARNESS ADVISOR]')) {
  fs.appendFileSync(path.join(MP, 'advisor-calls.txt'), `${process.argv.slice(2).join(' ')}\n`);
  fs.writeFileSync(path.join(MP, 'advisor.txt'), prompt);
  console.log(JSON.stringify({ type: 'result', is_error: false, result: 'MOCK ADVICE: the import path is wrong; fix src/calc.js line 8 instead of retrying the same edit.', total_cost_usd: 0 }));
  process.exit(0);
}

// Planner mode: echo back the plan embedded in the goal as "PLAN_JSON {...}" (one line).
if (prompt.startsWith('[HARNESS PLANNER]')) {
  fs.appendFileSync(path.join(MP, 'planner-calls.txt'), `${process.argv.slice(2).join(' ')}\n`);
  fs.writeFileSync(path.join(MP, 'planner.txt'), prompt);
  const plan = (prompt.match(/PLAN_JSON (\{.*\})/) || [])[1] || 'not json';
  console.log(JSON.stringify({ type: 'result', is_error: false, result: 'Here is the plan:\n```json\n' + plan + '\n```', total_cost_usd: mockCost }));
  process.exit(0);
}

const task = prompt.split('[TASK INSTRUCTIONS]:')[1] || '';
const hasError = prompt.includes('[PREVIOUS VERIFIER ERROR TO FIX]');
const stream = process.argv.includes('FMT=stream'); // like claude --output-format stream-json
const emit = (o) => stream && console.log(JSON.stringify(o));
emit({ type: 'system', subtype: 'init', model: 'mock-model' });
const denials = [];
for (const line of task.split('\n')) {
  const [cmd, file, ...rest] = line.trim().split(' ');
  if (cmd === 'FAIL') { console.error('mock agent asked to fail'); process.exit(1); }
  if (cmd === 'SLEEP') await new Promise((r) => setTimeout(r, Number(file)));
  if (cmd === 'SAY') emit({ type: 'assistant', message: { content: [{ type: 'text', text: [file, ...rest].join(' ') }] } });
  if (cmd === 'DENY') denials.push({ tool_name: 'Write', tool_input: { file_path: path.resolve(file) } });
  if (cmd === 'WRITE' || (cmd === 'FIX' && hasError)) {
    emit({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: path.resolve(file) } }] } });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, rest.join(' '));
  }
}
fs.appendFileSync(path.join(MP, 'timeline.txt'), `${Date.now()} end ${id}\n`);
const result = { type: 'result', is_error: false, result: `mock ${id} done`, duration_ms: 42, permission_denials: denials, total_cost_usd: workerCost };
console.log(JSON.stringify(result));
