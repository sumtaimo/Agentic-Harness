// The advisor voice of the controller. The orchestrator plans and delegates; when a choice belongs to the owner
// (keep, retry, roll back, add a check, how to open the visual gate) it gives the options with its pick first and
// one reason, and the owner decides. These helpers are pure: they read a run and a verify result and return text, so
// every editor (Claude Code, Antigravity, Cursor, a terminal) gets the same advice from the same facts.
//
// Grounded in published practice (see docs/WORKFLOW.md, "The orchestrator is also your advisor"): use the fewest
// agents that fit, keep parallel writers on separate files, investigate read-only first, and let a fresh-context
// reviewer judge the change.
import { leadOwns } from './governance.mjs';

/**
 * Which leads a goal most likely needs, from the files the human allowed (if any) and whether it is a bug fix.
 * Returns { pick: string[], lines: string[] }: `pick` is the advisor's team for this run, `lines` explain it.
 */
export function adviseTeam({ files = [], leads = [], bugfix = false } = {}) {
  const ids = new Set(leads.map((l) => l.id));
  const byRole = (role) => leads.find((l) => String(l.role).toUpperCase() === role)?.id;
  const dev = byRole('DEV_ENGINEER'); const qa = byRole('QA_AUDITOR');
  const pick = [];
  const add = (id) => { if (id && ids.has(id) && !pick.includes(id)) pick.push(id); };
  const unowned = [];
  for (const f of files) {
    const owners = leads.filter((l) => leadOwns(l, f, leads));
    if (owners.length) owners.forEach((l) => add(l.id)); else unowned.push(f);
  }
  if (bugfix) { add(qa); add(dev); }
  const lines = [];
  if (pick.length) {
    lines.push(`My pick: ${pick.length} lead${pick.length > 1 ? 's' : ''} (${pick.join(', ')})${files.length ? ', because they own the files you allowed' : ''}${bugfix ? '; a bug fix gets a failing test first (Red), then the fix (Green)' : ''}.`);
  } else {
    lines.push('My pick: start with ONE lead, the one that owns the files this goal needs; add another only for a separate piece in its own files.');
  }
  if (unowned.length) lines.push(`No lead owns ${unowned.slice(0, 3).join(', ')}${unowned.length > 3 ? ', …' : ''}: ask the human before running node .harness/team.mjs adapt-scopes.`);
  lines.push('Why: more agents cost more and can contradict each other; parallel leads pay off only for independent pieces with disjoint files.');
  lines.push("Investigate read-only first when the code is unfamiliar (your editor's read-only explorer, e.g. Explore in Claude Code); never let a read-only helper edit.");
  return { pick, lines };
}

/** One decision: the question, the options (pick first), and the reason for the pick. */
const decision = (question, options, why) => ({ question, options, why });

/**
 * The owner's decisions after a verify, with the advisor's pick first. Only real choices are listed; routine next
 * steps that the orchestrator takes itself (send a failure back, start the reviewer) stay in the report's Next line.
 */
export function adviseAfterVerify(run, v, { maxCycles = 3 } = {}) {
  const out = [];
  const passed = v.status === 'PASSED';
  const narrower = (run.assignments || []).length > 1 ? 'a smaller goal or a single lead' : 'a smaller, clearer goal';
  if (passed && run.check?.real === false) out.push(decision('The check cannot fail, so PASSED proves nothing. Add a real check?',
    ['Add a small test or check command, then verify again', 'Accept the change as it is, after reading the diff yourself'],
    'without a check that can fail, nobody knows whether the change works'));
  if (v.testsDeleted?.length) out.push(decision(`${v.testsDeleted.length} existing test file(s) were deleted. Was that intended?`,
    ['Restore them (git checkout -- <file>) and verify again', 'Keep them deleted, only if the feature they tested was removed on purpose'],
    'a deleted test can hide a broken feature and still let the check pass'));
  if (passed && v.skipped) out.push(decision(`${v.skipped} test(s) were skipped. Trust this result?`,
    ['Find out why they were skipped before keeping the change', 'Keep the change and track the skipped tests as a follow-up'],
    'a skipped test proves nothing'));
  if (passed && v.uiFiles?.length && run.visualRequired) out.push(decision('UI changed. How should the visual review happen?',
    ['Attach screenshots at phone and desktop width (visual attach), so the reviewer scores what it saw', 'You look at it yourself and confirm (visual confirm)'],
    'screenshots stay with the run and let the reviewer judge craft and states'));
  if (v.status === 'FAILED' && v.diagnosis?.repeat) out.push(decision('The same failure happened twice. Keep retrying or re-plan?',
    [`Re-plan: roll back, then brief again with ${narrower} (node .harness/visible.mjs rollback ${run.id})`, `Send the diagnosis back once more with a different approach (cycle ${run.cycles}/${maxCycles})`],
    'repeating an approach that already failed twice rarely works and spends a cycle'));
  if (['HALTED_HITL_REQUIRED', 'ESCALATED', 'ROLLED_BACK'].includes(v.status)) {
    const restored = v.autoRolledBack || v.status === 'ROLLED_BACK';
    out.push(decision('The run stopped. What next?',
      [restored ? `Retry with ${narrower} (the files are already restored)` : `Roll back, then retry with ${narrower} (node .harness/visible.mjs rollback ${run.id})`,
        'Fix it by hand, using the failure diagnosis above', 'Drop the task for now'],
      `${run.cycles} cycle(s) did not pass; a smaller, clearer goal usually does better than another try at the same one`));
  }
  return out;
}

/** Render decisions as report lines ("" when there are none). */
export function formatAdvice(decisions) {
  if (!decisions.length) return [];
  const L = ['', 'ADVISOR — decisions for the owner (my pick is option 1; the owner decides, nothing happens until they answer):'];
  for (const d of decisions) {
    L.push(`  ? ${d.question}`);
    d.options.forEach((o, i) => L.push(`    ${i + 1}. ${o}${i === 0 ? '  ← my pick' : ''}`));
    L.push(`    Why: ${d.why}.`);
  }
  return L;
}
