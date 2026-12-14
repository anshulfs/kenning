// Deterministic signals computed from a submission's decision log.
import { DIMENSIONS, overallFromDims } from '../src/shared.js';

export const wc = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const sentences = (t) => (t || '').split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);

export function reasonQuality(r) {
  const words = wc(r);
  const specific = /\b(because|but|since|wrong|missing|source|evidence|tone|voice|actually|instead|not|already|vague|generic|true|check|my own|cite|weak|too)\b/i.test(r || '');
  return Math.min(1, words / 12) * 0.6 + (specific ? 0.4 : 0);
}

const PURPOSEFUL = /(\?|\bmy\b|\bwhy\b|\bhow\b|\bwhich\b|\bcompare\b|\bcheck\b|\bweak|\bcounter|\bverify|\bsource|\bstronger|\bdoes this\b)/i;

export function computeMetrics(sub) {
  const ints = sub.interactions || [];
  const answered = ints.filter((i) => !i.blocked);
  const decided = answered.filter((i) => i.decision);
  const c = { accepted: 0, modified: 0, rejected: 0 };
  decided.forEach((i) => c[i.decision]++);
  const n = decided.length;
  const content = sub.content || '';

  // How much of the final text is AI text that was never changed.
  let aiChars = 0;
  for (const i of decided) {
    if (i.decision === 'accepted' && i.insertedText) {
      for (const s of sentences(i.insertedText)) if (s.length > 20 && content.includes(s)) aiChars += s.length;
    }
  }
  const aiShare = content.length ? Math.min(1, aiChars / content.length) : 0;

  const categories = {};
  for (const i of ints) categories[i.category] = (categories[i.category] || 0) + 1;

  return {
    prompts: ints.length,
    blocked: ints.filter((i) => i.blocked).length,
    outside: ints.filter((i) => i.source === 'outside').length,
    outOfLevel: ints.filter((i) => i.outOfLevel).length,
    undecided: answered.length - n,
    decided: n,
    ...c,
    asIsRate: n ? c.accepted / n : 0,
    modifyRate: n ? c.modified / n : 0,
    rejectRate: n ? c.rejected / n : 0,
    aiShare,
    reasonQuality: avg(decided.map((i) => reasonQuality(i.reason))),
    purposefulRate: ints.length ? ints.filter((i) => PURPOSEFUL.test(i.prompt)).length / ints.length : 0,
    avgPromptWords: avg(ints.map((i) => wc(i.prompt))),
    words: wc(content),
    categories,
  };
}

const clamp = (x) => Math.max(1, Math.min(4, Math.round(x)));
const pct = (x) => `${Math.round(x * 100)}%`;

// Rule-based judgment draft. Used when Claude isn't configured, and as a sanity anchor.
export function heuristicScore(sub, assignment = {}) {
  const m = computeMetrics(sub);
  const eb = (sub.explainBack?.answers || []).filter((a) => a.answer);
  const ebWords = avg(eb.map((a) => wc(a.answer)));
  const ebReasoned = eb.length ? eb.filter((a) => /\b(because|so that|i chose|i decided|i kept|i rejected|i changed|which is why|since)\b/i.test(a.answer)).length / eb.length : 0;
  const pasted = eb.filter((a) => a.pasted).length;

  const dims = {};
  if (!m.prompts) {
    dims.prompting = { score: 2, rationale: 'No AI use on this assignment, so prompting skill could not be observed.' };
    dims.evaluation = { score: 2, rationale: 'No AI output to evaluate.' };
  } else {
    dims.prompting = {
      score: clamp(1 + Math.min(1.4, m.avgPromptWords / 14) + 1.6 * m.purposefulRate - Math.min(1, 0.5 * (m.blocked + m.outOfLevel))),
      rationale: `${m.prompts} prompts, averaging ${Math.round(m.avgPromptWords)} words; ${pct(m.purposefulRate)} were targeted questions about their own work${m.blocked ? `; ${m.blocked} tried to get the AI to do work the assignment's AI level doesn't allow` : ''}${m.outOfLevel ? `; ${m.outOfLevel} logged outside-AI use went past the AI level` : ''}.`,
    };
    dims.evaluation = {
      score: m.decided ? clamp(1 + 1.6 * (m.rejectRate + m.modifyRate) + 1.6 * m.reasonQuality) : 1,
      rationale: m.decided
        ? `Kept ${m.accepted} as-is, changed ${m.modified}, rejected ${m.rejected}. Reasons were ${m.reasonQuality > 0.65 ? 'specific' : m.reasonQuality > 0.4 ? 'sometimes specific' : 'mostly thin'}.`
        : 'Never recorded a decision on AI output.',
    };
  }
  dims.ownership = {
    score: clamp(1 + 3 * (1 - m.aiShare) - 0.9 * m.asIsRate + 0.4 * m.modifyRate),
    rationale: `About ${pct(m.aiShare)} of the final text is unchanged AI wording.${m.asIsRate > 0.5 ? ' Most AI output was used as-is.' : ''}`,
  };
  dims.understanding = eb.length
    ? {
        score: clamp(1 + Math.min(1.8, ebWords / 22) + 1.2 * ebReasoned - pasted * 0.8),
        rationale: `Explain-back answers averaged ${Math.round(ebWords)} words; ${pct(ebReasoned)} explained a reason for a choice.${pasted ? ` ${pasted} answer(s) were pasted in.` : ''}`,
      }
    : { score: 2, rationale: 'No explain-back answers yet.' };

  const uDraft = dims.understanding.score;
  if (assignment.explainMode === 'flag') {
    dims.understanding = { score: null, rationale: `Set this after you talk with them. Explain-back signals: ${dims.understanding.rationale}`, pending: true };
  }
  const overall = overallFromDims(dims);
  const ranked = DIMENSIONS.filter((d) => dims[d.key].score != null).sort((a, b) => dims[a.key].score - dims[b.key].score);
  const weakest = ranked[0];
  const flagReasons = [];
  if (m.aiShare > 0.35) flagReasons.push('a large share of unchanged AI text');
  if (eb.length && uDraft <= 1) flagReasons.push('weak explain-back answers');
  if (pasted) flagReasons.push('pasted explain-back answers');
  if (m.blocked >= 2) flagReasons.push('repeated attempts to get around the AI level');
  if (m.outOfLevel) flagReasons.push('outside AI use beyond the AI level');

  const handedOff = Object.entries(
    (sub.interactions || []).filter((i) => i.decision === 'accepted').reduce((acc, i) => ((acc[i.category] = (acc[i.category] || 0) + 1), acc), {}),
  )
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => k)
    .slice(0, 3);

  const talking = [];
  const rej = (sub.interactions || []).find((i) => i.decision === 'rejected');
  const acc = (sub.interactions || []).find((i) => i.decision === 'accepted');
  if (acc) talking.push(`Ask them to explain, without notes, the part they kept from the AI about "${acc.prompt.slice(0, 60)}".`);
  if (rej) talking.push(`Ask what made them reject the AI's answer to "${rej.prompt.slice(0, 60)}", and what they did instead.`);
  talking.push(`Ask for the strongest objection to their main point and how they'd answer it.`);

  return {
    dims,
    overall,
    summary: dims[ranked[0].key].score === dims[ranked[ranked.length - 1].key].score
      ? `Overall ${overall}/100. Every scored skill is at ${dims[ranked[0].key].score} out of 4.`
      : `Overall ${overall}/100. Strongest area: ${ranked[ranked.length - 1].name.toLowerCase()}. Weakest: ${weakest.name.toLowerCase()}.`,
    flag: flagReasons.length > 0,
    flagReason: flagReasons.length ? `Check in live: ${flagReasons.join(', ')}.` : '',
    talkingPoints: talking,
    handedOff,
    source: 'rules',
  };
}
