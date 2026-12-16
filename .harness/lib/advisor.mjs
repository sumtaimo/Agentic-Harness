// The advisor voice of the controller. The orchestrator plans and delegates; when a choice belongs to the owner
// (keep, retry, roll back, add a check, how to open the visual gate) it gives the options with its pick first and
// one reason, and the owner decides. These helpers are pure: they read a run and a verify result and return text, so
// every editor (Claude Code, Antigravity, Cursor, a terminal) gets the same advice from the same facts.
//
// Grounded in published practice (see docs/WORKFLOW.md, "The orchestrator is also your advisor"): use the fewest
// agents that fit, keep parallel writers on separate files, investigate read-only first, and let a fresh-context
// reviewer judge the change.
import { leadOwns } from './governance.mjs';
import { plainRole } from './simple.mjs';

/**
 * Which leads a goal most likely needs, from the files the human allowed (if any) and whether it is a bug fix.
 * Returns { pick: string[], lines: string[] }: `pick` is the advisor's team for this run, `lines` explain it.
 */
export function adviseTeam({ files = [], leads = [], bugfix = false, plain = false } = {}) {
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
  if (plain) lines.push(`Plain words for the person (they do not know how to code): name helpers by what they do (${pick.length ? pick.map((id) => plainRole(leads.find((l) => l.id === id)?.role)).join(', ') : 'the builder, the tester'}), never by role ids; say what they will see when it is done. The full checked run (scope, tests, verify) works as usual.`);
  return { pick, lines };
}

/** One decision: the question (and its plain wording), the options (pick first), and the reason for the pick. Each
 * option is { do, see }: `do` is the action for someone who codes, `see` is the same choice as the result a person
 * who does not know how to code will see. */
const decision = (question, plainQuestion, options, why, plainWhy = why) => ({ question, plainQuestion, options, why, plainWhy });
const opt = (doText, see) => ({ do: doText, see });

/**
 * The owner's decisions after a verify, with the advisor's pick first. Only real choices are listed; routine next
 * steps that the orchestrator takes itself (send a failure back, start the reviewer) stay in the report's Next line.
 */
export function adviseAfterVerify(run, v, { maxCycles = 3 } = {}) {
  const out = [];
  const passed = v.status === 'PASSED';
  const narrower = (run.assignments || []).length > 1 ? 'a smaller goal or a single lead' : 'a smaller, clearer goal';
  if (passed && run.check?.real === false) out.push(decision('The check cannot fail, so PASSED proves nothing. Add a real check?',
    'Nothing can prove yet that this works. Should the helpers add an automatic test first?',
    [opt('Add a small test or check command, then verify again', 'Yes: they add a test, and you get a clear "it works" or "it does not"'),
      opt('Accept the change as it is, after reading the diff yourself', 'No: keep it now; you try it yourself to see whether it works')],
    'without a check that can fail, nobody knows whether the change works', 'without a test, nobody can tell you whether it really works'));
  if (v.testsDeleted?.length) out.push(decision(`${v.testsDeleted.length} existing test file(s) were deleted. Was that intended?`,
    `${v.testsDeleted.length} automatic test(s) that protected older work were removed. Bring them back?`,
    [opt('Restore them (git checkout -- <file>) and verify again', 'Bring them back: the older work stays protected, and the check runs again'),
      opt('Keep them deleted, only if the feature they tested was removed on purpose', 'Leave them out: only if you removed that older feature on purpose')],
    'a deleted test can hide a broken feature and still let the check pass', 'without those tests, older work could break and nobody would notice'));
  if (passed && v.skipped) out.push(decision(`${v.skipped} test(s) were skipped. Trust this result?`,
    `${v.skipped} automatic test(s) did not run, so part of the work was not checked. Find out why first?`,
    [opt('Find out why they were skipped before keeping the change', 'Yes: the helpers find out why, so every part is checked before you keep it'),
      opt('Keep the change and track the skipped tests as a follow-up', 'No: keep it now, and check the missing part later')],
    'a skipped test proves nothing', 'a test that did not run tells you nothing'));
  if (passed && v.uiFiles?.length && run.visualRequired) out.push(decision('UI changed. How should the visual review happen?',
    'The screen changed. How do you want to check that it looks right?',
    [opt('Attach screenshots at phone and desktop width (visual attach), so the reviewer scores what it saw', 'The helpers take pictures of the screen on a phone and a computer, and the reviewer checks them'),
      opt('You look at it yourself and confirm (visual confirm)', 'You open it and look yourself, then tell me it looks right')],
    'screenshots stay with the run and let the reviewer judge craft and states', 'the pictures are kept, and the reviewer can judge the look from them'));
  if (v.status === 'FAILED' && v.diagnosis?.repeat) out.push(decision('The same failure happened twice. Keep retrying or re-plan?',
    'The same problem came back twice. Try a new plan, or try once more?',
    [opt(`Re-plan: roll back, then brief again with ${narrower} (node .harness/visible.mjs rollback ${run.id})`, 'New plan: undo this try and do a smaller part first, so it is easier to get right'),
      opt(`Send the diagnosis back once more with a different approach (cycle ${run.cycles}/${maxCycles})`, `Try once more with a different fix (try ${run.cycles} of ${maxCycles})`)],
    'repeating an approach that already failed twice rarely works and spends a cycle', 'trying the same way a third time rarely works'));
  if (['HALTED_HITL_REQUIRED', 'ESCALATED', 'ROLLED_BACK'].includes(v.status)) {
    const restored = v.autoRolledBack || v.status === 'ROLLED_BACK';
    out.push(decision('The run stopped. What next?',
      'This try did not work, and it stopped. What should happen next?',
      [opt(restored ? `Retry with ${narrower} (the files are already restored)` : `Roll back, then retry with ${narrower} (node .harness/visible.mjs rollback ${run.id})`,
        restored ? 'Try again with a smaller part first (your project is already back to how it was)' : 'Undo this try, then try again with a smaller part first'),
      opt('Fix it by hand, using the failure diagnosis above', 'Someone who codes fixes it by hand, using the notes about what went wrong'),
      opt('Drop the task for now', 'Stop this task for now')],
      `${run.cycles} cycle(s) did not pass; a smaller, clearer goal usually does better than another try at the same one`, 'a smaller part is easier to get right than the same big part again'));
  }
  return out;
}

/** Render decisions as report lines ([] when there are none). With plain, each option is the result the person will
 * see, with no commands or technical words (for people who do not know how to code). */
export function formatAdvice(decisions, { plain = false } = {}) {
  if (!decisions.length) return [];
  const L = ['', plain
    ? 'ADVISOR — your choice (I suggest option 1; nothing happens until you answer):'
    : 'ADVISOR — decisions for the owner (my pick is option 1; the owner decides, nothing happens until they answer):'];
  for (const d of decisions) {
    L.push(`  ? ${plain ? d.plainQuestion : d.question}`);
    d.options.forEach((o, i) => L.push(`    ${i + 1}. ${plain ? o.see : o.do}${i === 0 ? (plain ? '  ← I suggest this' : '  ← my pick') : ''}`));
    L.push(`    Why: ${plain ? d.plainWhy : d.why}.`);
  }
  if (plain) L.push('  (Tell the person these choices in their own language and in everyday words; keep the commands for yourself.)');
  return L;
}
