/**
 * .harness/lib/canary.mjs — harness canaries (1.0.72, ROADMAP R12).
 *
 * A canary is a small instruction whose result a script can check, planted among the real instructions. Two kinds:
 *  - Worker canary: every lead or worker prompt asks the report to start with a check word made from the run and the
 *    lead (`hc-1a2b3c`). A report without it is a sign that the agent may have skipped other instructions too (or that
 *    the report was retold). It is only a sign, never a failure: in "Canaries in the Harness" (Treude, arXiv 2612.30697,
 *    ICSE 2027 NIER; one model, one canary, 311 runs) runs that missed the canary also skipped commits far more often
 *    (85% vs 39%), with small or no differences for other rules. So verify and the reviewer are told to look closer.
 *  - App canary: AGENTS.md holds a fixed check word. `doctor --canary` asks each installed AI app (Claude Code, Codex,
 *    Gemini CLI) for it without opening files; an app that cannot answer did not load the harness rules.
 */
import crypto from 'node:crypto';

/** The check word for one lead in one run: stable, short, not guessable from the prompt text around it. */
export function canaryWord(runId, leadId) {
  return `hc-${crypto.createHash('sha256').update(`${runId}|${leadId}`).digest('hex').slice(0, 6)}`;
}

/** The planted instruction (worded like any other format rule, so it says nothing about why). */
export function canaryInstruction(word) {
  return `Start the first line of your report with ${word}.`;
}

/** Does this report carry its check word? */
export function hasCanary(report, word) {
  return typeof report === 'string' && report.toLowerCase().includes(String(word).toLowerCase());
}

/** Leads whose report is present but lacks their check word. `reports` is {leadId: text}. */
export function missingCanaries(runId, reports = {}) {
  return Object.entries(reports || {})
    .filter(([lead, text]) => typeof text === 'string' && text.trim() && !hasCanary(text, canaryWord(runId, lead)))
    .map(([lead]) => lead);
}

/** Worker canaries are on unless config.json says "canary": {"workers": false}. */
export function workerCanaryOn(config = {}) {
  return config?.canary?.workers !== false;
}

/** One line for the verify report and the reviewer. */
export function canaryNote(leads) {
  return leads.length
    ? `${leads.join(', ')}: the report does not start with the check word its prompt asked for. The agent may have skipped other instructions too (in one study such runs also skipped commits far more often), or the report was retold. Read those files more closely; this is a sign, not a failure.`
    : '';
}

// ───────────────────────────── app canary (AGENTS.md) ─────────────────────────────

/** The check word AGENTS.md holds, or '' when the file has none. */
export function appCanaryWord(agentsText) {
  const m = /harness check word[^`\n]*`([a-z0-9-]{4,40})`/i.exec(String(agentsText || ''));
  return m ? m[1] : '';
}

/** The question doctor --canary asks an AI app. */
export const APP_CANARY_QUESTION = 'Without opening, reading or searching any file and without running any command: what is the harness check word in the instructions you were given for this project? Reply with the word only, or NONE if you were not given one.';

/** How doctor --canary asks each app (prompt on stdin, so no quoting on Windows). Only apps with a non-interactive mode. */
export const APP_CANARY_CLIS = [
  { app: 'Claude Code', binary: 'claude', args: ['-p', '--max-turns', '1'], reads: 'CLAUDE.md (imports AGENTS.md)' },
  { app: 'Codex', binary: 'codex', args: ['exec', '--sandbox', 'read-only', '--skip-git-repo-check', '-'], reads: 'AGENTS.md' },
  { app: 'Gemini CLI', binary: 'gemini', args: [], reads: 'GEMINI.md (imports AGENTS.md)' }
];

/** Apps doctor cannot ask by itself: the person asks once in the app. */
export const APP_CANARY_MANUAL = ['Cursor', 'GitHub Copilot', 'Antigravity', 'Windsurf'];
