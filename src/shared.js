// Shared between server and client.

// Based on the published AI Assessment Scale (Perkins, Furze, Roe & MacVaugh).
export const LEVELS = {
  1: {
    name: 'No AI',
    student: 'The AI assistant is off. Show your own thinking.',
    teacher: 'Assistant disabled. Good for baselines and in-class checks.',
  },
  2: {
    name: 'AI for planning',
    student: 'Brainstorm, ask questions, test ideas and outline. The AI will not write sentences for your draft.',
    teacher: 'Ideas, questions and outlines only. Drafting requests are blocked.',
  },
  3: {
    name: 'AI for editing',
    student: 'Get feedback on and polish writing you have already written. The AI will not write new content.',
    teacher: 'Feedback and edits on the student\'s own text. New content is blocked.',
  },
  4: {
    name: 'AI drafting + evaluation',
    student: 'The AI can draft parts. You must evaluate, change or reject everything it gives you.',
    teacher: 'AI may draft. Students are graded on how they evaluate and reshape it.',
  },
  5: {
    name: 'Full AI exploration',
    student: 'Use AI creatively however you like. Your judgment is still what gets graded.',
    teacher: 'Open use. Judgment is still measured.',
  },
};

export const DIMENSIONS = [
  { key: 'prompting', name: 'Prompting', desc: 'Asks specific, purposeful questions that move their own thinking forward' },
  { key: 'evaluation', name: 'Evaluation', desc: 'Checks AI output, catches weak or wrong suggestions, and says why' },
  { key: 'ownership', name: 'Ownership', desc: 'Reshapes AI help into their own work and voice instead of pasting it' },
  { key: 'understanding', name: 'Understanding', desc: 'Can explain their choices and the ideas in their work (explain-back)' },
];

export const CATEGORIES = [
  'Thesis & argument',
  'Evidence & research',
  'Structure & outline',
  'Wording & style',
  'Grammar & mechanics',
  'Fact-checking',
  'Concept explanation',
  'Full drafting',
];

export const overallFromDims = (dims) => {
  const vals = DIMENSIONS.map((d) => dims?.[d.key]?.score).filter((v) => typeof v === 'number');
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / (vals.length * 4)) * 100);
};

export const BRAND = 'Kenning';

// How students reach AI on an assignment.
export const ASSISTANT_MODES = {
  builtin: { name: 'Built-in assistant', desc: 'Students ask the assistant here. It enforces the AI level and logs every answer.' },
  outside: { name: 'Their own AI tools', desc: 'Students use ChatGPT, Gemini or anything else, and log each use here. No AI cost.' },
};

// What explain-back answers are for.
export const EXPLAIN_MODES = {
  off: { name: 'Off', desc: 'No explain-back questions.' },
  flag: { name: 'Flag who to talk to', desc: 'Answers decide who needs a live conversation. You set Understanding after you talk.' },
  graded: { name: 'Counts toward the score', desc: 'Answers feed the drafted Understanding score directly.' },
};

export const OUTSIDE_TOOLS = ['ChatGPT', 'Gemini', 'Copilot', 'Claude', 'Grammarly', 'Other'];

// Kinds of mistakes planted in sparring practice.
export const ERROR_TYPES = {
  fact: { name: 'Made-up fact', hint: 'A claim that is simply false' },
  source: { name: 'Fake or weak source', hint: 'A citation that does not exist or cannot back the claim' },
  logic: { name: 'Faulty reasoning', hint: 'A conclusion that does not follow' },
  bias: { name: 'One-sided framing', hint: 'Loaded wording that favors one side' },
  bug: { name: 'Code bug', hint: 'Code that would not do what was asked' },
};

// Level 1 allows nothing; levels 2 and 3 forbid drafting.
export const outsideLevel = (level, category) => level === 1 || (level <= 3 && category === 'Full drafting');
