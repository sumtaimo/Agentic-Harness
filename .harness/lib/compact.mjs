/**
 * .harness/lib/compact.mjs — what an editor AI needs back after its conversation is compacted (1.0.80).
 *
 * Long sessions get compacted: the chat is replaced by a summary. What goes missing first is what lived only in chat:
 * which harness run is open, which lead owns which file, the last failure and the command to continue, and a rule the
 * person said that nobody saved. Files on disk survive, so this module turns them back into text:
 *   - resumeLines():   a short card the SessionStart hook prints when it fires after a compaction (source "compact");
 *   - preCompactText(): the instructions Claude Code's PreCompact hook gives to the compaction summary (plain stdout).
 * Both are read-only, stay short (a long note is followed less well) and never throw: a hook must never block a session.
 * Zero dependencies — Node.js 18+ standard library only.
 */

import { FILES, listLessons } from './common.mjs';

const TERMINAL = new Set(['PASSED', 'HALTED_HITL_REQUIRED', 'ROLLED_BACK', 'ESCALATED']);
const cut = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t; };
const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };

/** The run the person was most likely in the middle of: an open run, else a verified one that still waits for its reviewer. */
export function focusRun(runs = []) {
  const open = runs.filter((r) => r && !TERMINAL.has(r.status) && r.status !== 'REVIEW_BLOCKED');
  if (open.length) return { run: open[open.length - 1], why: 'open' };
  const waiting = runs.filter((r) => r && (r.status === 'REVIEW_BLOCKED' || (r.status === 'PASSED' && r.reviewRequired && !r.reviews?.reviewer)));
  if (waiting.length) return { run: waiting[waiting.length - 1], why: waiting[waiting.length - 1].status === 'REVIEW_BLOCKED' ? 'review-blocked' : 'judge' };
  const stopped = runs.filter((r) => r && ['HALTED_HITL_REQUIRED', 'ESCALATED'].includes(r.status));
  if (stopped.length) return { run: stopped[stopped.length - 1], why: 'stopped' };
  return null;
}

/** The one command that moves the run on from where it stands. */
export function nextCommand(run, why = 'open') {
  const id = run.id;
  if (why === 'judge') return `node .harness/visible.mjs judge ${id} --prompt (the read-only reviewer), then judge ${id} --agent reviewer --file <report>`;
  if (why === 'review-blocked') return `send the reviewer's findings to the lead that owns the files, then node .harness/visible.mjs verify ${id}`;
  if (why === 'stopped') return `the person decides: node .harness/visible.mjs handoff ${id}, or undo it with node .harness/visible.mjs rollback ${id}`;
  if (run.status === 'BRIEFED') return run.doneContract || run.strictness === 'light' ? `node .harness/visible.mjs assign ${id} '<json>'` : `agree the done contract (node .harness/visible.mjs contract ${id} --prompt), or assign: node .harness/visible.mjs assign ${id} '<json>'`;
  return `node .harness/visible.mjs verify ${id} --reports '{…}' (the leads' report lines)`;
}

/** Lines about the focused run: status, cycle, who owns which files, the done contract, the last failure, what to run next. */
export function runLines(focus, { maxCycles = 3 } = {}) {
  if (!focus?.run) return [];
  const { run, why } = focus;
  const head = why === 'judge' ? 'verified (PASSED), the reviewer verdict is still missing'
    : why === 'review-blocked' ? 'the reviewer blocked it'
      : why === 'stopped' ? 'stopped, it needs the person\'s decision'
        : `${run.status}, check cycle ${run.cycles || 0} of ${maxCycles}`;
  const out = [`- Harness run ${run.id} "${cut(run.title, 80)}": ${head}. Check: ${cut(run.check?.cmd || '(default)', 80)}.`];
  for (const a of (run.assignments || []).slice(0, 6)) out.push(`  - ${a.lead} owns ${cut((a.files || []).join(', '), 120)}: ${cut(a.goal, 90)}`);
  if ((run.assignments || []).length > 6) out.push(`  - …and ${run.assignments.length - 6} more assignment(s) (node .harness/visible.mjs status ${run.id})`);
  const crit = run.doneContract?.criteria || [];
  if (crit.length) out.push(`  - Done contract: ${crit.length} criteria (${crit.map((c) => `${c.id} ${c.evidence || c.check}`).join(', ')}); the reviewer judges the run against them.`);
  if (run.interfaceContract) out.push(`  - Interface contract: ${cut(run.interfaceContract, 160)}`);
  const lv = run.lastVerify;
  if (lv && !lv.passed) {
    const what = lv.diagnosis?.category ? `${lv.diagnosis.category}${lv.diagnosis.repeat ? ' (same failure again)' : ''}${lv.diagnosis.headline ? `: ${cut(lv.diagnosis.headline, 140)}` : ''}`
      : lv.violations?.length ? cut(lv.violations[0], 160) : lv.patchSafety?.blocking?.length ? `PATCH_SAFETY: ${cut(lv.patchSafety.blocking[0], 140)}` : 'see visible.mjs status';
    out.push(`  - Last verify failed: ${what}`);
  }
  out.push(`  - Next: ${nextCommand(run, why)}`);
  return out;
}

/** The plan step and the person's own fix notes (their words, captured with plan.mjs note --fix) that are still open. */
export function planLines(summary) {
  if (!summary?.exists) return [];
  const out = [];
  if (summary.current) out.push(`- Plan step in progress: ${summary.current.id} "${cut(summary.current.title, 100)}" (${summary.current.position} of ${summary.total}, .harness/memory/PLAN.md).`);
  for (const f of (summary.openFixes || []).slice(0, 3)) out.push(`  - Open fix from the person: ${cut(f.text, 160)}`);
  return out;
}

/**
 * The card printed after a compaction. Every fact comes from disk, so it is current even when the summary is not.
 * deps lets tests pass their own runs and plan; by default they are read from the project.
 */
export function resumeLines(deps = {}) {
  const runs = deps.runs ?? safe(() => deps.listRuns?.() ?? [], []);
  const summary = deps.plan ?? null;
  const maxCycles = deps.maxCycles ?? 3;
  const lessons = deps.lessonCount ?? safe(() => listLessons(FILES.lessons).length, 0);
  const body = [...runLines(focusRun(runs), { maxCycles }), ...planLines(summary)];
  const out = ['[Agentic Harness] This conversation was just compacted, so details that lived only in the chat may be gone. The harness state below is read from disk now and is current; where the summary disagrees with it, the disk wins.'];
  if (body.length) out.push(...body);
  else out.push('- No harness run is open and no plan step is in progress.');
  out.push(`- The person's taught rules (${lessons}) are in .harness/memory/lessons.md and still hold. A rule or correction they gave only in the chat is not saved: if the summary shows one, save it with node .harness/memory.mjs remember "<their words>" and tell them.`);
  return out;
}

/** What the compaction summary must keep (Claude Code passes a PreCompact hook's plain stdout to the summarizer). */
export function preCompactText(deps = {}) {
  const runs = deps.runs ?? safe(() => deps.listRuns?.() ?? [], []);
  const focus = focusRun(runs);
  const summary = deps.plan ?? null;
  const keep = [
    'Every rule, preference or correction the person stated in this conversation, in their own words, and whether it was saved with memory.mjs remember.',
    'Decisions that were made, and approaches that were tried and rejected, each with the reason, so they are not tried again.',
    'Which files were changed, and which checks passed, failed or were not run; nothing that did not pass may be written as passed, and a page not opened in a real browser stays "not checked in a browser".',
    'What the person is waiting for, and any question to them that has no answer yet.'
  ];
  if (focus?.run) keep.splice(2, 0, `The harness run ${focus.run.id} ("${cut(focus.run.title, 80)}", ${focus.run.status}) and the next step: ${nextCommand(focus.run, focus.why)}.`);
  if (summary?.current) keep.splice(2, 0, `The plan step in progress: ${summary.current.id} "${cut(summary.current.title, 100)}".`);
  return ['Agentic Harness: this project works through a checked harness (AGENTS.md). Keep these in the summary, in the person\'s own words where possible:', ...keep.map((k, i) => `${i + 1}. ${k}`)].join('\n');
}

/** The SessionStart input's source ("startup", "resume", "clear", "compact"), read from the hook's stdin JSON; '' when there is none. */
export function sessionSource(raw) {
  const s = safe(() => JSON.parse(String(raw || '').trim() || '{}'), {});
  return typeof s?.source === 'string' ? s.source : '';
}
