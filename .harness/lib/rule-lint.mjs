// Rule lint (1.0.66): rules the user taught (lessons.md) that repeat each other, contradict each other, contradict the
// person's own profile (me.md), or name a file that is gone. Models given two rules that disagree usually pick one side
// in silence and rarely say so (ConInstruct, 2025-2026), so the harness finds the pair with plain code, says which is
// newer (newest wins until the person says otherwise), and asks. It only reports: a rule is changed or removed only with
// the person's yes.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, FILES, listLessons, lessonScope, readMe } from './common.mjs';
import { readCharter } from './governance.mjs';

const NEG = new Set(['never', 'not', 'no', 'dont', "don't", 'avoid', 'stop', 'without', 'forbid', 'forbidden', 'disallow', 'nor']);
const POS = new Set(['always', 'must', 'should', 'do', 'use', 'prefer', 'require', 'required', 'keep']);
const STOP = new Set(['the', 'a', 'an', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'with', 'is', 'are', 'be', 'it', 'its', 'this', 'that', 'when', 'any', 'every', 'all', 'my', 'me', 'i', 'you', 'your', 'we', 'our', 'at', 'by', 'from', 'as', 'before', 'after', 'first', 'then', 'only']);
const words = (t) => String(t).toLowerCase().replace(/n't\b/g, ' not').replace(/[^\p{L}\p{N}\s'-]/gu, ' ').split(/\s+/).map((w) => w.replace(/^['-]+|['-]+$/g, '')).filter(Boolean);
/** { polarity: -1 | 0 | 1, content: Set of the rule's own words } */
function shape(text) {
  const w = words(lessonScope(text).rule);
  const neg = w.some((x) => NEG.has(x));
  const pos = w.some((x) => POS.has(x));
  return { polarity: neg ? -1 : pos ? 1 : 0, content: new Set(w.filter((x) => !NEG.has(x) && !POS.has(x) && !STOP.has(x) && x.length > 1)) };
}
const overlap = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.min(a.size, b.size); };
const jaccard = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };
const newer = (a, b) => ((a.date || '') > (b.date || '') || ((a.date || '') === (b.date || '') && Number(a.id.slice(1)) > Number(b.id.slice(1))) ? a : b);
const short = (t) => { const s = lessonScope(t).rule; return s.length > 70 ? `${s.slice(0, 67)}…` : s; };
const LANG_RE = /\b(?:[Aa]nswer|[Rr]eply|[Rr]espond|[Tt]alk|[Ww]rite|[Ss]peak|[Cc]hat)\w*\b[^.]*?\bin ([A-Z][\p{L}]+)/u;

/**
 * Lint the taught rules. Returns [{ kind, ids, text }]; kinds: duplicate, contradiction, profile, missing-path, could-be-check.
 * `lessons` and `me` can be given (tests); by default they are read from the project.
 */
export function lintRules({ lessons = listLessons(FILES.lessons), me = (() => { try { return readMe(); } catch { return { fields: [] }; } })(), root = ROOT, forbidden = (() => { try { return readCharter().forbiddenPaths; } catch { return []; } })() } = {}) {
  const out = [];
  const shaped = lessons.map((l) => ({ ...l, ...shape(l.text), when: lessonScope(l.text).when }));
  for (let i = 0; i < shaped.length; i++) {
    for (let j = i + 1; j < shaped.length; j++) {
      const a = shaped[i]; const b = shaped[j];
      if (a.when.length && b.when.length && !a.when.some((w) => b.when.includes(w))) continue; // different areas never clash
      const n = newer(a, b);
      if (a.polarity && b.polarity && a.polarity !== b.polarity && overlap(a.content, b.content) >= 0.6 && Math.min(a.content.size, b.content.size) >= 2) {
        out.push({ kind: 'contradiction', ids: [a.id, b.id], text: `${a.id} ("${short(a.text)}") and ${b.id} ("${short(b.text)}") seem to say opposite things. Until the person says which holds, the newer one (${n.id}, ${n.date || 'no date'}) wins. Ask them; then forget or rephrase the other (node .harness/memory.mjs forget <id>).` });
      } else if (a.polarity === b.polarity && jaccard(a.content, b.content) >= 0.75) {
        out.push({ kind: 'duplicate', ids: [a.id, b.id], text: `${a.id} and ${b.id} say nearly the same thing ("${short(n.text)}"). Offer to keep one: node .harness/memory.mjs forget ${n.id === a.id ? b.id : a.id}` });
      }
    }
  }
  // against the person's own profile: the language they want answers in
  const lang = (me.fields || []).find((f) => f.key === 'language')?.value || '';
  if (lang) {
    for (const l of lessons) {
      const m = lessonScope(l.text).rule.match(LANG_RE);
      if (m && !lang.toLowerCase().includes(m[1].toLowerCase()) && !/\bcode|commit|comment|file|variable|commands?\b/i.test(lessonScope(l.text).rule)) out.push({ kind: 'profile', ids: [l.id], text: `${l.id} ("${short(l.text)}") asks for ${m[1]}, but this person's me.md says "${lang}". me.md is theirs and wins for them; ask whether ${l.id} is meant for everyone on the project.` });
    }
  }
  const covered = (t) => forbidden.some((f) => f === t || (f.endsWith('/**') && (t === f.slice(0, -3) || t.startsWith(f.slice(0, -2)))) || (f.endsWith('*') && !f.endsWith('/**') && t.startsWith(f.slice(0, -1))));
  // files a rule names that are gone (a protected path, like .env*, may rightly not exist)
  for (const l of lessons) {
    for (const m of lessonScope(l.text).rule.matchAll(/`([^`\s<>*{}|]+)`/g)) {
      const t = m[1].replace(/[),.:;]+$/, '');
      if (!(t.includes('/') || /\.[A-Za-z0-9]{1,6}$/.test(t)) || /^[a-z]+:\/\//i.test(t) || path.isAbsolute(t) || t.includes('..')) continue;
      if (!covered(t) && !/[*?]/.test(t) && !fs.existsSync(path.join(root, t))) out.push({ kind: 'missing-path', ids: [l.id], text: `${l.id} names \`${t}\`, which does not exist here. Ask whether the rule still holds (the file may have moved).` });
    }
  }
  // a "never edit `x`" rule is a sentence an AI can miss; the charter's forbiddenPaths is a check the guard enforces
  for (const l of lessons) {
    const rule = lessonScope(l.text).rule;
    if (!/\b(?:never|don'?t|do not|must not|no one may)\b[^.]*\b(?:edit|change|touch|modify|delete|remove|overwrite|write to)\b/i.test(rule)) continue;
    const paths = [...rule.matchAll(/`([^`\s<>{}|]+)`/g)].map((m) => m[1].replace(/[),.:;]+$/, '')).filter((t) => (t.includes('/') || /\.[A-Za-z0-9*]{1,6}$/.test(t)) && !/^[a-z]+:\/\//i.test(t) && !t.includes('..'));
    const open = paths.filter((t) => !covered(t));
    if (open.length) out.push({ kind: 'could-be-check', ids: [l.id], text: `${l.id} forbids changing ${open.map((t) => `\`${t}\``).join(', ')}, but only as a sentence an AI can miss. The guard can enforce it: the owner adds ${open.length > 1 ? 'them' : 'it'} to "forbiddenPaths" in .harness/charter.md (harness agents are then blocked; ask the owner first).` });
  }
  out.push(...wordingHints(lessons));
  return out;
}

// Wording (1.0.69). Two ways of writing a rule that agents follow less often, found with plain code:
//  - a conditional rule ("If you add a function, then …") was followed less than the same rule written as a direct
//    instruction in every harness/model pair where wording mattered (arXiv 2611.04367, Nov 2026); in the harness a
//    condition that names an area is better as a scope (`memory.mjs scope L7 "area"`), which also keeps the rule out
//    of tasks it does not concern;
//  - effort boosters (IMPORTANT, MUST, CRITICAL in capitals, "be extra careful", "!!!") add no compliance on current
//    models and can make them over-apply a rule (Anthropic, "Unhobbling agent harnesses", Dec 2026); a rule that truly
//    must hold is better as a check (charter, test, hook).
// These are hints, never errors: shown at `remember` and `lint`, not counted by doctor or session start.
export const WORDING_KINDS = ['wording-conditional', 'wording-booster'];
const CONDITIONAL_RE = /^(?:if|when|whenever|in case)\b[^.!?]{3,}?(?:,|\bthen\b)/i;
const BOOSTER_RE = /\b(?:IMPORTANT|CRITICAL|CRUCIAL|MUST|NEVER|ALWAYS|MANDATORY|ABSOLUTELY|REQUIRED)\b|\b(?:[Bb]e|[Ss]tay) (?:extra|very|super|especially|really) careful\b|!{2,}/;
export function wordingHints(lessons = []) {
  const out = [];
  for (const l of lessons) {
    const rule = lessonScope(l.text).rule.trim();
    const booster = rule.match(BOOSTER_RE);
    if (CONDITIONAL_RE.test(rule)) out.push({ kind: 'wording-conditional', ids: [l.id], hint: true, text: `${l.id} ("${short(l.text)}") starts with a condition. Agents follow "If … then …" rules less often than direct ones. Offer the person a direct wording; if the condition is an area of work, scope it instead: node .harness/memory.mjs scope ${l.id} "<area>".` });
    if (booster) out.push({ kind: 'wording-booster', ids: [l.id], hint: true, text: `${l.id} ("${short(l.text)}") uses "${booster[0]}" for emphasis. Capitals and "be extra careful" do not make current agents follow a rule more, and can make them over-apply it. Offer plain words; if it must never be broken, a check (charter, test or hook) enforces it.` });
  }
  return out;
}

export function lintLines(issues = lintRules()) {
  if (!issues.length) return [];
  const real = issues.filter((i) => !i.hint); const hints = issues.filter((i) => i.hint);
  return [
    ...(real.length ? [`Rules the user taught: ${real.length} thing(s) to check (only the person changes a rule):`, ...real.map((i) => `  ! ${i.text}`)] : []),
    ...(hints.length ? [`Wording hints (${hints.length}; optional, only the person rewords a rule):`, ...hints.map((i) => `  ~ ${i.text}`)] : [])
  ];
}
