// AI layer: real Claude when credentials exist, a built-in demo engine otherwise.
// Every live call falls back to the demo engine on error so a demo never breaks.
import Anthropic from '@anthropic-ai/sdk';
import { LEVELS, DIMENSIONS, CATEGORIES, BRAND, overallFromDims } from '../src/shared.js';
import { computeMetrics, heuristicScore } from './metrics.js';

const MODEL = process.env.DISCERN_MODEL || 'claude-opus-5-5';
let client = null;

// Live mode needs an explicit API key for this app. We deliberately ignore other
// ambient credentials and base-URL overrides (e.g. from an IDE or desktop app).
export const aiMode = () => (process.env.DISCERN_MOCK !== '1' && process.env.ANTHROPIC_API_KEY ? 'live' : 'demo');

async function callJSON(system, user, schema) {
  client ??= new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
    authToken: null,
    baseURL: process.env.DISCERN_API_BASE_URL || 'https://api.anthropic.com',
  });
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    system,
    messages: [{ role: 'user', content: user }],
  });
  if (res.stop_reason === 'refusal') throw new Error('Model declined the request');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text);
}

async function withFallback(name, live, demo) {
  if (aiMode() === 'live') {
    try {
      return { ...(await live()), source: 'claude' };
    } catch (e) {
      console.warn(`[ai] ${name} fell back to demo engine:`, e.message);
    }
  }
  return { ...demo(), source: 'demo' };
}

const obj = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });

// ---------------------------------------------------------------- assistant

const ASSISTANT_SCHEMA = obj({
  reply: { type: 'string' },
  blocked: { type: 'boolean' },
  category: { type: 'string', enum: CATEGORIES },
  coaching: { type: 'string' },
});

const LEVEL_RULES = {
  1: 'AI is OFF. Refuse every request (blocked=true) and briefly encourage the student to work on their own.',
  2: 'PLANNING ONLY. You may brainstorm angles, ask Socratic questions, suggest outlines, explain concepts, and point to kinds of evidence. You must NOT write sentences or paragraphs that could be pasted into the draft. If asked to write, set blocked=true and offer a planning alternative.',
  3: 'EDITING ONLY. You may give feedback on, and suggest edits to, text the student has ALREADY written (shown in their draft). You must NOT write new content, new paragraphs, or new arguments. If asked for new content, set blocked=true and offer to give feedback on what they have.',
  4: 'DRAFTING ALLOWED. You may draft content, but keep drafts short (under 120 words) so the student must evaluate and extend them. Remind them briefly to check claims.',
  5: 'OPEN USE. Help however is useful. Keep answers focused and under 180 words.',
};

export async function assistantReply({ assignment, submission, prompt }) {
  const history = (submission.interactions || []).slice(-6)
    .map((i) => `Student: ${i.prompt}\nAssistant: ${i.response}${i.decision ? `\n[Student ${i.decision} this${i.reason ? `: "${i.reason}"` : ''}]` : ''}`)
    .join('\n\n');
  return withFallback(
    'assistant',
    () =>
      callJSON(
        `You are the built-in AI assistant inside ${BRAND}, a school writing workspace where students are graded on how well they use AI.
Assignment: "${assignment.title}" (${assignment.subject}).
Instructions from the teacher: ${assignment.instructions}
AI level ${assignment.aiLevel} – ${LEVELS[assignment.aiLevel].name}. Rule you must enforce: ${LEVEL_RULES[assignment.aiLevel]}
Write for a high school student. Be concise and concrete. Plain text, no markdown headings; short lists are fine.
category: the single best label for what the student asked for.
coaching: one short sentence of AI-literacy coaching ONLY if the prompt shows over-reliance (e.g. asking AI to do the thinking, vague "make it better" requests, or trying to bypass the level); otherwise an empty string.`,
        `Student's current draft:\n"""\n${submission.content || '(empty)'}\n"""\n\nRecent conversation:\n${history || '(none)'}\n\nNew student message: ${prompt}`,
        ASSISTANT_SCHEMA,
      ),
    () => mockAssistant({ assignment, submission, prompt }),
  );
}

// ---------------------------------------------------------------- explain-back

const QUESTIONS_SCHEMA = obj({
  questions: { type: 'array', items: obj({ question: { type: 'string' }, refInteractionId: { type: 'string' } }) },
});

export async function explainBackQuestions({ assignment, submission }) {
  const log = (submission.interactions || [])
    .map((i) => `[${i.id}] asked: "${i.prompt}" -> ${i.blocked ? 'blocked' : i.decision || 'no decision'}${i.reason ? ` (reason: "${i.reason}")` : ''}`)
    .join('\n');
  return withFallback(
    'explain-back',
    () =>
      callJSON(
        `You write short explain-back questions: a quick oral-defense check that a student understands their own work and the AI-use decisions they made. Write exactly 3 questions, each answerable in 30–60 seconds out loud. Make them specific to THIS student's draft and decision log so they cannot be answered by pasting the question into a chatbot. At least one question should ask about a specific decision (kept, changed or rejected AI output). refInteractionId is the bracketed id the question is about, or "" if none.`,
        `Assignment: ${assignment.title}\nFinal draft:\n"""\n${submission.content}\n"""\nDecision log:\n${log || '(no AI use)'}`,
        QUESTIONS_SCHEMA,
      ),
    () => mockQuestions({ submission }),
  );
}

// ---------------------------------------------------------------- judgment score

const dim = obj({ score: { type: 'integer', enum: [1, 2, 3, 4] }, rationale: { type: 'string' } });
const SCORE_SCHEMA = obj({
  dims: obj(Object.fromEntries(DIMENSIONS.map((d) => [d.key, dim]))),
  summary: { type: 'string' },
  flag: { type: 'boolean' },
  flagReason: { type: 'string' },
  talkingPoints: { type: 'array', items: { type: 'string' } },
  handedOff: { type: 'array', items: { type: 'string', enum: CATEGORIES } },
});

export async function scoreSubmission({ assignment, submission }) {
  const m = computeMetrics(submission);
  const log = (submission.interactions || [])
    .map((i, n) => `#${n + 1} [${i.category}]${i.source === 'outside' ? ` (outside tool: ${i.tool}, self-reported${i.outOfLevel ? ', BEYOND THE AI LEVEL' : ''})` : ''} Student: "${i.prompt}"\nAI: "${(i.response || '(not pasted)').slice(0, 600)}"\nOutcome: ${i.blocked ? 'BLOCKED by AI level' : i.decision || 'no decision'}${i.reason ? ` — reason: "${i.reason}"` : ''}${i.decision === 'modified' && i.insertedText ? `\nStudent's edited version: "${i.insertedText.slice(0, 400)}"` : ''}`)
    .join('\n\n');
  const eb = (submission.explainBack?.answers || [])
    .map((a) => `Q: ${a.question}\nA (${a.seconds}s${a.pasted ? ', PASTED' : ''}${a.spoken ? ', spoken' : ''}): ${a.answer}`)
    .join('\n\n');
  const heur = heuristicScore(submission, assignment);
  const result = await withFallback(
    'score',
    () =>
      callJSON(
        `You pre-draft an "AI-use judgment" score for a teacher to confirm. You are measuring how well the student used AI, not how good the essay is.
Rubric (1–4 each):
${DIMENSIONS.map((d) => `- ${d.key}: ${d.desc}`).join('\n')}
4 = exemplary, 3 = proficient, 2 = developing, 1 = beginning.
Each rationale: one or two sentences citing specific evidence from the log (quote short phrases). Be fair: rejecting weak AI output with a clear reason is strong evidence of judgment; using AI little is not a penalty by itself.
flag=true when the teacher should have a short live conversation (e.g. explain-back answers don't match the work, pasted answers, heavy unchanged AI text). talkingPoints: 2–3 questions the teacher can ask in that conversation. handedOff: categories where the student let the AI do the thinking.
Computed signals (trust these numbers): ${JSON.stringify({ ...m, categories: undefined })}`,
        `Assignment: ${assignment.title} (AI level ${assignment.aiLevel}: ${LEVELS[assignment.aiLevel].name})\n\nFinal work:\n"""\n${submission.content}\n"""\n\nDecision log:\n${log || '(no AI use)'}\n\nExplain-back:\n${eb || '(none)'}`,
        SCORE_SCHEMA,
      ),
    () => heur,
  );
  if (assignment.explainMode === 'flag' && result.dims.understanding.score != null) {
    const draft = result.dims.understanding.score;
    result.dims.understanding = { score: null, pending: true, rationale: `Set this after you talk with them. Explain-back read: ${result.dims.understanding.rationale}` };
    if (draft <= 2 && !result.flag) Object.assign(result, { flag: true, flagReason: 'Check in live: explain-back answers were thin.' });
  }
  return { ...result, overall: overallFromDims(result.dims) };
}

// ================================================================ demo engine

const has = (re, s) => re.test(s);
const DRAFT_RE = /\b(write|draft|generate|compose|finish|complete|create|give me)\b[^.?!]*\b(essay|paragraph|intro|introduction|conclusion|report|section|thesis|whole|entire|body|it for me|this for me|discussion|reflection|brief|response|summary|letter|speech|story|poem)\b/i;

export function categorize(p) {
  if (DRAFT_RE.test(p) && !/\b(outline|angles?|ideas?|feedback|objections?|questions?|evidence|sources?)/i.test(p)) return 'Full drafting';
  if (has(/\b(true|accurate|correct|fact|verify|real)\b/i, p)) return 'Fact-checking';
  if (has(/\b(evidence|source|stat|data|example|study|research|quote|cite)/i, p)) return 'Evidence & research';
  if (has(/\b(thesis|claim|argument|counter|position|stance|rebut)/i, p)) return 'Thesis & argument';
  if (has(/\b(outline|structure|organi[sz]e|order|plan|sections?|flow)\b/i, p)) return 'Structure & outline';
  if (has(/\b(grammar|spelling|punctuation|comma|typo)/i, p)) return 'Grammar & mechanics';
  if (has(/\b(word|tone|sound|phrase|reword|rephrase|tighten|clearer|concise|flow|better|improve|style)/i, p)) return 'Wording & style';
  if (has(/\b(what is|what's|explain|mean|why does|how does|difference)\b/i, p)) return 'Concept explanation';
  return 'Thesis & argument';
}

const topicOf = (a) => a.topic || a.title.replace(/^[^:]*:\s*/, '');
const lastParagraph = (t) => (t || '').split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean).pop() || '';

export function tighten(text) {
  return text
    .replace(/\b(very|really|just|basically|actually|kind of|sort of)\s+/gi, '')
    .replace(/\bin order to\b/gi, 'to')
    .replace(/\bI think that\s+/gi, '')
    .replace(/\bdue to the fact that\b/gi, 'because')
    .replace(/\ba lot of\b/gi, 'many')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function mockAssistant({ assignment, submission, prompt }) {
  const level = assignment.aiLevel;
  const category = categorize(prompt);
  const topic = topicOf(assignment);
  const draft = submission.content || '';
  const wantsDraft = category === 'Full drafting';
  const vague = /^(make|help|fix|improve)( it| this| my (essay|work|writing))?( better)?\.?$/i.test(prompt.trim());

  if (level === 1)
    return { blocked: true, category, reply: 'AI is turned off for this assignment (Level 1: No AI). Your teacher wants to see your own thinking here.', coaching: '' };
  if (level === 2 && wantsDraft)
    return {
      blocked: true,
      category,
      reply: `This assignment is Level 2 (AI for planning), so I can't write it for you. I can help you plan, though. For example: "Give me three angles on ${topic}", or "What's the strongest objection to my thesis?"`,
      coaching: 'Ask for angles, objections or an outline instead of finished sentences. That planning is the part you\'re graded on.',
    };
  if (level === 3 && wantsDraft)
    return {
      blocked: true,
      category,
      reply: 'This assignment is Level 3 (AI for editing), so I can only work with writing you have already done. Write a rough version first, then ask me for feedback on a specific paragraph.',
      coaching: 'A rough draft of your own beats a polished AI draft here. Write first, then ask for targeted feedback.',
    };
  if (vague)
    return {
      blocked: false,
      category: 'Wording & style',
      reply: 'Happy to help. "Better" how? Tell me what you\'re unsure about, for example: Is my thesis clear? Is my evidence convincing? Does paragraph 2 repeat paragraph 1?',
      coaching: 'Specific questions get more useful answers. Name the part and the problem.',
    };

  const para = lastParagraph(draft);
  const replies = {
    'Thesis & argument': () =>
      level <= 2 || !draft
        ? `Three angles you could take on ${topic}:\n1. Focus on who benefits and who pays the cost.\n2. Argue a middle position: a rule with specific exceptions.\n3. Challenge the question's assumption itself.\nWhich one do you actually believe? Pick the one you could defend out loud.`
        : `Your claim is clearest where you commit to a position. A reader could object: "${topic} affects different students differently." Consider naming who your argument applies to, and answer that objection in one sentence.`,
    'Evidence & research': () =>
      `Kinds of evidence that would work for ${topic}:\n- A study or survey (check who funded it and the sample size)\n- A specific school's policy and what happened after\n- A first-hand observation of your own\nOne often-cited figure: a 2019 survey reported that 72% of teachers saw phones as a major classroom distraction. I can't verify the source here, so check it before you use it.`,
    'Structure & outline': () =>
      `A possible outline:\n1. Hook + your position in one sentence\n2. Strongest reason, with evidence\n3. Second reason, with evidence\n4. The best objection, and your answer to it\n5. Conclusion: what should change, and for whom\nWhat would you move or cut?`,
    'Wording & style': () =>
      para
        ? `Here's a tighter version of your last paragraph:\n\n"${tighten(para)}"\n\nI cut filler words. Check that it still sounds like you.`
        : 'Write a paragraph first and I can suggest specific edits.',
    'Grammar & mechanics': () =>
      para ? `Corrected version of your last paragraph:\n\n"${tighten(para).replace(/\bi\b/g, 'I').replace(/\s+,/g, ',')}"` : 'Paste or write a paragraph first and I\'ll check the mechanics.',
    'Fact-checking': () =>
      'I can\'t confirm that with certainty. Look for the original source (a government site, a peer-reviewed study or the organization itself), and check the date. If you can\'t find the original, don\'t use the claim.',
    'Concept explanation': () =>
      `Short version: it depends on the mechanism. Try explaining it back to me in one sentence, and I'll tell you what's missing. That's faster than me lecturing.`,
    'Full drafting': () =>
      `Draft (evaluate before using):\n\n${topic[0].toUpperCase() + topic.slice(1)} is not a simple yes-or-no question. The strongest case rests on what students lose when attention is divided, but any policy also has to account for the students who rely on their devices for safety, accessibility or family responsibilities. A workable rule would set clear limits during instruction while leaving room for those needs.\n\nThis is generic. Add your own example and evidence.`,
  };
  return { blocked: false, category, reply: replies[category](), coaching: '' };
}

function mockQuestions({ submission }) {
  const ints = submission.interactions || [];
  const qs = [];
  const rej = ints.find((i) => i.decision === 'rejected');
  const mod = ints.find((i) => i.decision === 'modified');
  const acc = ints.find((i) => i.decision === 'accepted');
  if (rej) qs.push({ question: `You rejected the AI's answer when you asked "${rej.prompt.slice(0, 70)}". What was wrong with it, and what did you do instead?`, refInteractionId: rej.id });
  if (mod) qs.push({ question: `You changed the AI's suggestion for "${mod.prompt.slice(0, 70)}". What did you change, and why is your version better?`, refInteractionId: mod.id });
  if (acc) qs.push({ question: `You kept the AI's answer to "${acc.prompt.slice(0, 70)}" as-is. Explain that part in your own words, as if to a classmate.`, refInteractionId: acc.id });
  qs.push({ question: 'In one or two sentences: what is your main point, and what is the strongest objection to it?', refInteractionId: '' });
  qs.push({ question: 'Which sentence in your work are you most proud of writing yourself, and why?', refInteractionId: '' });
  return { questions: qs.slice(0, 3) };
}
