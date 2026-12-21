// Context budget (1.0.65): how much an AI reads at the start of a session before the person's first word, and whether it
// still fits. Every line of an instruction file costs attention on every turn; long, piled-up instruction files are
// followed less well (Thoughtworks Technology Radar, "agent instruction bloat", 2026; ETH Zurich's study of AGENTS.md files
// found context files often lowered task success and raised cost; a compact index beat full docs in Vercel's tests).
// So the harness measures it, warns when it grows past a budget, and keeps area-only rules out of prompts that do not
// need them (scoped rules, lib/common.mjs). It only reports: nothing is cut from a file.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, FILES, listLessons, lessonScope, loadConfig, memoryContext } from './common.mjs';

export const DEFAULT_STARTUP_BUDGET = 8000; // tokens, about; config.memory.startupBudgetTokens changes it
const readText = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
/** About how many tokens a text costs: 4 characters each for Latin text, 1 per character for other scripts (Khmer, Korean, CJK). */
export function approxTokens(text = '') {
  const s = String(text);
  const latin = (s.match(/[\u0000-\u024f]/g) || []).length;
  return Math.ceil(latin / 4 + (s.length - latin));
}

/** CLAUDE.md and the files it imports with @path (recursively, at most 5 levels, as Claude Code does). */
function claudeImports(file, seen = new Set(), depth = 0) {
  const out = [];
  const text = readText(file);
  if (text === null || seen.has(file) || depth > 5) return out;
  seen.add(file);
  out.push({ file, text });
  const noCode = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '');
  for (const m of noCode.matchAll(/(?:^|\s)@([^\s@]+\.[A-Za-z0-9]+)/g)) {
    const target = path.resolve(path.dirname(file), m[1].replace(/^~\//, `${process.env.HOME || ''}/`));
    out.push(...claudeImports(target, seen, depth + 1));
  }
  return out;
}

/**
 * Measure what an AI reads at session start in this project. `sessionNote` is the session-start hook's text (when known).
 * Returns { tokens, budget, over, files: [{ name, tokens }], rules: { total, scoped }, worker: { chars, max, cut } }.
 */
export function startupBudget({ root = ROOT, sessionNote = '', config = (() => { try { return loadConfig(); } catch { return {}; } })() } = {}) {
  const rel = (f) => path.relative(root, f).split(path.sep).join('/') || f;
  const seen = new Map();
  const add = (file, text) => { if (text !== null && text !== undefined && !seen.has(file)) seen.set(file, text); };
  for (const x of claudeImports(path.join(root, 'CLAUDE.md'))) add(x.file, x.text);
  for (const f of ['CLAUDE.local.md', 'AGENTS.md']) add(path.join(root, f), readText(path.join(root, f)));
  // the files AGENTS.md has every AI read at the start (section 1)
  for (const f of [FILES.profile, FILES.me, FILES.lessons, FILES.people]) add(f, readText(f));
  const handoff = path.join(root, '.harness', 'memory', 'HANDOFF.md');
  add(handoff, readText(handoff));
  const files = [...seen.entries()].map(([file, text]) => ({ name: rel(file), tokens: approxTokens(text) })).filter((f) => f.tokens > 0);
  if (sessionNote) files.push({ name: 'session-start note (hook-session)', tokens: approxTokens(sessionNote) });
  files.sort((a, b) => b.tokens - a.tokens);
  const tokens = files.reduce((n, f) => n + f.tokens, 0);
  const budget = Number.isInteger(config?.memory?.startupBudgetTokens) && config.memory.startupBudgetTokens > 0 ? config.memory.startupBudgetTokens : DEFAULT_STARTUP_BUDGET;
  const lessons = listLessons(FILES.lessons);
  const scoped = lessons.filter((l) => lessonScope(l.text).when.length).length;
  const max = config?.memory?.maxContextChars || 6000;
  let workerText = '';
  try { workerText = memoryContext(config || {}, {}); } catch { workerText = ''; }
  return { tokens, budget, over: tokens > budget, files, rules: { total: lessons.length, scoped }, worker: { chars: workerText.length, max, cut: /memory truncated|were left out: the memory budget/.test(workerText) } };
}

/** Report lines for memory.mjs budget (and doctor). */
export function budgetLines(b = startupBudget()) {
  const L = [`Read at session start: about ${b.tokens.toLocaleString('en-US')} tokens (budget ${b.budget.toLocaleString('en-US')}; config.json memory.startupBudgetTokens).`];
  for (const f of b.files.slice(0, 10)) L.push(`  ${String(f.tokens.toLocaleString('en-US')).padStart(7)}  ${f.name}`);
  L.push(`Rules the user taught: ${b.rules.total}${b.rules.scoped ? ` (${b.rules.scoped} scoped: sent to agents only when the task matches)` : ''}.`);
  L.push(`Memory in each worker's prompt: ${b.worker.chars.toLocaleString('en-US')} of ${b.worker.max.toLocaleString('en-US')} characters${b.worker.cut ? ' — FULL: part of it is left out (see below)' : ''}.`);
  if (b.over || b.worker.cut) {
    L.push(b.over ? `! Over budget by about ${(b.tokens - b.budget).toLocaleString('en-US')} tokens. Long startup files are followed less well, and every turn pays for them.` : '! The worker memory is full.',
      '  To trim (ask the person before removing a rule they taught):',
      '  - a rule for one area only: node .harness/memory.mjs scope L7 "ui,motion"  (sent only when the goal or files mention one of the words)',
      '  - a rule that no longer holds: node .harness/memory.mjs forget L3',
      '  - long notes in a startup file: move them to docs/ and leave a one-line pointer (the AI opens them when a task needs them).');
  }
  return L;
}
