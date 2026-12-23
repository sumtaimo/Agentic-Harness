#!/usr/bin/env node
/**
 * .harness/visible.mjs — the controller's side of the EDITOR workflow, where the agents are visible:
 *
 *   human ──► controller ──► orchestrator (your editor session) ──► named agents (lead-dev, lead-qa, …) ──► verify ──► report ──► human
 *
 * The controller holds the task, the charter, the backlog and the team, and enforces the rules deterministically:
 * it briefs the orchestrator, validates the delegation BEFORE any agent starts, then (after the agents finish) checks
 * that every changed file belongs to an assigned lead, reverts anything outside, runs the real check, and writes
 * the report for the human. The orchestrator and the agents only do the thinking and the work.
 *
 *   node .harness/visible.mjs brief  --goal "<what to build>" [--files "src/,docs/"] [--check "<cmd>"] [--bugfix] [--editor <name>] [--plain] [--strictness standard|strict] [--check-first]
 *   node .harness/visible.mjs brief  --next [--auto-session <id>] [--editor <name>]   take the highest-priority READY backlog item
 *   node .harness/visible.mjs quick  --goal "<small change>" --files "a,b" [--lead <id>] [--check "<cmd>"] [--editor <name>]
 *                                    brief + assign in ONE step for a small 1-3 file change (one lead; same scope, charter and verify rules)
 *   node .harness/visible.mjs contract <run> --prompt [--plain]       the reviewer's prompt for the done contract (before assign)
 *   node .harness/visible.mjs contract <run> ('<json>' | --file <reply.json> | --stdin)   save the done contract the reviewer wrote
 *   node .harness/visible.mjs assign <run> ('<delegation json>' | --file <plan.json> | --stdin) [--editor <name>]   validate delegation, print each agent's prompt
 *   node .harness/visible.mjs verify <run> [--reports '<json {lead: "one-line report"}>' | --reports-file <path> | --stdin] [--screenshot <png>[,<png>] --note "<what it shows>"]
 *   node .harness/visible.mjs judge  <run> --agent reviewer|security [--lens tests|performance] (--verdict '<json or report>' | --file <path> | --stdin)   LLM judge gate after PASSED
 *   node .harness/visible.mjs judge  <run> --prompt [--agent security | --lens tests|performance]   the ready-made judge prompt
 *   node .harness/visible.mjs visual attach  <run> --screenshot <png>[,<png>] --note "<what it shows>"   visual gate (UI changed): attach screenshot evidence
 *   node .harness/visible.mjs visual confirm <run> --by "<name>" [--note "…"]   visual gate: a human looked and said yes (Claude Code asks the human)
 *   node .harness/visible.mjs visual reject  <run> --reason "<what is wrong>"     visual gate: not good enough (REVIEW_BLOCKED, fix, verify again)
 *   node .harness/visible.mjs handoff [run] [--prompt] [--json]      inspect an unfinished run & print a continuation prompt/command
 *   node .harness/visible.mjs rollback <run>                          restore every file to how it was before the run
 *   node .harness/visible.mjs propose <auto-session> '<tasks json>'   (autonomous mode) add READY tasks to the backlog
 *   node .harness/visible.mjs status | report <run>
 *
 * JSON on Windows PowerShell 5.1: it strips the double quotes from a JSON argument, so save the JSON to a file and pass
 * --file (best: keeps non-English text intact) or pipe it with --stdin. Keep the file inside .harness/ (for example
 * .harness/visible/<run>/plan.json): a new file elsewhere in the project counts as an out-of-scope change at verify.
 *   node .harness/visible.mjs assign <run> --file .harness/visible/<run>/plan.json
 * A file saved by PowerShell (UTF-8 with BOM, or UTF-16 from Out-File) is read correctly.
 *
 * Exit codes: 0 ok · 1 error/rejected · 2 escalated to the human · 3 auto budget used · 4 paused (unfinished/failed run)
 *             5 charter objectives not filled · 6 nothing READY · 7 daily usage cap reached
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROOT, FILES, ensureDirs, loadConfig, readJsonSafe, atomicWriteJson, listProjectFiles, detectVerifyCmd, buildRepoMap, memoryContext, recordSession, remember, normalizeTarget, clipErrorTrace, diagnoseVerifyFailure, formatDiagnosis, helpIfAsked, decodeText, suggestSubprojectChecks, pendingCostReasons, aiUsageSince, usageTodayLine } from './lib/common.mjs';
import { plainUserFileErrors, readMe } from './lib/common.mjs';
plainUserFileErrors(); // a hand-edited JSON file with a typo gets one clear message, not a stack trace
helpIfAsked(import.meta.url);
import { adviseTeam, adviseAfterVerify, formatAdvice } from './lib/advisor.mjs';
import { isPlainPerson } from './lib/simple.mjs';
import { reviewRules } from './lib/review-rules.mjs';
import { canaryWord, canaryInstruction, missingCanaries, workerCanaryOn, canaryNote } from './lib/canary.mjs';
import { resolveStrictness, strictnessRules, STRICTNESS_SUMMARY, contractPrompt, parseContract, formatContract, contractForLead, checkContractAnswer, traceContract, CONTRACT_VERDICT_FORMAT, evidenceNeeds, evidenceLines, evidenceMissing, browserAvailability, testsNaming } from './lib/contract.mjs';
import { loadPlan, currentStep, handOffChecks, doneChecksFor, closeHandoffChecks } from './lib/plan.mjs';
import { readCharter, loadRoles, loadSkills, matchSkills, loadTeam, validateTeam, validateDelegation, matchesAny, withinAll, readBacklog, writeBacklog, updateBacklogItem, nextReady, leadOwns, editorModelFor, runsNode, ENGINE_SCRIPTS, isTestFilePath, auditPatchSignals, scanPatchSafety, diskCaseTarget } from './lib/governance.mjs';
import { JUDGE_AGENTS, JUDGE_DEFAULT_MIN_SCORE, JUDGE_FORMAT, parseJudgeVerdict, decideJudge, formatJudge, UNTRUSTED_CONTENT_RULE, scanInjection, taskText, injectionHoldReason, isReviewableFile, reviewPolicy, judgeApproved, scanAddedInjection, isUiFile, visualPending, reviewComplete, REVIEW_LENSES, pickLenses, lensKey, lensesPending, evidencePending, checkVisualEvidence, checkVisualConfirmOrigin, checkHumanApprovalOrigin, askVisualConfirm } from './lib/guard.mjs';
import { VISIBLE_TERMINAL, MAX_VISIBLE_FILES, normalizeEditor, editorDisplayName, editorUsageKey, visibleRunDir, listVisibleRuns, stripSlash, insideTargets, captureSnapshot, diffSnapshots, restoreVisibleFiles, revertedDirFor, gitScopedSnapshotUsable, gitHead, findDefaultHandoffRun, inspectVisibleRun, buildHandoffPrompt, formatHandoffText } from './lib/handoff.mjs';

if (process.env.HARNESS_WORKER === '1') { console.error('Harness workers must not use the editor workflow.'); process.exit(2); }
ensureDirs();

const TERMINAL = VISIBLE_TERMINAL;
const MAX_FILES = MAX_VISIBLE_FILES;
const MAX_BASELINE_BYTES = 25 * 1024 * 1024;
const PLACEHOLDER = /\(describe your product goals here/;

const config = loadConfig();
const argv = process.argv.slice(2);
const [cmd = 'status', ...rest] = argv;
const BOOLEAN_FLAGS = new Set(['--next', '--force', '--prompt', '--json', '--bugfix', '--stdin', '--compact', '--plain', '--no-plain']);
const flag = (n) => {
  const eq = rest.find((a) => a.startsWith(`${n}=`));
  if (eq !== undefined) return eq.slice(n.length + 1);
  const i = rest.indexOf(n);
  return i > -1 ? rest[i + 1] : undefined;
};
const has = (n) => rest.includes(n);
const given = (n) => has(n) || rest.some((a) => a.startsWith(`${n}=`));
const positional = rest.filter((a, i) => !a.startsWith('--') && !(i > 0 && rest[i - 1].startsWith('--') && !rest[i - 1].includes('=') && !BOOLEAN_FLAGS.has(rest[i - 1])));

const die = (msg, code = 1) => { console.error(msg); process.exit(code); };
const runDir = visibleRunDir;
const inside = insideTargets;

function loadRun(id) {
  // A run id is a single folder name made by brief (V-…); never a path, so it can never reach outside .harness/visible/.
  if (id && !/^[\w.-]+$/.test(String(id))) die(`Not a run id: ${id}. See: node .harness/visible.mjs status`);
  const f = path.join(runDir(String(id || '')), 'run.json');
  if (!id || !fs.existsSync(f)) die(`No such run: ${id || '(none given)'}. See: node .harness/visible.mjs status`);
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
const saveRun = (r) => { fs.mkdirSync(runDir(r.id), { recursive: true }); atomicWriteJson(path.join(runDir(r.id), 'run.json'), r); };
const allRuns = () => listVisibleRuns();

function snapshot(scope = [], baseFiles = null, scoped = false, baseRef = null) {
  try { return captureSnapshot(scope, baseFiles, { maxFiles: MAX_FILES, scoped, baseRef }); }
  catch (e) { die(e.message); }
}
const restoreFiles = restoreVisibleFiles;

// ───────────────────────────── JSON input (inline, --file, --stdin) ─────────────────────────────

/** JSON whose double quotes a shell (PowerShell 5.1) removed: braces and colons, but no quote at all. */
const quoteStripped = (raw) => /[{[]/.test(raw) && /:/.test(raw) && !/["']/.test(raw);
const powershellHint = (cmdLine, file = '.harness/visible/<RUN_ID>/plan.json', fileFlag = '--file') => `Your shell probably removed the double quotes (Windows PowerShell 5.1 does this to JSON arguments). Pass the JSON another way:\n  - save it to a file (best: keeps non-English text intact):   ${cmdLine} ${fileFlag} ${file}\n  - or pipe it:   Get-Content ${file} -Raw | ${cmdLine} --stdin\n  Keep the file inside .harness/ (or your temp folder): a new file elsewhere in the project counts as an out-of-scope change at verify.`;

/**
 * Read a JSON (or text) input given inline, with --file <path> (or another file flag), or on stdin (--stdin or "-").
 * Returns { raw, from }. Dies with a clear message when the file cannot be read or stdin is empty.
 */
function readInput({ inline, fileFlags = ['--file'], stdin = false, what = 'input', fallbackStdin = false }) {
  for (const ff of fileFlags) {
    if (!given(ff)) continue;
    const f = flag(ff);
    if (!f || f.startsWith('--')) die(`Give a path after ${ff} (for example: ${ff} plan.json).`);
    let raw; try { raw = decodeText(fs.readFileSync(path.resolve(f))); } catch (e) { die(`Cannot read ${ff} ${f}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`); }
    const rel = path.relative(ROOT, path.resolve(f)).split(path.sep).join('/');
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel) && !/^\.harness\//.test(rel)) console.error(`⚠ ${f} is inside the project: a file created there during a run counts as an out-of-scope change at verify (it is reverted). Next time keep it in .harness/visible/<RUN_ID>/ or your temp folder.`);
    return { raw, from: f };
  }
  if (stdin || inline === '-' || (fallbackStdin && inline === undefined)) {
    if (process.stdin.isTTY) die(`No ${what} on stdin. Pipe it in (Get-Content plan.json -Raw | node .harness/visible.mjs … --stdin), or use --file <path>.`);
    let buf; try { buf = fs.readFileSync(0); } catch (e) { die(`Cannot read the ${what} from stdin: ${e.message}`); }
    const raw = decodeText(buf);
    if (!raw.trim()) die(`The ${what} on stdin was empty.`);
    return { raw, from: 'stdin' };
  }
  return { raw: inline, from: inline === undefined ? null : 'argument' };
}

/** JSON.parse with a message that says where it broke and what to do (never a stack trace). */
function parseJsonText(raw, what, cmdLine, file, fileFlag) {
  const text = String(raw ?? '').replace(/^\uFEFF/, '').trim();
  try { return JSON.parse(text); } catch (e) {
    const pos = Number((String(e.message).match(/position (\d+)/) || [])[1]);
    const near = Number.isFinite(pos) ? ` near: ${JSON.stringify(text.slice(Math.max(0, pos - 20), pos + 20))}` : '';
    const err = new Error(`The ${what} is not valid JSON (${String(e.message).replace(/^Unexpected token/, 'unexpected token').slice(0, 120)})${near}.${quoteStripped(text) ? `\n${powershellHint(cmdLine, file, fileFlag)}` : ''}`);
    err.quoteStripped = quoteStripped(text);
    throw err;
  }
}

// ───────────────────────────── helpers: team, prompts, reports ─────────────────────────────

/** Talk in results for this person? --plain / --no-plain, then HARNESS_PLAIN, then me.md (coding experience, answer style). */
function plainWanted() {
  if (has('--plain')) return true;
  if (has('--no-plain')) return false;
  try { return isPlainPerson(readMe()); } catch { return false; }
}

function teamOrDie() {
  const team = loadTeam();
  if (!team) die('No .harness/team.json: the editor workflow needs the agent team. Copy it from the template.');
  const roles = loadRoles(); const charter = readCharter();
  const { errors } = validateTeam(team, { roles, charter, plannerMaxWorkers: (config.planner || {}).maxWorkers || 4 });
  if (errors.length) die(`team.json is invalid, nothing was started:\n  - ${errors.join('\n  - ')}`);
  const orch = team.members.find((m) => m.level === 'orchestrator');
  const leads = team.members.filter((m) => m.level === 'lead');
  const skills = loadSkills();
  for (const l of leads) for (const s of l.skills || []) if (!skills[s]) die(`team.json: lead "${l.id}" lists the unknown skill "${s}".`);
  return { team, roles, charter, orch, leads, skills };
}

function leadPrompt(run, lead, a, roles, skills) {
  const role = roles[String(lead.role).toUpperCase()] || {};
  const sk = matchSkills({ skills: lead.skills || [], prompt: a.goal }, String(lead.role).toUpperCase(), skills).chosen; // same rule as headless workers: explicit + autoApply + keywords in this assignment
  const memory = memoryContext(config, {
    query: {
      title: run.title,
      goal: `${a.goal || ''}\n${run.goal || ''}`,
      files: a.files || [],
      error: run.lastVerify && !run.lastVerify.passed ? (run.lastVerify.trace || run.lastVerify.check || '') : ''
    }
  });
  return [
    `You are ${lead.id} (role ${lead.role}), a lead on the agent team. The orchestrator delegated this to you in run ${run.id}. Work ONLY inside the project folder ${ROOT}.`,
    `\nYour assignment: ${a.goal}`,
    `\nYou may create or change ONLY these files/folders: ${a.files.join(', ')}.`,
    'Do not touch anything else: the controller compares every changed file against the assignments after all agents finish, reverts anything outside your files, and the run fails.',
    `\n${UNTRUSTED_CONTENT_RULE}`,
    run.interfaceContract ? `\nShared interface contract (the other leads are building against exactly this, in parallel):\n${run.interfaceContract}` : '',
    run.acceptanceCriteria?.length ? `\nAcceptance criteria:\n${run.acceptanceCriteria.map((c) => `- ${c}`).join('\n')}` : '',
    contractForLead(run.doneContract, { traceRequired: strictnessRules(run.strictness).trace === 'gate' }),
    `\nTask overall: ${run.goal}`,
    run.check?.real ? `\nHow your work is judged: after all leads finish, the controller runs \`${run.check.cmd}\` and only a pass counts. Use the exact file names, names and formats given above, handle the edge cases (empty, error, limits), and never weaken or skip a test to make it pass.` : '',
    sk.length ? `\nMandatory skill rules for you (use only the skills listed here; run a skill's engine/*.mjs script only if your role may run node${runsNode(role) ? ', which yours may' : ', which yours may not: report that step for DEV_ENGINEER instead'}):\n${sk.map((s) => `### ${s.name}\n${s.body}`).join('\n\n')}` : '',
    memory ? `\nRules the user taught (follow them):\n${memory}` : '',
    // The run's own check, not always `npm test`: a Go or Python project's leads were told to run a command it does not have.
    (role.allowedTools || []).some((r) => /^Bash\((npm|node)/.test(r)) ? (() => { const cmd = run.check?.real && run.check.cmd ? run.check.cmd : 'npm test'; return `\nYou may check your work with \`${cmd}\`${runsNode(role) ? `${/^(npm|node)\b/.test(cmd) ? ' or `node --test`' : ''}, and run ${ENGINE_SCRIPTS}` : ''}; do not run other commands.`; })() : '\nYou have no shell; use the file tools only.',
    `\nWhen done, reply with a short report (at most 5 lines): files changed, what you did, what you checked, anything you assumed that the orchestrator or another lead must know, anything unresolved. Do not claim you tested something you did not run.${workerCanaryOn(config) ? ` ${canaryInstruction(canaryWord(run.id, lead.id))}` : ''}`
  ].filter(Boolean).join('\n');
}

/** How the visual gate is opened (one sentence, used by the report and by the commands). */
function gateHow(run) {
  return `a human confirms it looks right (node .harness/visible.mjs visual confirm ${run.id} --by "<name>", allowed in Claude Code via ask prompt or in a human terminal), or screenshot evidence of the changed UI is attached (node .harness/visible.mjs visual attach ${run.id} --screenshot <file.png>[,<file2.png>] --note "<what it shows: width, theme, state>"; with the Playwright MCP the orchestrator takes it at phone and desktop width). The reviewer should Read the screenshots to score craft and states.`;
}

function reportText(run, v) {
  const L = [];
  const head = { PASSED: 'PASSED ✔', FAILED: 'NOT PASSED YET ✖ (can be fixed and re-verified)', HALTED_HITL_REQUIRED: 'STOPPED ✖ — a human decision is needed', ROLLED_BACK: 'ROLLED BACK', ESCALATED: 'ESCALATED — a human decision is needed' }[v.status] || v.status;
  const visual = v.status === 'PASSED' && v.uiFiles?.length;
  const gated = visual && run.visualRequired;
  const noSignal = v.status === 'PASSED' && run.check?.real === false;
  const sessionLabel = run.editor && run.editor !== 'claude-code' ? `${editorDisplayName(run.editor)} editor session` : 'editor session';
  L.push(`HARNESS REPORT — run ${run.id} — ${head}${noSignal ? ' (NO REAL TEST SIGNAL: the check cannot fail)' : ''}${visual ? ' — NEEDS A VISUAL REVIEW' : ''}`, '', `Task:    ${run.title}`, `Source:  ${run.source === 'backlog' ? `backlog item ${run.backlogId}` : 'goal given by the human'}${run.autonomous ? ' (autonomous mode)' : ''}`,
    `Flow:    controller → orchestrator (${sessionLabel}) → ${run.assignments.map((a) => a.lead).join(', ')} → controller verify → this report`, '');
  L.push('What each agent did:');
  const leads = run.leads || [];
  for (const a of run.assignments) {
    const lead = leads.find((l) => l.id === a.lead);
    const mine = v.changes.filter((f) => { const p = f.replace(/^[+~-] /, ''); return inside(p, a.files) && (!lead || !leads.length || leadOwns(lead, p, leads)); });
    // Who did what: the lead, its task in a few words, then its files.
    const job = String(a.goal || '').replace(/\s+/g, ' ').trim();
    L.push(`  • ${a.lead}${job ? ` · ${job.length > 60 ? `${job.slice(0, 57)}…` : job}` : ''}: ${mine.length ? mine.join(', ') : 'no file changes'}${v.reports?.[a.lead] ? `\n      says: ${v.reports[a.lead]}` : ''}`);
  }
  L.push('', `Check:   ${run.check.cmd}  (${run.check.source})`, `         → ${v.checkResult}`);
  if (v.testsChangedAfterFail?.length) L.push(`  ⚠ After the last failed check, ${v.testsChangedAfterFail.length} test file(s) were changed (${v.testsChangedAfterFail.slice(0, 4).join(', ')}${v.testsChangedAfterFail.length > 4 ? ', …' : ''}).`,
    '    Look at that diff: the tests must have been FIXED, not weakened until they passed.');
  if (v.testsDeleted?.length) L.push(`  ⚠ ${v.testsDeleted.length} test file(s) that existed before this run were DELETED (${v.testsDeleted.slice(0, 4).join(', ')}${v.testsDeleted.slice(0, 4).length < v.testsDeleted.length ? ', …' : ''}). Make sure that was intended.`);
  if (v.skipped) L.push(`  ⚠ ${v.skipped} test(s) were SKIPPED. A skipped test proves nothing: find out why (for example a missing browser) before trusting this result.`);
  if (v.patchSafety?.blocking?.length) L.push('', 'Safety gate BLOCKED (remove secrets/conflict markers before passing verify):', ...v.patchSafety.blocking.map((s) => `  ✖ ${s}`));
  if (v.patchSafety?.warnings?.length) L.push('', 'Safety warnings (non-blocking):', ...v.patchSafety.warnings.map((w) => `  ⚠ ${w}`));
  if (v.attributionWarnings?.length) L.push('', 'Edit attribution warnings (recorded by PreToolUse hook):', ...v.attributionWarnings.map((w) => `  ⚠ ${w}`));
  if (v.canaryMissing?.length) L.push('', `⚠ Check word missing: ${canaryNote(v.canaryMissing)}`);
  if (v.antiCheatSignals?.length) L.push('', 'Anti-cheat & root-cause signals:', ...v.antiCheatSignals.map((s) => `  ⚠ ${s}`));
  if (v.status !== 'PASSED' && v.diagnosis?.headline) L.push('', 'Failure diagnosis:', ...formatDiagnosis(v.diagnosis).split('\n').map((l) => `  ${l}`));
  if (v.status !== 'PASSED' && /^FAIL/.test(v.checkResult || '') && run.baselineCheck?.ok === false) L.push('', '⚠ This check was ALREADY FAILING before the agents changed anything (brief --check-first). Compare the failure above with the one recorded then before sending it back to a lead.');
  else if (v.status !== 'PASSED' && /^FAIL/.test(v.checkResult || '') && !run.baselineCheck && run.cycles === 1) L.push('', 'Not sure the agents caused this failure? Next time add --check-first to brief: it runs the check once before any change.');
  if (visual) L.push('', `Visual review needed: ${v.uiFiles.length} UI file(s) changed (${v.uiFiles.slice(0, 6).join(', ')}${v.uiFiles.length > 6 ? ', …' : ''}).`,
    `  Passing tests do not prove a page looks right${v.browserCheck ? '' : ', and this check never opened a browser (a broken page script would still pass)'}.`,
    '  Open it at desktop and phone width, in light and dark, and compare it with the spec before you commit.');
  if (gated) L.push(`  THIS BLOCKS APPROVAL: the run is not DONE until ${gateHow(run)}`);
  if (v.checkCreated?.length) L.push('', `⚠ The check created ${v.checkCreated.length} file(s) that git does not ignore (${v.checkCreated.slice(0, 4).join(', ')}${v.checkCreated.length > 4 ? ', …' : ''}).`,
    '  Add them (for example dist/) to .gitignore, or they will be committed by accident and counted as out-of-scope changes next time.');
  if (v.headMoved) L.push('', `⚠ HEAD moved during this run (${v.headMoved.from} → ${v.headMoved.to}): someone committed while the agents worked. The controller compared files with how they were when the run began; agents should not commit (the human commits after the review).`);
  if (v.violations.length) L.push('', 'Violations (changes outside the assigned files):', ...v.violations.map((x) => `  ✖ ${x}`));
  if (v.reverted.length) L.push(`         The controller reverted ${v.reverted.length} out-of-scope change(s): ${v.reverted.join(', ')} (copies kept in ${revertedDirFor(run)}/)`);
  if (v.revertFailed?.length) L.push(`  ⚠ COULD NOT be reverted automatically (secrets are never copied): ${v.revertFailed.join(', ')} — check and restore them by hand before anything else.`);
  if (v.status === 'PASSED' && run.reviewRequired) L.push('', `JUDGE REQUIRED: this ${run.strictness === 'strict' ? '' : 'code '}change is not DONE until the reviewer judge approves it (it must also answer "Done vs Good": the original goal, and what is still weak or missing${run.doneContract ? '; and say for every done-contract criterion whether it is met' : ''}).`,
    `  Start the read-only reviewer (and security when input, auth, files, network or secrets are touched), then: node .harness/visible.mjs judge ${run.id} --agent reviewer --file <report>`,
    `  Ready-made reviewer prompt: node .harness/visible.mjs judge ${run.id} --prompt`);
  if (v.status === 'PASSED' && run.reviewRequired && run.lenses?.length) L.push('', `BIG CHANGE — REVIEW LENSES (${run.lensesRequired ? 'REQUIRED, strictness strict' : 'recommended'}): start the read-only reviewer ${run.lenses.length + 1} times IN ONE MESSAGE (in parallel): once as above, and once per lens below, each with its own prompt. A narrow second read finds what one general review skims past on a large diff.`,
    ...run.lenses.map((l) => `  - ${l}: prompt from  node .harness/visible.mjs judge ${run.id} --prompt --lens ${l}   then  node .harness/visible.mjs judge ${run.id} --lens ${l} --file <report>`),
    '  Merge the findings yourself: drop duplicates and any that contradict the human\'s instructions, then send the rest to the responsible lead.');
  if (run.lastVerify?.contractTrace?.length && (v.status === 'PASSED' ? !run.plain : run.lastVerify.traceGate)) L.push('', ...run.lastVerify.contractTrace);
  if (v.status !== 'PASSED' && run.lastVerify?.traceGate) L.push(`  ✖ Strictness strict: verify fails until a test changed in this run names ${run.lastVerify.traceGate.join(', ')} (the check itself passed).`);
  if (v.status === 'PASSED' && run.evidenceNeeded?.length) L.push('', ...evidenceLines(run, { plain: Boolean(run.plain) }));
  if (v.status === 'PASSED' && run.evidenceHandoffError) L.push(`  ⚠ Could not add the checks to HANDOFF.md (${run.evidenceHandoffError}): write the handoff yourself with node .harness/plan.mjs handoff, and list them.`);
  if (v.status === 'PASSED' && run.doneContract?.criteria?.length) L.push('', ...formatContract(run.doneContract, { plain: run.plain, heading: run.plain ? 'What you should be able to see now (agreed before the work started; the reviewer checks each one):' : 'Done contract — the reviewer judges the run against each criterion (a passing check does not prove them by itself):' }));
  else if (v.status === 'PASSED' && run.acceptanceCriteria?.length) L.push('', 'Acceptance criteria — confirm each one yourself (a passing check does not prove them by itself):', ...run.acceptanceCriteria.map((c) => `  ☐ ${c}`));
  L.push(...formatAdvice(adviseAfterVerify(run, v, { maxCycles: config.maxCycles ?? 3 }), { plain: Boolean(run.plain) }));
  L.push('', `Cycle ${run.cycles}/${config.maxCycles ?? 3}.`);
  if (v.status === 'PASSED') L.push('', 'Next for you: review the changes (git diff) and commit them when you are happy. Cost: not measured in the editor workflow (see the agent panel for tokens).');
  else if (v.status === 'FAILED') L.push('',
    'Root-cause retry rule: before patching, run Phase 1 Root-Cause Analysis (Symptom, Root Cause, Blast Radius) from the failure trace. Never hardcode returns, disable validation, weaken tests, or swallow errors.',
    `Next: send the failure to the responsible lead(s), then run: node .harness/visible.mjs verify ${run.id}`);
  else if (v.autoRolledBack) L.push('', `Files were restored to how they were before the run (the versions it replaced are kept in ${revertedDirFor(run)}/). Decide: fix the task, then run it again.`);
  else L.push('', `Files were left as they are (${run.baseline?.rollbackAvailable ? 'some files could not be restored automatically' : 'no baseline copy'}). Decide: fix the task, then run it again.${run.baseline?.rollbackAvailable ? ` To undo by hand: node .harness/visible.mjs rollback ${run.id}` : ''}`);
  return L.join('\n');
}

const sessionRuns = (sid) => allRuns().filter((r) => r.autoSession === sid);

// ───────────────────────────── commands ─────────────────────────────

function brief() {
  const { team, roles, charter, orch, leads } = teamOrDie();
  const sid = flag('--auto-session');
  const wantNext = has('--next');
  const itemArg = flag('--item');
  const goalArg = flag('--goal');
  if (!wantNext && !itemArg && !goalArg) die('Give --goal "<what to build>", or --item <backlog id>, or --next.');
  if (wantNext && itemArg) die('Cannot combine --next and --item: choose either --next or --item <id>.');
  if ((wantNext || itemArg) && goalArg) die('Cannot combine --goal with --next or --item: the backlog item provides the goal.');
  const editorFlag = flag('--editor');
  if ((has('--editor') || rest.some((a) => a.startsWith('--editor='))) && !editorFlag) {
    die('Give an editor name after --editor (for example: --editor antigravity or --editor cursor).');
  }
  let editor = 'claude-code';
  if (editorFlag !== undefined) {
    try { editor = normalizeEditor(editorFlag) || 'claude-code'; } catch (e) { die(e.message); }
  }

  const rawFiles = flag('--files');
  if (has('--files') && !rawFiles) die('Give comma-separated paths after --files (for example: --files "src/,docs/").');
  const userAllowed = [];
  if (rawFiles) {
    for (const part of rawFiles.split(',').map((s) => s.trim()).filter(Boolean)) {
      const norm = normalizeTarget(part);
      if (!norm) die(`Invalid --files entry "${part}": must be a safe relative project path outside .git and .harness.`);
      userAllowed.push(diskCaseTarget(ROOT, norm));
    }
    if (!userAllowed.length) die('--files gave no valid relative paths.');
  }

  let open = allRuns().filter((r) => !TERMINAL.has(r.status));
  // A run that was only briefed (no lead ever started, no backlog item, not autonomous) holds nothing: a new brief closes
  // it instead of asking for a rollback, which would restore files and could undo the person's own edits since then.
  // (--force keeps it: that person opens a second run on purpose.)
  for (const r of has('--force') ? [] : open.filter((x) => x.status === 'BRIEFED' && !(x.assignments || []).length && !x.backlogId && !x.autonomous)) {
    r.status = 'ROLLED_BACK'; r.rolledBackAt = new Date().toISOString(); r.supersededBy = 'a new brief (it was never delegated)';
    if (r.baseline?.dir && fs.existsSync(path.join(ROOT, r.baseline.dir))) fs.rmSync(path.join(ROOT, r.baseline.dir), { recursive: true, force: true });
    if (r.baseline) r.baseline.rollbackAvailable = false;
    saveRun(r);
    console.log(`Closed run ${r.id} ("${r.title}"): it was only briefed, no lead had started, so nothing changed.`);
  }
  open = open.filter((r) => !TERMINAL.has(r.status));
  if (open.length && !has('--force')) die(`Run ${open[0].id} ("${open[0].title}") is not finished (${open[0].status}). Verify or roll it back first: node .harness/visible.mjs verify ${open[0].id} | rollback ${open[0].id}`, 4);

  let item = null; const auto = wantNext || !!sid;
  if (auto) {
    if (!charter.autonomous) die('Autonomous mode is off in .harness/charter.md ("- autonomous: off"). Use --goal, or ask the owner to turn it on.', 1);
    const awaiting = allRuns().find((r) => r.status === 'PASSED' && (r.reviewRequired || r.visualRequired) && !reviewComplete(r));
    if (awaiting) die(`Autonomy is paused: run ${awaiting.id} passed its check but its review is not complete. ${awaiting.reviewRequired && !judgeApproved(awaiting) ? `The judge has not approved it yet (run the reviewer, then: node .harness/visible.mjs judge ${awaiting.id} --agent reviewer --file <report>). ` : ''}${visualPending(awaiting) ? `The changed UI still needs a visual review: ${gateHow(awaiting)}` : ''}`.trim(), 4);
    if (sid) {
      const runs = sessionRuns(sid);
      if (runs.length >= charter.maxAutoTasksPerRun) die(`Auto budget used: ${runs.length}/${charter.maxAutoTasksPerRun} task(s) in this session (charter maxAutoTasksPerRun). Report to the human.`, 3);
      const last = runs[runs.length - 1];
      if (last && last.status !== 'PASSED') die(`Autonomy is paused: the previous run ${last.id} ended ${last.status}. A human must decide before the next task.`, 4);
    }
  }
  if (wantNext) {
    // Same rule as the headless autopilot: a READY item that may use a lot of quota is held ("Needs your OK"), not started.
    const held = [];
    for (item = nextReady(); item; item = nextReady()) {
      const injection = injectionHoldReason(item);
      if (injection) { updateBacklogItem(item.id, { status: 'BLOCKED', needsApproval: true, blockedReason: injection }); held.push(`${item.id} ("${item.title || item.goal}", possible prompt injection)`); continue; }
      const pending = pendingCostReasons(config, item);
      if (!pending.length) break;
      updateBacklogItem(item.id, { status: 'BLOCKED', needsApproval: true, blockedReason: `Needs your OK (may use a lot of quota): ${pending.map((p) => p.text).join('; ')}. Approve: node .harness/backlog.mjs approve ${item.id}` });
      held.push(`${item.id} ("${item.title || item.goal}")`);
    }
    if (held.length) console.log(`HELD for the human's OK (big runs; tell the user, approve only after a clear yes): ${held.join(', ')}. Approve one with: node .harness/backlog.mjs approve <id>`);
    if (!item) {
      const waiting = readBacklog().tasks.filter((t) => t.status === 'READY');
      if (waiting.length || held.length) die(`Nothing can start now, but the backlog is NOT empty: ${waiting.length ? `${waiting.length} READY item(s) wait for other items (${waiting.slice(0, 3).map((t) => `${t.id} after ${(t.dependsOn || []).join('+')}`).join(', ')})` : ''}${waiting.length && held.length ? '; ' : ''}${held.length ? `${held.length} held for the human's OK` : ''}. Do NOT propose new tasks: report to the human.`, 6);
      die('Nothing is READY in the backlog.', 6);
    }
  }
  if (itemArg) { item = readBacklog().tasks.find((t) => t.id === itemArg); if (!item) die(`No backlog item ${itemArg}.`); if (item.status !== 'READY') die(`Backlog item ${item.id} is ${item.status}, not READY.`); }

  const goal = item ? (item.goal || item.title) : goalArg;
  let check = flag('--check') ? { cmd: flag('--check'), source: 'given by the human', real: true } : item?.verifyCmd ? { cmd: item.verifyCmd, source: `backlog item ${item.id}`, real: true } : (() => { const d = detectVerifyCmd(ROOT, config); return { cmd: d.cmd, source: d.source, real: d.real }; })();
  if (auto && charter.requireRealCheck && !check.real) die('This project has no real check (add a project test/check script or a "verifyCmd" to the task). Autonomous work needs one (charter requireRealCheck).', 1);

  const id = `V-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 5)}`;
  const scopeGlobs = userAllowed.length ? userAllowed : charter.allowedPaths;
  // With an explicit --files list in a git project, only those files (plus whatever git sees changed) are hashed and
  // copied: a 3,000-file repository no longer costs a full-tree read for a 2-file change. Out-of-scope edits are still
  // caught (git status) and reverted (git checkout), exactly like the large-project mode.
  const gitScope = userAllowed.length > 0 && gitScopedSnapshotUsable(ROOT);
  const head = gitHead(ROOT);
  const snap = snapshot(scopeGlobs, null, gitScope, head);
  const rollbackAvailable = snap.bytes <= MAX_BASELINE_BYTES;
  const baseDirRel = path.posix.join('.harness', 'visible', id, 'baseline');
  // secrets (.env*) are compared by hash only: they are never copied into the baseline
  if (rollbackAvailable) for (const f of Object.keys(snap.map).filter((k) => !/^\.env/.test(k))) { const dest = path.join(ROOT, baseDirRel, f); fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), dest); }
  const bugfix = Boolean(has('--bugfix') || item?.bugfix);
  const strict = resolveStrictness(config, flag('--strictness'));
  const run = {
    id, status: 'BRIEFED', editor, createdAt: new Date().toISOString(), source: item ? 'backlog' : 'goal', backlogId: item?.id || null, autonomous: auto, autoSession: sid || null,
    ...(bugfix ? { bugfix: true } : {}),
    title: item?.title || String(goal).slice(0, 80), goal, userAllowed, acceptanceCriteria: item?.acceptanceCriteria || [], interfaceContract: item?.interfaceContract || '',
    check, cycles: 0, assignAttempts: 0, assignments: [], strictness: strict.level,

    charter: { allowedPaths: charter.allowedPaths, forbiddenPaths: charter.forbiddenPaths },
    orchestrator: orch.id, delegable: orch.canDelegateTo?.length ? orch.canDelegateTo : leads.map((l) => l.id),
    leads: leads.map((l) => ({ id: l.id, role: l.role, scope: l.scope, maxWorkers: l.maxWorkers ?? 3, skills: l.skills || [] })),
    baseline: { files: snap.map, bytes: snap.bytes, scoped: snap.scoped, rollbackAvailable, dir: rollbackAvailable ? baseDirRel : null, ...(head ? { head } : {}) }
  };
  // --check-first: run the check once before any agent changes a file, so a check that is already red is known up front
  // (and not blamed on the agents, who would spend their cycles fixing something they did not break).
  if (has('--check-first') && check.real) { const r0 = runCheck(run); run.baselineCheck = { ok: r0.ok, at: new Date().toISOString(), text: r0.text.slice(0, 1500) }; }
  saveRun(run);
  if (item) updateBacklogItem(item.id, { status: 'IN_PROGRESS', startedAt: new Date().toISOString(), visibleRun: id });
  const compact = has('--compact') || strict.rules.compactBrief;
  const listed = compact ? { files: [], hidden: 0 } : projectFileSummary(60);
  const memory = memoryContext(config, { query: { title: run.title, goal, files: userAllowed } });
  const repoMap = compact ? '' : buildRepoMap(ROOT, { maxChars: 1200 });
  console.log(`RUN_ID=${id}`);
  console.log(`\nORCHESTRATOR BRIEF — run ${id}${auto ? ' (autonomous mode)' : ''}${run.bugfix ? ' (bugfix)' : ''}`);
  if (editor !== 'claude-code') console.log(`Editor: ${editorDisplayName(editor)}`);
  console.log(`\nTask: ${run.title}\nGoal: ${goal}`);
  if (run.acceptanceCriteria.length) console.log(`Acceptance criteria:\n${run.acceptanceCriteria.map((c) => `  - ${c}`).join('\n')}`);
  if (run.interfaceContract) console.log(`Interface contract:\n${run.interfaceContract}`);
  console.log(`\nCheck (run by the controller after the agents finish): ${check.cmd}  [${check.source}]${check.real ? '' : '\n  ⚠ NO REAL CHECK: any result would pass. Tell the human and propose a check.'}`);
  if (!check.real) {
    const sub = suggestSubprojectChecks(ROOT);
    if (sub.length) console.log(`  Suggested check for this project's app folders (not used by itself; ask the human, then pass it with --check):\n    --check "${sub.map((x) => `cd ${x.dir} && ${x.cmd} && cd ..`).join(' && ').replace(/ && cd \.\.$/, '')}"\n    (${sub.map((x) => `${x.dir}/: ${x.source.replace(/^auto-detected from /, '')}`).join('; ')})`);
  }
  if (run.baselineCheck) console.log(run.baselineCheck.ok ? 'Check before any change (--check-first): PASSED, so a failure after the agents work is theirs to fix.'
    : `⚠ THE CHECK ALREADY FAILS before any change (--check-first):\n${run.baselineCheck.text.split('\n').map((l) => `    ${l}`).join('\n')}\n  Tell the human before assigning: fix that failure first (its own run), or pass a narrower --check for this task. Otherwise verify fails for a reason the agents did not cause.`);
  else if (has('--check-first') && !check.real) console.log('--check-first: skipped, there is no real check to run.');
  console.log(`Strictness: ${strict.level} (${strict.source}): ${STRICTNESS_SUMMARY[strict.level]}. Never relaxed: scope, verify, charter, memory and secret safety.${strict.note ? `\n  ⚠ ${strict.note}` : ''}`);
  if (strict.rules.contract !== 'off') console.log(`Done contract (${strict.rules.contract === 'required' ? 'REQUIRED before assign' : 'recommended before assign'}): start the read-only reviewer with the prompt from node .harness/visible.mjs contract ${id} --prompt (add --plain for a person who does not code), then save its JSON reply: node .harness/visible.mjs contract ${id} --file <reply.json>. The leads build against it and the reviewer judges against it.`);
  if (check.real && !BROWSER_CHECK.test(check.cmd) && Object.keys(snap.map).some((f) => isUiFile(f))) console.log('  ⚠ This project has UI files but the check never opens a browser: a page with a broken script or layout can still pass. If this task changes UI, tell the human and suggest a browser smoke test; the report will ask for a visual review.');
  console.log('\nTeam — delegate ONLY to these named agents, each at most once (their scope is enforced):');
  for (const l of run.leads) console.log(`  - ${l.id} (${l.role}) may own: ${l.scope.join(', ')}`);
  if (plainWanted()) { run.plain = true; saveRun(run); }
  const advice = adviseTeam({ files: userAllowed, leads: run.leads.filter((l) => run.delegable.includes(l.id)), bugfix: run.bugfix, plain: run.plain });
  console.log(`\nAdvisor (team size; you decide the final split):\n${advice.lines.map((l) => `  ${l}`).join('\n')}`);
  const foundStates = ['product.md', 'domain.md', 'brand.md'].map((f) => {
    const p = path.join(ROOT, 'docs', 'foundation', f);
    if (!fs.existsSync(p)) return null;
    const blank = /^- .*\(fill me/im.test(fs.readFileSync(p, 'utf8'));
    return `${f} (${blank ? 'has blanks' : 'filled'})`;
  }).filter(Boolean);
  if (foundStates.length) console.log(`Foundation forms (docs/foundation/, pass by reference for features/UI): ${foundStates.join(', ')}`);
  if (userAllowed.length) console.log(`The human only allows files inside: ${userAllowed.join(', ')}`);
  // A file no delegable lead owns cannot be assigned: say so now, not at assign (a Go main.go or a Python app.py at the top).
  const unowned = userAllowed.filter((f) => !run.leads.some((l) => run.delegable.includes(l.id) && leadOwns(l, f, run.leads)));
  if (unowned.length) console.log(`  ⚠ No lead owns ${unowned.join(', ')}, so assign will refuse it. Preview the fix: node .harness/team.mjs adapt-scopes (it adds the project's own folders and top-level code files to the leads); the owner applies it with --apply.`);
  console.log(`Never allowed: ${charter.forbiddenPaths.join(', ')}${auto && charter.allowedPaths.length ? `\nAutonomous work stays inside: ${charter.allowedPaths.join(', ')}` : ''}`);
  if (run.bugfix) {
    console.log("\nBugfix workflow (Red-Green option): assign lead-qa and lead-dev in ONE assign call (run lead-qa first [Red] to confirm the bug test fails, then run lead-dev [Green] before verify) — or run two separate brief runs — and require Symptom / Root Cause / Blast Radius in lead-dev's report.");
  }
  if (compact) { if (memory) console.log(`\nRules the user taught:\n${memory}`); return run; }
  console.log(`\nHow to proceed, as the orchestrator (you only plan; the agents do the work):\n${strict.rules.contract !== 'off' ? `  0. Agree the done contract with the read-only reviewer first (see "Done contract" above)${strict.rules.contract === 'required' ? '; assign refuses without it' : ''}.\n` : ''}  1. Decide which lead gets which files. Write the delegation as JSON:\n     {"interfaceContract":"exact names/signatures/formats the agents share","assignments":[{"lead":"lead-dev","goal":"…","files":["src/x.js"]}]}\n  2. Validate it: node .harness/visible.mjs assign ${id} '<json>'   (it prints each agent's ready-made prompt)\n     On Windows PowerShell (it strips JSON quotes): save the JSON as .harness/visible/${id}/plan.json and add --file .harness/visible/${id}/plan.json (or pipe it with --stdin).\n  3. Start ALL assigned agents in ONE message with the Agent tool (subagent_type = the lead's id) so they run in parallel and are visible.\n  4. When they have reported: node .harness/visible.mjs verify ${id} --reports '{"lead-dev":"<the first line of their report, as they wrote it>"}'   (or --reports-file .harness/visible/${id}/reports.json / --stdin; add --screenshot <png> --note "…" when UI changed)\n  5. If code changed after PASSED: run read-only reviewer (Done vs Good) -> visible.mjs judge; if UI changed, attach screenshots (visual attach) or have the human run visual confirm in a terminal; then report to the human in plain words.`);
  if (memory) console.log(`\nRules the user taught:\n${memory}`);
  if (repoMap) console.log(`\nRepo summary:\n${repoMap}`);
  console.log(`\nProject files (first ${listed.files.length}${listed.hidden ? `; ${listed.hidden} image/media/archive file(s) not listed` : ''}):\n${listed.files.join('\n') || '(empty project)'}`);
  return run;
}

/** Files that are images, video, audio, documents or archives: noise in a list meant to show the code and docs. */
const MEDIA_FILE_RE = /\.(?:png|jpe?g|webp|gif|bmp|ico|tiff?|avif|heic|psd|mp4|mov|avi|mkv|webm|mp3|wav|ogg|flac|m4a|pdf|zip|7z|rar|tar|gz|tgz|bz2|xz|jar|war|exe|dll|so|dylib|bin|woff2?|ttf|otf|eot)$/i;

/** The first `max` source/doc files of the project (media and archives skipped) and how many media files were skipped. */
function projectFileSummary(max = 60) {
  const { files } = listProjectFiles(ROOT, Math.max(max * 20, 2000), { skipScaffold: true });
  const keep = []; let hidden = 0;
  for (const f of files) { if (MEDIA_FILE_RE.test(f)) hidden += 1; else if (keep.length < max) keep.push(f); }
  return { files: keep, hidden };
}

/**
 * One step for a small scoped change: brief + assign for ONE lead. The delegation is checked BEFORE the run exists (so a
 * wrong lead or file never leaves a half-made run behind), then the normal brief and assign run unchanged: the same
 * baseline, charter paths, scope revert and deterministic verify apply. Use the full flow for anything bigger.
 */
function quick() {
  const goal = String(flag('--goal') || '').trim();
  const rawFiles = flag('--files');
  if (resolveStrictness(config, flag('--strictness')).rules.contract === 'required') die('quick skips the done contract, and this project is at strictness strict (config.json "strictness"). Use brief, then contract, then assign.');
  if (!goal || !rawFiles) die('Usage: node .harness/visible.mjs quick --goal "<small change>" --files "path/a,path/b" [--lead <id>] [--check "<cmd>"] [--editor <name>] [--bugfix]\nFor bigger work (several leads, a contract), use brief + assign.');
  const files = [];
  for (const part of rawFiles.split(',').map((x) => x.trim()).filter(Boolean)) {
    const norm = normalizeTarget(part);
    if (!norm) die(`Invalid --files entry "${part}": must be a safe relative project path outside .git and .harness.`);
    files.push(norm);
  }
  if (!files.length) die('--files gave no valid relative paths.');
  if (files.length > 5) die(`quick is for small changes (at most 5 paths; you gave ${files.length}). Use brief + assign for this one.`);
  const { orch, leads } = teamOrDie();
  const delegable = orch.canDelegateTo?.length ? orch.canDelegateTo : leads.map((l) => l.id);
  let leadId = flag('--lead');
  if (!leadId) {
    const owners = leads.filter((l) => delegable.includes(l.id) && files.every((f) => leadOwns(l, f, leads)));
    if (owners.length !== 1) die(`${owners.length ? `More than one lead could own ${files.join(', ')} (${owners.map((l) => l.id).join(', ')})` : `No single lead owns all of ${files.join(', ')}`}. Name one with --lead <id>${owners.length ? '' : ', or split the change (each lead owns its own files: see node .harness/team.mjs show)'}.`);
    leadId = owners[0].id;
  }
  const plan = { assignments: [{ lead: leadId, goal, files }] };
  try { validateDelegation(plan, { leads, delegable: new Set(delegable), userAllowed: files }); } catch (e) { die(`quick refused, nothing was created: ${e.message}`); }
  const self = fileURLToPath(import.meta.url);
  const pass = (n) => (flag(n) !== undefined ? [n, flag(n)] : []);
  const briefArgs = ['brief', '--goal', goal, '--files', files.join(','), '--compact', ...pass('--check'), ...pass('--editor'), ...(has('--bugfix') ? ['--bugfix'] : []), ...(has('--check-first') ? ['--check-first'] : [])];
  const b = spawnSync(process.execPath, [self, ...briefArgs], { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  process.stdout.write(b.stdout || ''); process.stderr.write(b.stderr || '');
  if (b.status !== 0) process.exit(b.status ?? 1);
  const id = ((b.stdout || '').match(/^RUN_ID=(\S+)/m) || [])[1];
  if (!id) die('quick: brief did not return a run id.');
  const a = spawnSync(process.execPath, [self, 'assign', id, '--stdin', ...pass('--editor')], { cwd: ROOT, encoding: 'utf8', input: JSON.stringify(plan), maxBuffer: 32 * 1024 * 1024 });
  process.stdout.write(`\n${a.stdout || ''}`); process.stderr.write(a.stderr || '');
  if (a.status !== 0) die(`quick: the run ${id} was created but assign failed (above). Fix it and run: node .harness/visible.mjs assign ${id} --file .harness/visible/${id}/plan.json`, a.status ?? 1);
  console.log(`QUICK RUN READY: ${id}. When ${leadId} has reported: node .harness/visible.mjs verify ${id} --reports '{"${leadId}":"<the first line of its report, as written>"}'   (PowerShell: save it as .harness/visible/${id}/reports.json and use --reports-file .harness/visible/${id}/reports.json)`);
}

/** The current PLAN.md step's "you will see" part (simple mode), or ''. */
function planStepSee() {
  try { const st = currentStep(loadPlan()); const m = st && String(st.title).match(/ — you will see: (.+)$/); return m ? m[1] : ''; } catch { return ''; }
}

/**
 * Done contract: before any lead starts, the read-only reviewer agrees what "done" means and how each point is checked.
 *   contract <run> --prompt [--plain]   print the reviewer's prompt
 *   contract <run> '<json>' | --file <reply.json> | --stdin   save the reviewer's reply (only before assign)
 */
function contract() {
  const id = positional[0];
  const run = loadRun(id);
  const plain = has('--plain') || Boolean(run.plain);
  if (has('--prompt')) {
    console.log(contractPrompt(run, { plain, language: plain ? (readMe()?.fields || []).find((f) => f.key === 'language')?.value || '' : '', planStep: planStepSee(), strictness: run.strictness }));
    return;
  }
  if (run.status !== 'BRIEFED') die(`Run ${id} is ${run.status}: the done contract is agreed before the leads start (before assign). For a new contract, roll back and brief again.`);
  if (strictnessRules(run.strictness).contract === 'off') die(`Run ${id} is at strictness light, which has no done contract. The owner changes "strictness" in .harness/config.json, or brief again with --strictness standard.`);
  const { raw } = readInput({ inline: positional[1], fileFlags: ['--file'], stdin: has('--stdin'), what: 'done contract JSON', fallbackStdin: true });
  let parsed;
  try { parsed = parseContract(raw); } catch (e) { die(`REJECTED: ${e.message}\nAsk the reviewer for the format printed by: node .harness/visible.mjs contract ${id} --prompt`); }
  run.doneContract = { at: new Date().toISOString(), criteria: parsed.criteria };
  if (plain) run.plain = true;
  saveRun(run);
  console.log(`DONE CONTRACT saved for run ${id} (${parsed.criteria.length} criteria):`);
  console.log(formatContract(run.doneContract, { heading: '' }).filter(Boolean).join('\n'));
  if (plain) console.log(`\nIn plain words, for the person:\n${formatContract(run.doneContract, { plain: true, heading: '' }).filter(Boolean).join('\n')}\n(Tell the person this list in their own language; they can change it before the work starts.)`);
  for (const w of parsed.warnings) console.log(`  ⚠ ${w}`);
  console.log(`\nNext: node .harness/visible.mjs assign ${id} '<delegation json>' (each lead's prompt now carries this contract).`);
}

function assign() {
  const id = positional[0];
  const run = loadRun(id);
  if (!['BRIEFED', 'DELEGATED'].includes(run.status)) die(`Run ${id} is ${run.status}; it cannot be (re)assigned.`);
  const { roles, leads, skills } = teamOrDie();
  const contractRule = strictnessRules(run.strictness).contract;
  if (run.status === 'BRIEFED' && contractRule === 'required' && !run.doneContract) die(`REJECTED (not counted as an attempt): run ${id} is at strictness strict, so the done contract comes first.\n  1. Start the read-only reviewer with: node .harness/visible.mjs contract ${id} --prompt\n  2. Save its reply: node .harness/visible.mjs contract ${id} --file <reply.json>\nNothing was started.`, 1);
  const { raw } = readInput({ inline: positional[1], fileFlags: ['--file'], stdin: has('--stdin'), what: 'delegation JSON', fallbackStdin: true });
  let plan;
  try { plan = parseJsonText(raw, 'delegation', `node .harness/visible.mjs assign ${id}`, `.harness/visible/${id}/plan.json`); } catch (e) {
    // A shell that stripped the quotes is a transport problem, not a planning mistake: it does not use up an attempt.
    if (e.quoteStripped) die(`REJECTED (not counted as an attempt): ${e.message}\nNothing was started.`, 1);
    plan = { __error: e };
  }
  run.assignAttempts += 1;
  // Windows / macOS: "SRC/App.js" and "src/App.js" are one file; keep the disk's spelling so scope checks agree.
  if (!plan.__error && Array.isArray(plan?.assignments)) for (const a of plan.assignments) if (Array.isArray(a?.files)) a.files = a.files.map((f) => (typeof f === 'string' ? diskCaseTarget(ROOT, f) : f));
  try {
    if (plan.__error) throw plan.__error;
    validateDelegation(plan, { leads, delegable: new Set(run.delegable), userAllowed: run.userAllowed });
    if (run.autonomous) for (const a of plan.assignments) for (const f of a.files) {
      if (matchesAny(f, run.charter.forbiddenPaths)) throw new Error(`file "${f}" is forbidden by the charter.`);
      if (run.charter.allowedPaths.length && !withinAll(f, run.charter.allowedPaths)) throw new Error(`file "${f}" is outside the charter's allowed paths for autonomous work (${run.charter.allowedPaths.join(', ')}).`);
    }
  } catch (e) {
    if (run.assignAttempts >= 3) { run.status = 'ESCALATED'; run.reason = `The orchestrator could not produce a valid delegation in 3 attempts: ${e.message}`; saveRun(run); if (run.backlogId) updateBacklogItem(run.backlogId, { status: 'BLOCKED', blockedReason: `ESCALATED: ${run.reason}` }); die(`REJECTED (attempt ${run.assignAttempts}/3): ${e.message}\nESCALATED to the human: ${run.reason}`, 2); }
    saveRun(run);
    die(`REJECTED (attempt ${run.assignAttempts}/3): ${e.message}\nFix the delegation and run assign again. Nothing was started.`, 1);
  }
  const editorFlag = flag('--editor');
  if ((has('--editor') || rest.some((a) => a.startsWith('--editor='))) && !editorFlag) {
    die('Give an editor name after --editor (for example: --editor antigravity or --editor cursor).');
  }
  let editor = run.editor || 'claude-code';
  if (editorFlag !== undefined) {
    try { editor = normalizeEditor(editorFlag) || editor; } catch (e) { die(e.message); }
  }
  run.editor = editor;

  // Editor session agents count too: each started lead is one call of `usageEngine` in the usage log, checked
  // against dailyLimits[usageEngine].calls. Tokens stay inside the editor session and are kept separate from headless CLI quotas.
  {
    const usageEngine = editorUsageKey(editor, config);
    const editorName = editorDisplayName(editor);
    const cap = (config.dailyLimits || {})[usageEngine];
    const today = (aiUsageSince(`${new Date().toISOString().slice(0, 10)}T00:00:00`)[usageEngine] || { calls: 0 }).calls;
    if (cap && typeof cap.calls === 'number' && today + plan.assignments.length > cap.calls) {
      saveRun(run);
      die(`DAILY_LIMIT: ${editorName} session agents used ${today}/${cap.calls} call(s) today; this delegation needs ${plan.assignments.length} more. Nothing was started. Raise "dailyLimits" → "${usageEngine}" in config.json only if the user accepts the use.`, 7);
    }
    const ts = new Date().toISOString();
    const useClaudeModel = usageEngine === 'claude-code';
    const lines = plan.assignments.map((a) => {
      const lead = leads.find((l) => l.id === a.lead);
      const m = useClaudeModel ? editorModelFor(lead, config) : null;
      return JSON.stringify({ ts, phase: 'AGENT_USAGE', message: `${a.lead}: ${usageEngine} ${m || 'session model'} (editor run ${id})`, worker: a.lead, engine: usageEngine, model: m, tier: null, ok: true, tokens: null, usd: 0, ms: 0, run: id });
    });
    fs.appendFileSync(FILES.log, `${lines.join('\n')}\n`);
    const t = usageTodayLine(config);
    console.log(`AI: ${plan.assignments.length} ${editorName} agent(s) for this run · today: ${t}\n`);
  }
  run.interfaceContract = [run.interfaceContract, typeof plan.interfaceContract === 'string' ? plan.interfaceContract.slice(0, 4000) : ''].filter(Boolean).join('\n');
  run.assignments = plan.assignments.map((a) => ({ lead: a.lead, goal: a.goal.trim(), files: a.files }));
  run.status = 'DELEGATED'; run.delegatedAt = new Date().toISOString();
  saveRun(run);
  const short = (g) => { const t = String(g || '').replace(/\s+/g, ' ').trim(); return t.length > 40 ? `${t.slice(0, 37)}…` : t; };
  console.log(`DELEGATION OK for run ${id}: ${run.assignments.map((a) => `${a.lead}${a.goal ? ` · ${short(a.goal)}` : ''} → ${a.files.join(', ')}`).join('  |  ')}\n`);
  if (contractRule === 'recommended' && !run.doneContract) console.log(`Note: no done contract for this run (recommended): the reviewer will judge without an agreed list. Next time: node .harness/visible.mjs contract <RUN_ID> --prompt before assign.\n`);
  console.log(`Start these ${run.assignments.length} agent(s) NOW, all in ONE message (Agent tool, parallel). Use exactly these prompts:\n`);
  for (const a of run.assignments) {
    const lead = leads.find((l) => l.id === a.lead);
    console.log(`===== agent: ${a.lead}   (subagent_type: "${a.lead}", description: "${a.lead}: ${a.goal.replace(/\s+/g, ' ').slice(0, 50)}") =====`);
    console.log(leadPrompt(run, lead, a, roles, skills));
    console.log('');
  }
}

/**
 * How many tests the check skipped, read from the common test reporters (node:test TAP and spec, Jest, Vitest,
 * Playwright, Mocha). A skipped test is not a passed test: a visual test that skips because a browser is missing
 * proves nothing, so the report says so.
 */
function countSkipped(out) {
  let n = 0;
  for (const re of [/^# (?:skipped|todo) (\d+)/gm, /^ℹ (?:skipped|todo) (\d+)/gm, /(\d+) (?:skipped|pending|todo)\b/gi]) {
    for (const m of String(out).matchAll(re)) n += Number(m[1]);
    if (n) return n;
  }
  return 0;
}

/** Changed files that render as UI: tests passing does not mean they look right. */
/** A check that opens a real browser (so a broken page script or layout can fail it). */
const BROWSER_CHECK = /playwright|puppeteer|cypress|webdriver|selenium|e2e|visual|screenshot|lighthouse/i;

function runCheck(run) {
  const r = spawnSync(run.check.cmd, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: config.verifyTimeoutMs || 600000, maxBuffer: 32 * 1024 * 1024 });
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim();
  const skipped = countSkipped(out);
  return { ok: r.status === 0, skipped, text: r.status === 0 ? `PASS (exit 0)${skipped ? `, ${skipped} test(s) SKIPPED` : ''}` : `FAIL (exit ${r.status ?? 'timeout'})\n${out.split('\n').slice(-25).join('\n')}` };
}

function verify() {
  const run = loadRun(positional[0]);
  if (!['DELEGATED', 'FAILED', 'REVIEW_BLOCKED'].includes(run.status)) die(`Run ${run.id} is ${run.status}; it can only be verified after assign (DELEGATED), after a failed verify, or after the judge blocked it (REVIEW_BLOCKED).`);
  if (run.status === 'REVIEW_BLOCKED') { delete run.reviews; delete run.visual; delete run.evidence; fs.rmSync(path.join(runDir(run.id), 'judge.md'), { force: true }); } // the code changed: it needs a fresh judge verdict
  const prevTrace = run.lastVerify && !run.lastVerify.passed ? (run.lastVerify.trace || run.lastVerify.check || '') : '';
  const shots = screenshotArgs(run);
  const reportsIn = readInput({ inline: flag('--reports'), fileFlags: ['--reports-file', '--file'], stdin: has('--stdin'), what: 'agent reports JSON' });
  let reports = {}; let reportsWarning = '';
  if (reportsIn.raw !== undefined) {
    try { const r = parseJsonText(reportsIn.raw, 'agent reports (--reports)', `node .harness/visible.mjs verify ${run.id}`, `.harness/visible/${run.id}/reports.json`, '--reports-file'); reports = r && typeof r === 'object' && !Array.isArray(r) ? r : {}; if (!Object.keys(reports).length) reportsWarning = 'The agent reports must be a JSON object like {"lead-dev":"one-line report"}; they were ignored.'; } catch (e) { reportsWarning = `${e.message}\nThe agent reports were ignored; the check still runs.`; } // a malformed summary never blocks the real check
  }
  if (reportsWarning) console.error(`⚠ ${reportsWarning}`);
  run.cycles += 1;
  const scopeGlobs = run.userAllowed?.length ? run.userAllowed : (run.charter?.allowedPaths || []);
  const snap = () => snapshot(scopeGlobs, run.baseline.files, Boolean(run.baseline.scoped), run.baseline.head || null).map;
  const headNow = run.baseline.head ? gitHead(ROOT) : null;
  const headMoved = Boolean(run.baseline.head && headNow && headNow !== run.baseline.head);
  const cur = snap();
  const d = diffSnapshots(run.baseline.files, cur);
  const violations = []; const violating = [];
  const leads = run.leads || [];
  const hasQaLead = leads.some((l) => String(l.role).toUpperCase() === 'QA_AUDITOR');
  for (const f of d.all) {
    const owner = run.assignments.find((a) => {
      if (!inside(f, a.files)) return false;
      const lead = leads.find((l) => l.id === a.lead);
      return !lead || !leads.length || leadOwns(lead, f, leads);
    });
    if (!owner) { violations.push(`${f}: not inside any lead's assigned files`); violating.push(f); continue; }
    const ownerLead = leads.find((l) => l.id === owner.lead);
    if (ownerLead && hasQaLead && String(ownerLead.role).toUpperCase() !== 'QA_AUDITOR' && isTestFilePath(f)) {
      violations.push(`${f}: test file may only be owned by lead-qa`);
      violating.push(f);
      continue;
    }
    if (matchesAny(f, run.charter.forbiddenPaths)) { violations.push(`${f}: forbidden by the charter`); violating.push(f); continue; }
    if (run.autonomous && run.charter.allowedPaths.length && !matchesAny(f, run.charter.allowedPaths)) { violations.push(`${f}: outside the charter's allowed paths`); violating.push(f); }
  }
  const reverted = []; const revertFailed = [];
  if (violating.length) { const r = restoreFiles(run, violating); reverted.push(...r.restored); revertFailed.push(...r.failed); }
  const changes = d.all.filter((f) => !violating.includes(f) || revertFailed.includes(f)).map((f) => `${d.added.includes(f) ? '+' : d.deleted.includes(f) ? '-' : '~'} ${f}`);
  let check = { ok: false, text: 'not run (fix the violations first)' };
  let checkCreated = [];
  if (!violations.length) {
    const before = snap();
    check = runCheck(run);
    // files the check itself wrote (a build output such as dist/) that git does not ignore: they would be committed
    // by accident, and the next verify would count them as out-of-scope changes
    checkCreated = Object.keys(snap()).filter((f) => !(f in before));
  }
  // UI that a person can look at: not test files and not docs (isReviewableFile), so a QA-only change to Button.test.tsx never needs a visual review
  const uiFiles = d.all.filter((f) => !violating.includes(f) && isUiFile(f) && isReviewableFile(f));
  // Quality signals a passing check cannot give by itself:
  // - test files changed AFTER the previous failed check (were the tests fixed, or weakened until they passed?)
  // - test files that existed before the run and were deleted during it
  const testsChangedAfterFail = run.cycleSnapshot ? diffSnapshots(run.cycleSnapshot, cur).all.filter((f) => isTestFilePath(f) && !violating.includes(f)) : [];
  const testsDeleted = d.deleted.filter((f) => isTestFilePath(f) && !violating.includes(f));
  const isBugFix = Boolean(run.bugfix || /\b(fix|bug|broken|regress|error|crash|fail)\b/i.test(run.goal || ''));
  const cleanChanged = d.all.filter((f) => !violating.includes(f) && !d.deleted.includes(f));
  const auditBase = Object.fromEntries(cleanChanged.filter((f) => f in run.baseline.files).map((f) => [f, run.baseline.files[f]]));
  const auditCur = Object.fromEntries(cleanChanged.filter((f) => f in cur).map((f) => [f, cur[f]]));
  const baselineDir = run.baseline?.rollbackAvailable && run.baseline?.dir ? path.join(ROOT, run.baseline.dir) : null;
  const devIds = run.assignments.map((a) => a.lead).filter((id) => {
    const l = leads.find((x) => x.id === id);
    const r = String(l?.role || '').toUpperCase();
    return r === 'DEV_ENGINEER' || (!r && id === 'lead-dev');
  });
  const audit = auditPatchSignals({ baseFiles: auditBase, curFiles: auditCur, root: ROOT, baselineDir, testsChangedAfterFail, reports, cycle: run.cycles, isBugFix, devIds });
  const safety = scanPatchSafety({ baseFiles: auditBase, curFiles: auditCur, root: ROOT, baselineDir });
  // Edit attribution audit: compare PreToolUse edits.jsonl (when recorded) against lead file ownership
  const attributionWarnings = [];
  const editsLogPath = path.join(runDir(run.id), 'edits.jsonl');
  if (fs.existsSync(editsLogPath)) {
    const seenAttr = new Set();
    const touchedLeads = new Set();
    const attributedLeads = new Set();
    try {
      for (const line of fs.readFileSync(editsLogPath, 'utf8').split(/\r?\n/).filter(Boolean)) {
        let ev; try { ev = JSON.parse(line); } catch { continue; }
        const f = String(ev.file || '');
        if (!f || !cleanChanged.includes(f)) continue;
        const owner = run.assignments.find((a) => {
          if (!inside(f, a.files)) return false;
          const lead = leads.find((l) => l.id === a.lead);
          return !lead || !leads.length || leadOwns(lead, f, leads);
        });
        if (!owner) continue;
        touchedLeads.add(owner.lead);
        const actor = String(ev.agent || '');
        if (actor && actor !== 'orchestrator-or-unknown') {
          attributedLeads.add(actor.toLowerCase());
          if (actor.toLowerCase() !== owner.lead.toLowerCase()) {
            const msg = `${f} was assigned to ${owner.lead}, but PreToolUse recorded edit by "${actor}"`;
            if (!seenAttr.has(msg)) { seenAttr.add(msg); attributionWarnings.push(msg); }
          }
        }
      }
      if (run.assignments.length > 1 && touchedLeads.size >= 2 && attributedLeads.size === 0) {
        attributionWarnings.push(`Multi-lead run (${[...touchedLeads].join(', ')}) had no per-lead agent identity in PreToolUse logs (all recorded as orchestrator-or-unknown) — confirm separate subagents were launched rather than simulated in one session`);
      }
    } catch { /* attribution log is best-effort */ }
  }
  if (Object.keys(reports).length > 0 && run.assignments.length > 1) {
    const missingReports = run.assignments.filter((a) => {
      if (reports[a.lead]) return false;
      const lead = leads.find((l) => l.id === a.lead);
      return cleanChanged.some((f) => inside(f, a.files) && (!lead || !leads.length || leadOwns(lead, f, leads)));
    }).map((a) => a.lead);
    if (missingReports.length) {
      attributionWarnings.push(`Assigned lead(s) changed files but had no report in --reports: ${missingReports.join(', ')}`);
    }
  }
  // Worker canary (1.0.72, R12): a report without its check word is a sign the lead may have skipped other instructions.
  const canaryMissing = workerCanaryOn(config) ? missingCanaries(run.id, reports) : [];
  const checksPassed = !violations.length && check.ok && !safety.blocked;
  // Done contract → tests: which "test" criteria a test changed in this run names (C1, C2…), shown to the human and the judge.
  // Under strictness strict (the owner's choice) it is a gate: a "test" criterion that no changed test names fails verify.
  const changedTests = checksPassed && run.doneContract?.criteria?.length ? cleanChanged.filter((f) => f in cur && isTestFilePath(f)).map((f) => {
    try { const p = path.join(ROOT, f); return { file: f, text: fs.statSync(p).size <= 512 * 1024 ? fs.readFileSync(p, 'utf8') : '' }; } catch { return { file: f, text: '' }; }
  }) : [];
  const contractTrace = checksPassed && run.doneContract?.criteria?.length ? traceContract(run.doneContract, changedTests) : { items: [], missing: [], lines: [] };
  const traceGate = strictnessRules(run.strictness).trace === 'gate' && contractTrace.missing.length > 0;
  const traceFailure = traceGate ? `DONE_CONTRACT_TRACE: strictness strict needs a test for every criterion checked by "test", but no test changed in this run names ${contractTrace.missing.join(', ')}. lead-qa: add the test, or start the name of the existing test that proves it with the id (for example "${contractTrace.missing[0]} …") in an assigned test file, then verify again.` : '';
  const passed = checksPassed && !traceGate;
  // Instructions an agent planted in a file (non-blocking: shown to the judge and the human)
  const planted = scanAddedInjection(cleanChanged.filter((f) => f in cur).map((f) => {
    const read = (p) => { try { const st = fs.statSync(p); return st.size <= 512 * 1024 ? fs.readFileSync(p, 'utf8') : ''; } catch { return ''; } };
    return { file: f, before: baselineDir ? read(path.join(baselineDir, f)) : '', after: read(path.join(ROOT, f)) };
  }));
  // LLM judge gate: a passing code change is not DONE until the reviewer judge approves it (config.review)
  const policy = reviewPolicy(config);
  // strict: every change is judged (docs-only and test-only too); a done contract is always judged against (the reviewer agreed to it)
  const judgeAll = strictnessRules(run.strictness).judgeEveryChange || Boolean(run.doneContract);
  const needJudge = passed && (policy.required || judgeAll) && d.all.some((f) => !violating.includes(f) && (judgeAll || isReviewableFile(f)));
  delete run.reviews; fs.rmSync(path.join(runDir(run.id), 'judge.md'), { force: true });
  run.reviewRequired = needJudge;
  // Review lenses (R9): a big code change also gets the reviewer in narrow, parallel lenses (tests, performance).
  // standard recommends them, strict requires them, light skips them.
  const lensRule = strictnessRules(run.strictness).lenses || 'off';
  run.lenses = needJudge && lensRule !== 'off' ? pickLenses(d.all.filter((f) => !violating.includes(f)), config) : [];
  run.lensesRequired = run.lenses.length > 0 && lensRule === 'required';
  // Visual gate: a passing check cannot show that changed UI looks right. Until a human confirms it, or a screenshot is attached
  // as evidence, the run is not DONE (config.review.visual: false turns the gate off).
  delete run.visual;
  run.uiChanged = passed && uiFiles.length > 0; // the rubric: craft may not be "n/a" on a UI change (even when the gate is off)
  run.uiFiles = run.uiChanged ? uiFiles : [];
  run.visualRequired = run.uiChanged && policy.visual;
  // Evidence types (1.0.63): a done-contract criterion that needs browser or human evidence is not done on a passing check
  // or a reviewer's word. A passing browser test that names it counts; otherwise a screenshot or a person closes it. An
  // agent without a browser hands it to the other side in HANDOFF.md.
  delete run.evidence; delete run.evidenceHandoff;
  const needs = passed ? evidenceNeeds(run.doneContract, run.strictness) : [];
  run.evidenceNeeded = needs;
  if (needs.length && BROWSER_CHECK.test(run.check.cmd)) {
    for (const n of needs.filter((x) => x.evidence === 'browser')) {
      const files = testsNaming(n.id, changedTests);
      if (files.length) (run.evidence ||= {})[n.id] = { how: 'browser-test', at: new Date().toISOString(), files: files.slice(0, 5) };
    }
  }
  const browser = browserAvailability();
  const evidenceOpen = evidenceMissing(run);
  if (evidenceOpen.length && !browser.available) {
    try {
      const r = handOffChecks(evidenceOpen.map((n) => ({ key: `${run.id}/${n.id}`, evidence: n.evidence, text: `${n.criterion} — check: ${n.how}` })), { from: browser.side });
      run.evidenceHandoff = { at: new Date().toISOString(), keys: evidenceOpen.map((n) => `${run.id}/${n.id}`), fresh: r.fresh };
    } catch (e) { run.evidenceHandoffError = String(e.message || e).slice(0, 200); }
  }
  const maxCycles = config.maxCycles ?? 3;
  const halted = !passed && run.cycles >= maxCycles;
  let autoRolledBack = false;
  if (halted) { const r = restoreFiles(run, diffSnapshots(run.baseline.files, snap()).all); autoRolledBack = r.failed.length === 0 && run.baseline.rollbackAvailable; }
  run.status = passed ? 'PASSED' : halted ? 'HALTED_HITL_REQUIRED' : 'FAILED';
  delete run.pendingJobId;
  const rawTrace = !passed ? [
    ...violations,
    ...safety.blocking.map((b) => `PATCH_SAFETY: ${b}`),
    ...(check.ok ? [] : [check.text]),
    ...(traceFailure ? [traceFailure] : [])
  ].filter(Boolean).join('\n') : '';
  const diagnosis = !passed ? diagnoseVerifyFailure(rawTrace, {
    previousTrace: prevTrace,
    targetFiles: run.assignments.flatMap((a) => a.files || []),
    subtasks: run.assignments.map((a) => ({ id: a.lead, targetFiles: a.files || [] })),
    verifyCmd: run.check?.cmd || ''
  }) : null;
  const failSummary = !passed ? String(violations[0] || safety.blocking[0] || (check.ok ? traceFailure : '') || check.text.split('\n')[0]).replace(/\s+/g, ' ').slice(0, 180) : '';
  if (!passed && !run.firstFailureSummary) run.firstFailureSummary = failSummary;
  if (!passed) run.lastFailureSummary = failSummary;
  run.lastVerify = {
    at: new Date().toISOString(),
    passed,
    violations,
    reverted,
    check: check.text,
    antiCheatSignals: audit.signals,
    ...(attributionWarnings.length ? { attributionWarnings } : {}),
    ...(canaryMissing.length ? { canaryMissing } : {}),
    patchSafety: { blocking: safety.blocking, warnings: safety.warnings },
    plantedInstructions: planted,
    changed: cleanChanged.slice(0, 200),
    ...(contractTrace.lines.length ? { contractTrace: contractTrace.lines } : {}),
    ...(traceGate ? { traceGate: contractTrace.missing } : {}),
    ...(diagnosis ? { diagnosis } : {}),
    ...(rawTrace ? { trace: clipErrorTrace(rawTrace, 4000) } : {})
  };
  if (passed || halted) delete run.cycleSnapshot; else run.cycleSnapshot = snap(); // what the project looked like when this check failed
  run.lastVerify.skipped = check.skipped || 0; run.lastVerify.needsVisualReview = passed && uiFiles.length > 0;
  const v = {
    status: run.status,
    changes,
    violations,
    reverted,
    revertFailed,
    checkResult: check.text,
    reports,
    autoRolledBack,
    skipped: check.skipped || 0,
    uiFiles,
    checkCreated,
    browserCheck: BROWSER_CHECK.test(run.check.cmd),
    testsChangedAfterFail,
    testsDeleted,
    antiCheatSignals: audit.signals,
    attributionWarnings,
    canaryMissing,
    patchSafety: { blocking: safety.blocking, warnings: [...safety.warnings, ...planted] },
    diagnosis,
    headMoved: headMoved ? { from: run.baseline.head.slice(0, 7), to: headNow.slice(0, 7) } : null
  };
  const text = reportText(run, v);
  fs.writeFileSync(path.join(runDir(run.id), 'report.md'), `${text}\n`);
  saveRun(run);

  if (passed && run.backlogId) {
    updateBacklogItem(run.backlogId, needJudge || run.visualRequired || evidenceOpen.length
      ? { status: 'IN_PROGRESS', awaitingJudge: needJudge || undefined, awaitingVisual: run.visualRequired || undefined, awaitingEvidence: evidenceOpen.length ? evidenceOpen.map((n) => n.id) : undefined, cyclesUsed: run.cycles, visibleRun: run.id }
      : { status: 'DONE', completedAt: new Date().toISOString(), result: 'VERIFIED', cyclesUsed: run.cycles, visibleRun: run.id, awaitingJudge: undefined, awaitingVisual: undefined, awaitingEvidence: undefined });
  }
  if (halted && run.backlogId) updateBacklogItem(run.backlogId, { status: 'BLOCKED', blockedReason: `HALTED_HITL_REQUIRED after ${run.cycles} cycles: ${violations[0] || safety.blocking[0] || check.text.split('\n')[0]}` });
  const recordAuto = (config.memory || {}).autoLessons !== false && !String(run.id).startsWith('V-test');
  if (recordAuto) {
    try {
      if (violations.length) remember(`Scope violation in "${run.title}": ${violations.slice(0, 2).join('; ').replace(/\s+/g, ' ').slice(0, 180)} — keep edits inside assigned files (tests belong to lead-qa).`, FILES.autoLessons);
      if (safety.blocking.length) remember(`Patch safety block in "${run.title}": ${safety.blocking[0].replace(/\s+/g, ' ').slice(0, 180)} — remove secrets or conflict markers before verifying.`, FILES.autoLessons);
      if (audit.signals.length) remember(`Quality/root-cause signal in "${run.title}": ${audit.signals[0].replace(/\s+/g, ' ').slice(0, 180)} — fix root cause cleanly without skipped tests or empty catches.`, FILES.autoLessons);
    } catch { /* memory is best effort */ }
  }
  if (passed || halted) {
    try {
      recordSession({
        taskId: run.id, title: run.title, result: passed ? 'VERIFIED' : 'HALTED_HITL_REQUIRED', cycles: run.cycles, maxCycles, goal: run.goal,
        engine: `${editorDisplayName(run.editor || 'claude-code')} editor agents`, verifyCmd: run.check.cmd, verifySource: run.check.source, planner: `editor workflow: ${run.orchestrator} → ${run.assignments.map((a) => a.lead).join(', ')}`,
        team: { orchestrator: run.orchestrator, assignments: run.assignments.map((a) => ({ lead: a.lead, goal: a.goal, files: a.files, workers: [{ id: a.lead, files: a.files }] })) },
        subtasks: run.assignments.map((a) => ({ id: a.lead, targetFiles: a.files, prompt: a.goal })), errors: passed ? [] : [rawTrace || violations.join('\n') || check.text],
        outputs: Object.entries(reports).map(([id, output]) => ({ id, output })), finishedAt: new Date().toISOString()
      });
      if (recordAuto && passed && run.cycles > 1) remember(`"${run.title}": first attempt failed (${run.firstFailureSummary || run.lastFailureSummary || 'earlier check failure'}) — passed after ${run.cycles} cycles. Check for this earlier next time.`, FILES.autoLessons);
      if (recordAuto && !passed) remember(`"${run.title}": editor run ${run.status} — ${(violations[0] || safety.blocking[0] || check.text.split('\n')[0]).replace(/\s+/g, ' ').slice(0, 200)}. Needs a human decision before retrying.`, FILES.autoLessons);
    } catch { /* memory is best effort */ }
  }
  if (run.baseline.dir && ((passed && !needJudge && !run.visualRequired && !evidenceOpen.length) || (halted && autoRolledBack)) && fs.existsSync(path.join(ROOT, run.baseline.dir))) {
    fs.rmSync(path.join(ROOT, run.baseline.dir), { recursive: true, force: true });
    if (halted && autoRolledBack) { run.baseline.rollbackAvailable = false; run.baseline.autoRolledBack = true; saveRun(run); }
  }
  console.log(text);
  if (reportsWarning) console.log(`\n⚠ ${reportsWarning.split('\n')[0]}`);
  if (run.status === 'FAILED') printRetryPrompts(run, diagnosis, check);
  if (shots) {
    if (!passed) console.log('\nScreenshot not attached: the check did not pass. Fix it, verify again, then attach the screenshot.');
    else if (!run.visualRequired && !evidenceOpen.some((n) => n.evidence === 'browser')) console.log('\nScreenshot not needed: no UI file changed (or the visual gate is off) and no done-contract criterion waits for a browser, so nothing was attached.');
    else { const r = attachEvidence(run, shots.files, shots.note); if (r.ok) afterVisual(run, r.how); else console.log(`\nScreenshot evidence refused (the verify result above still stands; nothing visual recorded):\n  - ${r.reasons.join('\n  - ')}`); }
  }
  process.exit(passed ? 0 : 1);
}

/** --screenshot/--note given to verify: checked BEFORE the check runs, so a typo never costs a whole verify. */
function screenshotArgs(run) {
  if (!given('--screenshot')) return null;
  const files = String(flag('--screenshot') || '').split(',').map((x) => x.trim()).filter(Boolean);
  const note = String(flag('--note') || '').replace(/\s+/g, ' ').trim();
  if (!files.length || note.length < 10) die(`Give the evidence with verify: --screenshot <file.png>[,<file2.png>] --note "<what it shows: width, theme, state>" (at least 10 characters). Nothing was checked.`);
  const missing = files.filter((f) => !fs.existsSync(path.resolve(f)));
  if (missing.length) die(`Screenshot not found: ${missing.join(', ')}. Nothing was checked (run ${run.id} is unchanged).`);
  return { files, note };
}

/**
 * Self-healing after a failed check: one ready-made retry prompt per responsible lead (its original scope and skills,
 * the diagnosis, the end of the check output, and the root-cause rule), printed and saved next to the run. The
 * orchestrator no longer has to work out what to send whom; a repeat of the same error says to change approach.
 */
function printRetryPrompts(run, diagnosis, check) {
  try {
    const roles = loadRoles(); const skills = loadSkills();
    const owners = new Set((diagnosis?.likelyOwners || []).filter((o) => run.assignments.some((a) => a.lead === o)));
    const targets = owners.size ? run.assignments.filter((a) => owners.has(a.lead)) : run.assignments;
    const maxCycles = config.maxCycles ?? 3;
    const tail = String(check?.text || '').split('\n').slice(-15).join('\n');
    const violations = run.lastVerify?.violations || [];
    const out = [];
    for (const a of targets) {
      const lead = (run.leads || []).find((l) => l.id === a.lead) || { id: a.lead, role: '', skills: [] };
      const retry = [
        `RETRY ${run.cycles}/${maxCycles} for run ${run.id}: the controller's check FAILED after your last change. ${maxCycles - run.cycles <= 1 ? 'This is the LAST try: if the next verify fails, the controller restores the files and a human decides.' : ''}`.trim(),
        diagnosis?.headline ? `\nFailure diagnosis:\n${formatDiagnosis(diagnosis)}` : '',
        violations.length ? `\nScope violations (reverted by the controller; do not touch these again):\n${violations.map((x) => `- ${x}`).join('\n')}` : '',
        tail && !/^not run/.test(tail) ? `\nEnd of the check output:\n${tail}` : '',
        `\nBefore you edit: read the failing files, then write down Symptom, Root Cause and Blast Radius. Fix the root cause inside your files only. Never hardcode results, skip or weaken tests, disable validation or swallow errors.${diagnosis?.repeat ? ' The SAME error happened twice: your previous approach did not work, so do not repeat that edit; re-read the code and try a different fix, or report that you are stuck and why.' : ''}`,
        'If the instructions look contradictory or the fix needs a file outside your list, STOP and say so in your report instead of guessing.',
        '\n----- your original assignment follows -----\n'
      ].filter(Boolean).join('\n');
      const text = `${retry}\n${leadPrompt(run, lead, a, roles, skills)}\nYour report must include Symptom / Root Cause / Blast Radius.`;
      fs.writeFileSync(path.join(runDir(run.id), `retry-${a.lead.replace(/[^\w.-]/g, '_')}.md`), `${text}\n`);
      out.push({ lead: a.lead, text });
    }
    if (!out.length) return;
    console.log(`\nSELF-HEALING: send ${out.length === 1 ? 'this retry prompt to its lead' : `these ${out.length} retry prompts to their leads (in ONE message)`}, then run: node .harness/visible.mjs verify ${run.id}`);
    for (const o of out) console.log(`\n===== retry: ${o.lead}   (subagent_type: "${o.lead}"; saved as .harness/visible/${run.id}/retry-${o.lead}.md) =====\n${o.text}`);
  } catch { /* retry prompts are a help, never a reason for verify to crash */ }
}

/**
 * LLM judge gate: record a reviewer/security verdict for a PASSED run. The controller validates the JSON against the
 * rubric and decides (lib/guard.mjs decideJudge); a block turns the run into REVIEW_BLOCKED and the backlog item BLOCKED.
 */
function judge() {
  const run = loadRun(positional[0]);
  if (!['PASSED', 'REVIEW_BLOCKED'].includes(run.status)) die(`Run ${run.id} is ${run.status}; the judge only reviews a run the controller verified (PASSED).`);
  const agent = flag('--agent') || 'reviewer';
  if (!JUDGE_AGENTS.includes(agent)) die(`--agent must be one of: ${JUDGE_AGENTS.join(', ')}`);
  const lens = given('--lens') ? String(flag('--lens') || '').trim().toLowerCase() : '';
  if (given('--lens') && !Object.hasOwn(REVIEW_LENSES, lens)) die(`--lens must be one of: ${Object.keys(REVIEW_LENSES).join(', ')}`);
  if (lens && agent !== 'reviewer') die('--lens is a focus for the reviewer; the security agent has its own review (--agent security, no lens).');
  if (has('--prompt')) { console.log(judgePrompt(run, { agent, lens })); return; }
  const key = lens ? lensKey(lens) : agent;
  let raw = flag('--verdict');
  if (given('--file')) raw = readInput({ fileFlags: ['--file'], what: 'judge verdict' }).raw;
  if (raw === '-' || has('--stdin')) raw = readInput({ inline: '-', what: 'judge verdict' }).raw;
  if (!raw) die(`Give the judge's verdict with --verdict '<json or full report>', --file <path> or --stdin (pipe it).\n${JUDGE_FORMAT}`);
  const parsedVerdict = parseJudgeVerdict(raw, { agent });
  const { verdict } = parsedVerdict;
  const errors = [...parsedVerdict.errors];
  const contractCheck = agent === 'reviewer' && !lens && verdict ? checkContractAnswer(run.doneContract, verdict.contract) : { errors: [], unmet: [], items: [] };
  if (contractCheck.errors.length) { errors.push(...contractCheck.errors); die(`INVALID VERDICT from ${agent} (nothing recorded; ask the agent to answer in the required format):\n  - ${errors.join('\n  - ')}\n${JUDGE_FORMAT}\n${CONTRACT_VERDICT_FORMAT}`); }
  if (!verdict) die(`INVALID VERDICT from ${agent} (nothing recorded; ask the agent to answer in the required format):\n  - ${errors.join('\n  - ')}\n${JUDGE_FORMAT}${run.doneContract && agent === 'reviewer' ? `\n${CONTRACT_VERDICT_FORMAT}` : ''}`);
  const minScore = Number.isInteger(config.review?.minScore) ? config.review.minScore : JUDGE_DEFAULT_MIN_SCORE;
  const decision = decideJudge(verdict, { minScore, ui: Boolean(run.uiChanged), agent: key });
  if (contractCheck.unmet.length) { decision.reasons.push(`done contract not met: ${contractCheck.unmet.join(', ')}`); decision.approved = false; }
  if (contractCheck.items.length) verdict.contract = contractCheck.items; else delete verdict.contract;
  // A reviewer's "met" is not browser or human evidence (1.0.63): such a criterion stays "not checked" until that evidence exists.
  absorbHandoffChecks(run);
  const unseen = contractCheck.items.filter((i) => i.met && evidenceMissing(run).some((n) => n.id === i.id));
  for (const i of unseen) i.notChecked = evidenceMissing(run).find((n) => n.id === i.id).evidence === 'human' ? 'not looked at by a person' : 'not checked in a browser';
  run.reviews = { ...(run.reviews || {}), [key]: { at: new Date().toISOString(), ...verdict, approved: decision.approved, reasons: decision.reasons } };
  const blockedBy = Object.entries(run.reviews).filter(([, r]) => !r.approved).map(([a]) => a);
  run.status = blockedBy.length ? 'REVIEW_BLOCKED' : 'PASSED';
  saveRun(run);
  const text = Object.entries(run.reviews).map(([a, r]) => formatJudge(a, r, { approved: r.approved, reasons: r.reasons })).join('\n\n');
  fs.writeFileSync(path.join(runDir(run.id), 'judge.md'), `${text}\n`);
  if (run.backlogId) {
    if (blockedBy.length) updateBacklogItem(run.backlogId, { status: 'BLOCKED', blockedReason: `REVIEW_BLOCKED by ${blockedBy.join(', ')}: ${run.reviews[blockedBy[0]].reasons[0]}. Fix, then verify run ${run.id} again.` });
    else if (judgeApproved(run)) updateBacklogItem(run.backlogId, { awaitingJudge: undefined, blockedReason: undefined });
  }
  if (!blockedBy.length) completeIfReviewed(run);
  if (!decision.approved && (config.memory || {}).autoLessons !== false && !String(run.id).startsWith('V-test')) {
    try { remember(`Judge (${key}) blocked "${run.title}": ${decision.reasons[0]}${verdict.findings[0] ? ` — ${verdict.findings[0].issue.slice(0, 120)}` : ''}.`, FILES.autoLessons); } catch { /* memory is best effort */ }
  }
  console.log(text);
  console.log(blockedBy.length
    ? `\nREVIEW_BLOCKED: send the findings to the responsible lead, then run: node .harness/visible.mjs verify ${run.id} (and judge it again).`
    : judgeApproved(run) && visualPending(run) ? `\nJUDGE APPROVED, but the run is NOT DONE: the changed UI still needs a visual review. ${gateHow(run)}`
    : judgeApproved(run) && evidencePending(run) ? `\nJUDGE APPROVED, but the run is NOT DONE.${unseen.length ? ` The reviewer says ${unseen.map((i) => i.id).join(', ')} ${unseen.length > 1 ? 'are' : 'is'} met, but that is not evidence from a browser or a person.` : ''}\n${evidenceLines(run, { plain: Boolean(run.plain) }).join('\n')}`
    : judgeApproved(run) ? '\nJUDGE APPROVED: the human reviews the diff and decides whether to commit.'
    : !run.reviews.reviewer ? '\nRecorded. The reviewer verdict is still needed: node .harness/visible.mjs judge ' + run.id + ' --agent reviewer --file <report>'
    : `\nRecorded. Still needed (strictness strict, big change): the review lens${lensesPending(run).length > 1 ? 'es' : ''} ${lensesPending(run).join(', ')} (node .harness/visible.mjs judge ${run.id} --prompt --lens <name>, then judge ${run.id} --lens <name> --file <report>).`);
  process.exit(blockedBy.length ? 1 : 0);
}

/** The ready-made prompt for a read-only judge (the reviewer, one of its lenses, or security), so every editor asks the same way. */
function judgePrompt(run, { agent = 'reviewer', lens = '' } = {}) {
  const files = run.lastVerify?.changed?.length ? run.lastVerify.changed : (run.assignments || []).flatMap((a) => a.files || []);
  const who = lens ? `the read-only reviewer, in the ${lens.toUpperCase()} lens` : agent === 'security' ? 'the read-only security reviewer' : 'the read-only reviewer';
  const focus = lens ? `YOUR LENS (read the whole diff, but only through this lens; another reviewer covers the rest, so do not repeat general findings): ${REVIEW_LENSES[lens]}.\nScore the rubric as usual; your findings, weak points and NEEDS_FIX are about this lens.`
    : agent === 'security' ? 'Focus: input handling, auth and permissions, file and network access, secrets, injection, and dependencies.' : '';
  return [`You are ${who} for editor run ${run.id}. Read only: never edit, create or delete a file.`,
    UNTRUSTED_CONTENT_RULE,
    `The owner's goal: ${run.goal || run.title}`,
    run.acceptanceCriteria?.length ? `Acceptance criteria:\n${run.acceptanceCriteria.map((c) => `- ${c}`).join('\n')}` : '',
    `Changed files (read each one and its git diff):\n${files.map((f) => `- ${f}`).join('\n') || '- (see git diff)'}`,
    `The controller's check passed: ${run.check?.cmd || '(none)'}. A passing check is not proof that the change is good.`,
    run.lastVerify?.canaryMissing?.length ? `Look closer: ${canaryNote(run.lastVerify.canaryMissing)}` : '',
    focus,
    reviewRulesBlock(run, files),
    run.doneContract?.criteria?.length && agent === 'reviewer' && !lens ? `${formatContract(run.doneContract, { heading: 'Done contract (answer every criterion):' }).join('\n')}${run.lastVerify?.contractTrace?.length ? `\n${run.lastVerify.contractTrace.join('\n')}` : ''}\n${CONTRACT_VERDICT_FORMAT}` : '',
    JUDGE_FORMAT].filter(Boolean).join('\n\n');
}

/** The project's REVIEW.md rules for this run's changed files, from the commit the run started from (1.0.68). */
function reviewRulesBlock(run, files) {
  const r = reviewRules({ root: ROOT, changed: files, ref: run.baseline?.head || 'HEAD' });
  return [r.text, ...r.notes.map((n) => `Note on review rules: ${n}`)].filter(Boolean).join('\n\n');
}

/** A run is DONE once the judge (when required) approved and the visual gate (when UI changed) is open: close the backlog item and drop the baseline copy. */
function completeIfReviewed(run) {
  absorbHandoffChecks(run);
  if (!reviewComplete(run)) return false;
  if (run.backlogId) updateBacklogItem(run.backlogId, { status: 'DONE', completedAt: new Date().toISOString(), result: run.reviewRequired ? 'VERIFIED+JUDGED' : 'VERIFIED', awaitingJudge: undefined, awaitingVisual: undefined, awaitingEvidence: undefined, blockedReason: undefined });
  if (run.baseline?.dir && fs.existsSync(path.join(ROOT, run.baseline.dir))) fs.rmSync(path.join(ROOT, run.baseline.dir), { recursive: true, force: true });
  return true;
}

/** Checks of this run that the other side marked done in HANDOFF.md (plan.mjs checked) count as its evidence. Returns the ids added. */
function absorbHandoffChecks(run) {
  if (!evidencePending(run)) return [];
  let done = [];
  try { done = doneChecksFor(run.id); } catch { return []; }
  const added = [];
  for (const d of done) {
    if (!(run.evidenceNeeded || []).some((n) => n.id === d.id) || run.evidence?.[d.id]?.how === 'human') continue;
    (run.evidence ||= {})[d.id] = { how: d.way === 'human' ? 'handoff-human' : 'handoff-screenshot', at: d.at, ...(d.by ? { by: d.by } : {}) };
    added.push(d.id);
  }
  if (added.length) saveRun(run);
  return added;
}

/** --criteria C2,C3 (or all that apply): which evidence needs a screenshot or a person's yes closes. */
function evidenceTargets(run, way) {
  const open = evidenceMissing(run).filter((n) => way === 'human' || n.evidence === 'browser');
  if (!given('--criteria')) return open.map((n) => n.id);
  const want = String(flag('--criteria') || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
  const bad = want.filter((id) => !(run.evidenceNeeded || []).some((n) => n.id === id));
  if (bad.length) die(`--criteria ${bad.join(', ')}: not a criterion of run ${run.id} that needs browser or human evidence (${(run.evidenceNeeded || []).map((n) => `${n.id} ${n.evidence}`).join(', ') || 'none'}).`);
  const human = want.filter((id) => way !== 'human' && run.evidenceNeeded.find((n) => n.id === id).evidence === 'human');
  if (human.length) die(`${human.join(', ')} need${human.length > 1 ? '' : 's'} a person, not a screenshot: node .harness/visible.mjs visual confirm ${run.id} --by "<name>" --criteria ${human.join(',')}`);
  return want;
}

function recordEvidence(run, ids, record) {
  for (const id of ids) (run.evidence ||= {})[id] = { ...record };
  let closed = [];
  try { closed = closeHandoffChecks(run.id, ids, { way: record.how === 'human' ? 'human' : 'screenshot', by: record.by || '', note: record.note || '' }); } catch { closed = []; }
  return closed;
}

function loadVisualRun() {
  const run = loadRun(positional[0]);
  if (run.status !== 'PASSED') die(`Run ${run.id} is ${run.status}; a visual review applies to a run the controller verified (PASSED).`);
  if (!run.visualRequired && !run.evidenceNeeded?.length) die(`Run ${run.id} changed no UI files (or the visual gate is off: config.review.visual) and no done-contract criterion needs browser or human evidence, so there is nothing to confirm.`);
  return run;
}

function afterVisual(run, how) {
  saveRun(run);
  fs.writeFileSync(path.join(runDir(run.id), 'visual.md'), `${how}\n`);
  const done = completeIfReviewed(run);
  const open = evidenceMissing(run);
  if (!done && run.backlogId) updateBacklogItem(run.backlogId, { awaitingVisual: undefined, awaitingEvidence: open.length ? open.map((n) => n.id) : undefined });
  console.log(how);
  if (run.evidenceNeeded?.length) console.log(`\n${evidenceLines(run, { plain: Boolean(run.plain) }).join('\n')}`);
  const still = [run.reviewRequired && !judgeApproved(run) ? `the reviewer judge (node .harness/visible.mjs judge ${run.id} --agent reviewer --file <report>; pass the screenshots to the reviewer so it can score craft and states)` : '', open.length ? `evidence for ${open.map((n) => `${n.id} (${n.evidence === 'human' ? 'a person' : 'a browser'})`).join(', ')}` : ''].filter(Boolean);
  console.log(done ? '\nVISUAL REVIEW OK and nothing else is pending: the run is DONE. The human reviews the diff and decides whether to commit.'
    : `\nVisual review recorded. Still needed before the run is DONE: ${still.length ? `${still.join('; and ')}.` : 'nothing else.'}`);
}

/** Visual gate: `visual attach|confirm|reject <run> …` (UI files changed, so a passing check is not enough). */
async function visual() {
  const action = positional.shift();
  if (action === 'attach') return visualAttach();
  if (action === 'confirm') return await visualConfirm();
  if (action === 'reject') return visualReject();
  die('Usage: visible.mjs visual attach <run> --screenshot <png>[,<png>] --note "<what it shows>"  |  visual confirm <run> --by "<name>"  |  visual reject <run> --reason "<what is wrong>"');
}

/** Check screenshots and copy them into the run as visual evidence. Returns { ok, how } or { ok: false, reasons }. */
function attachEvidence(run, files, note) {
  // evidence must be newer than the run and than the last change to any changed UI file: a screenshot of the old look proves nothing
  const newestUi = Math.max(0, ...(run.uiFiles || []).map((f) => { try { return fs.statSync(path.join(ROOT, f)).mtimeMs; } catch { return 0; } }));
  const since = Math.max(Date.parse(run.createdAt) || 0, newestUi);
  const checked = files.map((f) => ({ f, r: checkVisualEvidence(path.resolve(f), { since }) }));
  const bad = checked.filter((c) => !c.r.ok);
  if (bad.length) return { ok: false, reasons: bad.map((c) => c.r.reason) };
  const dir = path.join(runDir(run.id), 'visual'); fs.mkdirSync(dir, { recursive: true });
  const kept = checked.map((c, i) => {
    const to = path.join(dir, `${i + 1}-${path.basename(c.f).replace(/[^\w.-]/g, '_')}`);
    fs.copyFileSync(path.resolve(c.f), to);
    return { file: path.relative(ROOT, to).split(path.sep).join('/'), type: c.r.type, bytes: c.r.bytes, sha256: c.r.sha256, ...(c.r.width ? { width: c.r.width, height: c.r.height } : {}) };
  });
  run.visual = { ok: true, how: 'screenshot', at: new Date().toISOString(), note: note.slice(0, 300), screenshots: kept };
  const ids = run.evidenceNeeded?.length ? evidenceTargets(run, 'screenshot') : [];
  const closed = ids.length ? recordEvidence(run, ids, { how: 'screenshot', at: run.visual.at, note: note.slice(0, 300) }) : [];
  return { ok: true, how: `${ids.length ? `Browser evidence recorded for ${ids.join(', ')}${closed.length ? ` (closed in HANDOFF.md: ${closed.join(', ')})` : ''}.\n` : ''}VISUAL EVIDENCE attached to run ${run.id}: ${kept.length} screenshot(s) — "${note.slice(0, 120)}"\n${kept.map((k) => `  ${k.file} (${k.type}${k.width ? `, ${k.width}x${k.height}` : ''}, ${k.bytes} bytes)`).join('\n')}` };
}

/** Evidence path: attach screenshots of the changed UI (taken with the Playwright MCP, or by a person). */
function visualAttach() {
  const run = loadVisualRun();
  const files = String(flag('--screenshot') || '').split(',').map((x) => x.trim()).filter(Boolean);
  const note = String(flag('--note') || '').replace(/\s+/g, ' ').trim();
  if (!files.length || note.length < 10) die(`Give the evidence: --screenshot <file.png>[,<file2.png>] (PNG, JPEG or WebP taken AFTER the change) and --note "<what it shows: width, theme, state>" (at least 10 characters).\nOr, when a human has looked at it and said yes: node .harness/visible.mjs visual confirm ${run.id} --by "<name>".`);
  const r = attachEvidence(run, files, note);
  if (!r.ok) die(`Screenshot evidence refused (nothing recorded):\n  - ${r.reasons.join('\n  - ')}`);
  afterVisual(run, r.how);
}

/** Visual gate, human path: requires Claude Code ask protection or an interactive human terminal (never silent orchestrator self-approval). */
async function visualConfirm() {
  const run = loadVisualRun();
  const by = String(flag('--by') || '').replace(/\s+/g, ' ').trim();
  if (by.length < 2) die(`Say who looked at it: node .harness/visible.mjs visual confirm ${run.id} --by "<name>" [--note "<what they checked>"]. Run this only after the human said yes.`);
  const origin = checkVisualConfirmOrigin({ root: ROOT, run });
  if (!origin.ok) die(origin.reason);
  if (origin.needsPrompt && !(await askVisualConfirm(run.id, run.title))) die('Visual review confirmation cancelled (human did not confirm).');
  run.visual = { ok: true, how: 'human', confirmMethod: origin.how, at: new Date().toISOString(), by: by.slice(0, 80), note: String(flag('--note') || '').replace(/\s+/g, ' ').trim().slice(0, 300) };
  const ids = run.evidenceNeeded?.length ? evidenceTargets(run, 'human') : [];
  if (ids.length) recordEvidence(run, ids, { how: 'human', at: run.visual.at, by: run.visual.by, note: run.visual.note });
  afterVisual(run, `${ids.length ? `A person's yes recorded for ${ids.join(', ')}.\n` : ''}VISUAL REVIEW CONFIRMED by ${run.visual.by} for run ${run.id}${run.visual.note ? ` — "${run.visual.note}"` : ''}.`);
}

/** Visual gate, rejection: the UI is not good enough. Same road as a judge block: the item is BLOCKED, fix, then verify again. */
function visualReject() {
  const run = loadVisualRun();
  const reason = String(flag('--reason') || '').replace(/\s+/g, ' ').trim();
  if (reason.length < 10) die(`Say what is wrong: node .harness/visible.mjs visual reject ${run.id} --reason "<what looks wrong or is missing>" (at least 10 characters).`);
  run.status = 'REVIEW_BLOCKED'; delete run.visual; delete run.evidence;
  run.visualRejected = { at: new Date().toISOString(), reason: reason.slice(0, 400) };
  saveRun(run);
  fs.writeFileSync(path.join(runDir(run.id), 'visual.md'), `VISUAL REVIEW REJECTED for run ${run.id}: ${reason}\n`);
  if (run.backlogId) updateBacklogItem(run.backlogId, { status: 'BLOCKED', awaitingVisual: undefined, blockedReason: `VISUAL REVIEW REJECTED: ${reason.slice(0, 200)}. Fix, then verify run ${run.id} again.` });
  console.log(`VISUAL REVIEW REJECTED for run ${run.id}: ${reason}\n\nREVIEW_BLOCKED: send this to the responsible lead (lead-ux for look and feel, lead-dev for behavior), then run: node .harness/visible.mjs verify ${run.id}`);
  process.exit(1);
}

function rollback() {
  const run = loadRun(positional[0]);
  const origin = checkHumanApprovalOrigin({ root: ROOT, actionRule: 'Bash(node .harness/visible.mjs rollback:*)', commandHint: `node .harness/visible.mjs rollback ${run.id}` });
  if (!origin.ok) die(origin.reason);
  // Decide BEFORE touching any file: a restore without the baseline copy cannot bring changed files back, but it would
  // still delete every file created since the run (newer human work included).
  if (run.status === 'ROLLED_BACK') die(`Run ${run.id} was already rolled back (${run.rolledBackAt || 'earlier'}). Nothing to do.`);
  if (run.baseline?.autoRolledBack) die(`Run ${run.id} was already restored automatically when it halted. Nothing to do.`);
  if (run.status === 'PASSED') die(`Run ${run.id} PASSED, so its baseline copy was removed and newer work may be on top of it. Rolling back now could delete files. Undo it with git instead: git status / git log / git checkout -- <file>.`);
  if (!run.baseline?.rollbackAvailable || !run.baseline.dir || !fs.existsSync(path.join(ROOT, run.baseline.dir))) die(`Run ${run.id} has no baseline copy (${run.baseline?.rollbackAvailable ? 'it was removed' : 'the project was too large to copy'}). Nothing was changed. Use git to undo: git status / git checkout -- <file>.`);
  const scopeGlobs = run.userAllowed?.length ? run.userAllowed : (run.charter?.allowedPaths || []);
  const d = diffSnapshots(run.baseline.files, snapshot(scopeGlobs, run.baseline.files, Boolean(run.baseline.scoped), run.baseline.head || null).map);
  const r = restoreFiles(run, d.all);
  if (r.failed.length || !run.baseline.rollbackAvailable) die(`Could not restore everything (${run.baseline.rollbackAvailable ? `${r.failed.length} file(s) failed` : 'no baseline copy was kept: the project was too large'}). Use git to undo: git status / git checkout -- <file>.`);
  run.status = 'ROLLED_BACK'; run.rolledBackAt = new Date().toISOString(); saveRun(run);
  if (run.backlogId) updateBacklogItem(run.backlogId, { status: 'BLOCKED', blockedReason: 'ROLLED_BACK by a human. Set it READY again when it should be retried.' });
  if (fs.existsSync(path.join(ROOT, run.baseline.dir))) fs.rmSync(path.join(ROOT, run.baseline.dir), { recursive: true, force: true });
  run.baseline.rollbackAvailable = false; saveRun(run);
  console.log(`Rolled back run ${run.id}: ${r.restored.length} file(s) restored to how they were before the run.${r.restored.length ? ` The versions it replaced or removed are kept in ${revertedDirFor(run)}/.` : ''}`);
}

function propose() {
  const sid = positional[0];
  const { charter, leads } = teamOrDie();
  if (!sid) die('Usage: visible.mjs propose <auto-session> \'<tasks json>\'');
  if (!charter.autonomous) die('Autonomous mode is off in .harness/charter.md.');
  if (PLACEHOLDER.test(charter.text)) die('The charter objectives are still the placeholder text, so there is nothing to base new tasks on. Ask the owner to fill them in (.harness/charter.md, section 1).', 5);
  const runs = sessionRuns(sid);
  const remaining = charter.maxAutoTasksPerRun - runs.length;
  if (remaining <= 0) die(`Auto budget used (${runs.length}/${charter.maxAutoTasksPerRun}). Report to the human.`, 3);
  let raw = positional[1]; if (raw === '-' || raw === undefined) raw = fs.readFileSync(0, 'utf8');
  let plan; try { plan = JSON.parse(raw); } catch { die('The tasks are not valid JSON. Expected {"tasks":[{"title","goal","priority","files":[…],"acceptanceCriteria":[…],"interfaceContract":"…"}]}'); }
  const b = readBacklog(); const norm = (t) => String(t || '').toLowerCase().replace(/\W+/g, ' ').trim();
  const have = new Set(b.tasks.map((t) => norm(t.title || t.goal))); const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const added = []; const rejected = [];
  for (const [i, t] of (plan.tasks || []).entries()) {
    try {
      if (added.length >= remaining) throw new Error(`over the auto budget (${charter.maxAutoTasksPerRun} task(s) per session)`);
      if (!t.title || !String(t.title).trim()) throw new Error('no title');
      if (have.has(norm(t.title))) throw new Error('duplicate of an existing backlog item');
      if (!Array.isArray(t.files) || !t.files.length) throw new Error('no files');
      const inj = scanInjection(taskText(t));
      if (inj.length) throw new Error(`possible prompt injection (${inj.map((h) => h.reason).join('; ')})`);
      const files = t.files.map((f) => { const s = normalizeTarget(f); if (!s) throw new Error(`unsafe path "${f}"`); return s; });
      for (const f of files) {
        if (!leads.some((l) => leadOwns(l, f, leads))) throw new Error(`"${f}" is not inside any lead's scope`);
        if (matchesAny(f, charter.forbiddenPaths)) throw new Error(`"${f}" is forbidden by the charter`);
        if (charter.allowedPaths.length && !withinAll(f, charter.allowedPaths)) throw new Error(`"${f}" is outside the charter's allowed paths`);
      }
      const prio = t.priority !== undefined && t.priority !== null && t.priority !== '' && Number.isFinite(Number(t.priority)) ? Number(t.priority) : i + 1;
      added.push({ id: `AUTO-${stamp}-${i + 1}`, title: String(t.title).slice(0, 200), goal: t.goal || t.title, priority: prio, status: 'READY', source: 'orchestrator', createdAt: new Date().toISOString(),
        targetFiles: files, acceptanceCriteria: Array.isArray(t.acceptanceCriteria) ? t.acceptanceCriteria.map(String) : [], interfaceContract: typeof t.interfaceContract === 'string' ? t.interfaceContract : '',
        // an AI-suggested check is recorded only, never run (same rule as the headless controller)
        verifySuggestion: typeof t.verifySuggestion === 'string' ? t.verifySuggestion.slice(0, 300) : '' });
      have.add(norm(t.title));
    } catch (e) { rejected.push(`"${t.title || '(untitled)'}": ${e.message}`); }
  }
  if (added.length) { const fresh = readBacklog(); fresh.tasks.push(...added); writeBacklog(fresh); }
  console.log(`Added ${added.length} READY task(s)${added.length ? `: ${added.map((x) => x.id).join(', ')}` : ''}. Budget left in this session: ${remaining - added.length}.`);
  rejected.forEach((r) => console.log(`  rejected ${r}`));
  if (!added.length) process.exit(1);
}

function handoff() {
  const run = positional[0] ? loadRun(positional[0]) : findDefaultHandoffRun();
  if (!run) die('No editor-workflow runs found yet. Start one with: node .harness/visible.mjs brief --goal "…"');
  const info = inspectVisibleRun(run, config);
  if (has('--json')) {
    const { reportMd, ...restInfo } = info;
    console.log(JSON.stringify({
      run: {
        id: run.id,
        status: run.status,
        editor: run.editor || 'claude-code',
        title: run.title,
        goal: run.goal,
        backlogId: run.backlogId || null,
        cycles: run.cycles,
        check: run.check,
        userAllowed: run.userAllowed,
        acceptanceCriteria: run.acceptanceCriteria,
        interfaceContract: run.interfaceContract,
        assignments: run.assignments,
        lastVerify: run.lastVerify || null,
        pendingJobId: run.pendingJobId || null,
        resumedJobId: run.resumedJobId || null,
        baseline: { rollbackAvailable: !!run.baseline?.rollbackAvailable }
      },
      ...restInfo,
      reportMd,
      prompt: buildHandoffPrompt(run, info, config)
    }, null, 2));
    return;
  }
  if (has('--prompt')) {
    console.log(buildHandoffPrompt(run, info, config));
    return;
  }
  console.log(formatHandoffText(run, info, config));
}

function status() {
  const runs = allRuns();
  if (!runs.length) { console.log('No editor-workflow runs yet. Start one with /harness:run in Claude Code (or: node .harness/visible.mjs brief --goal "…").'); return; }
  for (const r of runs.slice(-15)) {
    const ed = r.editor && r.editor !== 'claude-code' ? `  [${editorDisplayName(r.editor)}]` : '';
    const diag = r.lastVerify && !r.lastVerify.passed
      ? (r.lastVerify.diagnosis?.category
        ? `  [${r.lastVerify.diagnosis.category}${r.lastVerify.diagnosis.repeat ? ' REPEAT' : ''}]`
        : r.lastVerify.patchSafety?.blocking?.length ? '  [PATCH_SAFETY]' : '')
      : '';
    const job = r.pendingJobId ? `  [headless: ${r.pendingJobId}]` : '';
    if (r.status === 'PASSED' && evidencePending(r) && absorbHandoffChecks(r).length) completeIfReviewed(r);
    const awaiting = `${r.status === 'PASSED' && r.reviewRequired && !judgeApproved(r) ? '  [AWAITING JUDGE]' : ''}${r.status === 'PASSED' && visualPending(r) ? '  [AWAITING VISUAL REVIEW]' : ''}${r.status === 'PASSED' && evidencePending(r) ? `  [AWAITING ${r.evidenceHandoff ? 'LOCAL ' : ''}EVIDENCE: ${evidenceMissing(r).map((n) => `${n.id} ${n.evidence}`).join(', ')}]` : ''}`;
    console.log(`${r.id}  ${r.status.padEnd(22)} ${r.title}${r.backlogId ? `  [${r.backlogId}]` : ''}${ed}${diag}${job}${awaiting}`);
  }
}

switch (cmd) {
  case 'brief': brief(); break;
  case 'quick': quick(); break;
  case 'contract': contract(); break;
  case 'assign': assign(); break;
  case 'verify': verify(); break;
  case 'judge': judge(); break;
  case 'visual': await visual(); break;
  case 'handoff': handoff(); break;
  case 'rollback': rollback(); break;
  case 'propose': propose(); break;
  case 'report': { const f = path.join(runDir(positional[0] || ''), 'report.md'); if (!fs.existsSync(f)) die(`No report for run ${positional[0] || '(none)'} yet (verify it first).`); console.log(fs.readFileSync(f, 'utf8')); const j = path.join(runDir(positional[0]), 'judge.md'); if (fs.existsSync(j)) console.log(fs.readFileSync(j, 'utf8')); break; }
  case 'status': status(); break;
  default: die(`Unknown command "${cmd}". Use: brief | quick | contract | assign | verify | judge | visual | handoff | rollback | propose | status | report`);
}
