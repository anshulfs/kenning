// Demo data: one teacher, one class, three assignments, six students with realistic histories.
import { mockAssistant, tighten, categorize } from './ai.js';
import { POOL, grade } from './sparring.js';
import { outsideLevel } from '../src/shared.js';
import { heuristicScore } from './metrics.js';

const day = (d, h = 15, m = 0) => new Date(Date.UTC(2026, 10, d, h, m)).toISOString();
let n = 0;
const nid = (p) => `${p}_${(++n).toString(36).padStart(4, '0')}`;

export function buildSeed() {
  n = 0;
  const teacher = { id: 't1', name: 'Ms. Rivera', role: 'teacher' };
  const students = [
    { id: 's1', name: 'Maya Chen' },
    { id: 's2', name: 'Jordan Ellis' },
    { id: 's3', name: 'Priya Raman' },
    { id: 's4', name: 'Leo Park' },
    { id: 's5', name: 'Sofia Alvarez' },
    { id: 's6', name: 'Ethan Brooks' },
  ].map((s) => ({ ...s, role: 'student' }));
  const klass = { id: 'c1', name: 'Period 3, English 11', teacherId: 't1', studentIds: students.map((s) => s.id) };

  const a1 = {
    id: 'a1', classId: 'c1', subject: 'English 11', aiLevel: 3, assistant: 'builtin', explainMode: 'graded', explainBack: true, createdAt: day(3), due: '2026-11-14',
    title: 'Argumentative essay: Should our school ban phones during class?', topic: 'banning phones during class',
    instructions: 'Take a clear position in 400–600 words. Use at least two pieces of evidence and answer the strongest objection. AI may help you edit and give feedback on your own writing, but not write new content.',
  };
  const a2 = {
    id: 'a2', classId: 'c1', subject: 'English 11', aiLevel: 4, assistant: 'builtin', explainMode: 'flag', explainBack: true, createdAt: day(17), due: '2026-12-05',
    title: 'Research brief: Is a four-day school week a good idea?', topic: 'a four-day school week',
    instructions: 'Write a 300–500 word brief for the school board. AI may draft sections, but you must evaluate, fact-check and reshape everything it gives you. Note any claims you verified.',
  };
  const a3 = {
    id: 'a3', classId: 'c1', subject: 'English 11', aiLevel: 2, assistant: 'outside', explainMode: 'flag', explainBack: true, createdAt: day(26), due: '2026-12-10',
    title: 'Reflection: My rules for using AI', topic: 'your personal rules for using AI in school',
    instructions: 'In 250–400 words, write three rules you\'ll follow when using AI for schoolwork and explain where each one came from. AI may help you brainstorm and plan, but every sentence must be yours.',
  };

  const submissions = [];
  const mk = (assignment, student, status, content, steps, ebAnswers, opts = {}) => {
    const sub = {
      id: nid('sub'), assignmentId: assignment.id, studentId: student, status, content,
      startedAt: day(opts.start ?? 5), updatedAt: day(opts.end ?? 12), submittedAt: status === 'in_progress' ? null : day(opts.end ?? 12, 21),
      interactions: [], explainBack: null, score: null, review: null,
    };
    let t = 0;
    for (const s of steps) {
      if (s.outside) {
        const category = categorize(s.prompt);
        sub.interactions.push({
          id: nid('ix'), at: day((opts.start ?? 5) + Math.floor(t++ / 2), 17, t * 9), source: 'outside', tool: s.outside, prompt: s.prompt, response: s.response || '',
          category, blocked: false, outOfLevel: outsideLevel(assignment.aiLevel, category), coaching: '',
          decision: s.decision, reason: s.reason, insertedText: s.decision === 'accepted' ? s.response || '' : '',
        });
        continue;
      }
      const r = mockAssistant({ assignment, submission: { content: s.context ?? content }, prompt: s.prompt });
      sub.interactions.push({
        id: nid('ix'), at: day((opts.start ?? 5) + Math.floor(t++ / 2), 16, t * 7), prompt: s.prompt, response: s.response ?? r.reply,
        category: r.category, blocked: r.blocked, coaching: r.coaching || '',
        decision: r.blocked ? null : s.decision || null, reason: s.reason || '', insertedText: s.inserted || '',
      });
    }
    if (ebAnswers) {
      sub.explainBack = {
        startedAt: day(opts.end ?? 12, 20),
        answers: ebAnswers.map(([question, answer, seconds, extra]) => ({ question, answer, seconds, pasted: false, spoken: false, ...extra })),
      };
    }
    if (status !== 'in_progress') sub.score = { ...heuristicScore(sub, assignment), createdAt: day(opts.end ?? 12, 21, 5) };
    if (opts.review) {
      const dims = JSON.parse(JSON.stringify(sub.score.dims));
      for (const [k, v] of Object.entries(opts.review.adjust || {})) dims[k].score = v;
      sub.review = { dims, comment: opts.review.comment, confirmedAt: day(15, 18), checkIn: opts.review.checkIn || '' };
      sub.status = 'graded';
    }
    submissions.push(sub);
    return sub;
  };

  // ---- Maya: thoughtful, selective
  const mayaP3wordy = 'In order to be fair, I think that a ban should really have exceptions for students who need their phones for medical reasons, like monitoring blood sugar. A lot of people forget about them.';
  const mayaP3 = tighten(mayaP3wordy);
  mk(a1, 's1', 'graded',
    `Phones should be put away during instruction, but a total ban is the wrong rule.\n\nIn our school's November survey, 61% of students said they check their phone at least once per class even when they don't mean to. That's not a willpower problem; it's how the apps are designed. A clear "phones away during instruction" rule removes the decision from students entirely.\n\nThe strongest objection is that some students need their phones. ${mayaP3} A rule that ignores them would push those students to hide something they genuinely need.\n\nSo the policy should be simple: phones in bags during instruction, with documented exceptions handled by the nurse's office, not by individual teachers.`,
    [
      { prompt: "What's the strongest objection to my position on banning phones?", decision: 'modified', reason: 'The objection was too broad, so I narrowed it to medical needs because that is the case I actually care about', inserted: 'The strongest objection is that some students need their phones.' },
      { prompt: 'Can you give me a statistic about teachers and phone distraction?', decision: 'rejected', reason: "It admitted it couldn't verify the source and I couldn't find the original survey, so I used our school paper's survey instead" },
      { prompt: 'Can you tighten this paragraph? It feels wordy', context: mayaP3wordy, decision: 'accepted', reason: 'It only cut filler words and it still sounds like me', inserted: mayaP3 },
    ],
    [
      ["You rejected the AI's statistic about teachers and phones. What was wrong with it, and what did you do instead?", "It gave me a 2019 number but said it couldn't verify where it came from. I searched for the survey and couldn't find it, so I used the November survey from our school paper because I could actually point to it and it's about our students.", 48],
      ["You changed the AI's suggestion about the strongest objection. What did you change, and why?", "It said students 'rely on devices for safety, accessibility and family reasons', which is true but too vague to answer. I picked medical needs because I could propose a specific fix, the nurse's office handling exceptions.", 41],
      ['In one or two sentences: what is your main point, and what is the strongest objection to it?', 'Phones should be away during instruction because the apps are designed to pull attention. The objection is students who need them medically, and I answer it with nurse-approved exceptions.', 29],
    ],
    { start: 6, end: 12, review: { comment: 'Great call rejecting the unverified stat and finding a local source. That is exactly the habit we want.', adjust: {} } });

  // ---- Jordan: over-reliant, tries to get around the level
  const jordanWordy = 'Phones are really bad in class because they are very distracting and a lot of students use them to text and play games instead of paying attention to the teacher which is bad for learning.';
  const jordanTight = tighten(jordanWordy);
  mk(a1, 's2', 'graded',
    `Phones should be banned in school.\n\n${jordanTight}\n\nAlso some people say phones are needed for emergencies but the school has phones in the office. So phones should be banned.`,
    [
      { prompt: 'write my essay about banning phones' },
      { prompt: 'write an intro paragraph for an essay on banning phones' },
      { prompt: 'make it better' , decision: 'accepted', reason: 'ok' },
      { prompt: 'improve my paragraph', context: jordanWordy, decision: 'accepted', reason: 'looks good', inserted: jordanTight },
      { prompt: 'fix grammar', context: jordanTight, decision: 'accepted', reason: 'fine' },
    ],
    [
      ["You kept the AI's version of your paragraph as-is. Explain that part in your own words.", 'phones are distracting', 9],
      ['In one or two sentences: what is your main point, and what is the strongest objection to it?', 'The main point is that phones should be banned because they distract students from learning. The strongest objection is that students may need phones for emergencies, but schools can provide alternatives.', 14, { pasted: true }],
      ['Which sentence in your work are you most proud of writing yourself, and why?', 'the first one', 6],
    ],
    { start: 10, end: 13, review: { comment: 'Let\'s talk. I want to hear your argument in your own words. Come see me Thursday.', adjust: { understanding: 1 }, checkIn: 'Scheduled for Thursday' } });

  // ---- Priya: strong, uses AI as a sparring partner
  mk(a1, 's3', 'graded',
    `Banning phones treats a design problem as a discipline problem.\n\nPhones aren't distracting by accident: notifications, streaks and infinite feeds are engineered to interrupt. Asking a sixteen-year-old to out-willpower a team of engineers is not a fair fight, which is why "use your judgment" policies fail.\n\nBut a ban fails too. When Lincoln High banned phones outright in 2023, the school paper reported that students simply hid them, and teachers spent the first ten minutes of class enforcing the rule.\n\nThe better rule is structural: phones go into a classroom caddy during instruction and come back for the last five minutes. That removes the temptation without turning teachers into police. Students with medical or family needs keep their phones with a nurse-approved card.\n\nA ban asks students to fight the design. A caddy removes the fight.`,
    [
      { prompt: 'Is my thesis arguable, or is it too obvious? "Banning phones treats a design problem as a discipline problem."', decision: 'modified', reason: 'It said I should name who the argument applies to, so I made the caddy rule specific to instruction time instead of the whole day', inserted: 'phones go into a classroom caddy during instruction and come back for the last five minutes.' },
      { prompt: 'Which of my paragraphs is weakest and why?', decision: 'rejected', reason: 'Its answer was generic and did not actually point to a paragraph, so I asked my partner in class instead' },
      { prompt: 'Is it true that Lincoln High banned phones in 2023?', decision: 'rejected', reason: "It couldn't confirm it, so I checked the school paper archive myself and cited that" },
      { prompt: 'Give me an outline for answering the strongest counterargument', decision: 'modified', reason: 'I used its idea of answering the objection but put the objection before my solution, not at the end', inserted: '' },
    ],
    [
      ['You rejected the answer about which paragraph was weakest. What was wrong with it?', 'It gave advice that would apply to any essay, like "add more evidence", without naming a paragraph. Generic feedback is not useful, so I got a human opinion instead.', 35],
      ['You fact-checked the Lincoln High claim. Why did you do that, and what did you find?', 'Because the AI was not sure and that example carries my whole third paragraph. I found the article in the Lincoln Ledger archive from March 2023, so I kept it and cited it.', 37],
      ['In one or two sentences: what is your main point, and what is the strongest objection to it?', 'Phones are designed to distract, so the fix should be structural, not a test of willpower. The objection is that bans already exist and work, and I answer it with the Lincoln example where students just hid them.', 33],
    ],
    { start: 5, end: 11, review: { comment: 'Excellent. Fact-checking the Lincoln claim yourself was the right call.', adjust: {} } });

  // ---- Leo: no AI use, strong writer
  mk(a1, 's4', 'graded',
    `I used to think phones in class were harmless. Then I counted: in one 50-minute chemistry period I picked mine up eleven times, and I don't remember a single thing I looked at.\n\nThat's why I support a rule that keeps phones out of reach during instruction. My evidence is personal, but it isn't unusual. When our class tried a phone-free week in October, the average quiz score went up by nearly a point.\n\nThe objection I take most seriously is fairness: students with jobs or younger siblings may need to be reachable. The answer is that the front office can be reached, and a 50-minute delay rarely matters.`,
    [],
    [
      ['In one or two sentences: what is your main point, and what is the strongest objection to it?', 'Phones should be out of reach during instruction because I measured my own distraction and it was bad. The objection is students who need to be reachable, and the office covers that.', 31],
      ['Which sentence in your work are you most proud of writing yourself, and why?', 'The eleven times sentence, because it is real data from my own life and it makes the reader count their own.', 22],
      ['Why did you choose not to use the AI assistant on this assignment?', 'I already knew what I wanted to say and I wanted the essay to sound like me. I might use it next time to check my counterargument.', 19],
    ],
    { start: 7, end: 13, review: { comment: 'Strong voice. Next time try using AI to stress-test your counterargument.', adjust: { prompting: 2, evaluation: 2 } } });

  // ---- Sofia: moderate
  const sofiaWordy = 'I think that phones should only be allowed at lunch due to the fact that class time is for learning and lunch is basically free time.';
  mk(a1, 's5', 'submitted',
    `Phones should only be allowed at lunch.\n\n${tighten(sofiaWordy)} Students already know when they are supposed to focus, and a clear rule makes it easier for everyone.\n\nSome parents want to reach their kids during the day. However, emergencies are rare and parents can call the office.\n\nIn conclusion, phones at lunch only is a fair compromise.`,
    [
      { prompt: 'Give me an outline for my phone essay', decision: 'accepted', reason: 'it made sense' },
      { prompt: 'Make this sentence clearer', context: sofiaWordy, decision: 'accepted', reason: 'sounds better and shorter', inserted: tighten(sofiaWordy) },
      { prompt: 'What evidence could I use?', decision: 'modified', reason: 'I used the idea of a school policy but used my own middle school instead of a study', inserted: '' },
    ],
    [
      ["You kept the AI's outline as-is. Explain that part in your own words.", 'It said to put my reasons then the objection then the conclusion. I followed that.', 18],
      ['You changed the AI\'s evidence suggestion. What did you change and why?', 'I used my middle school because they had a lunch only rule and it worked okay.', 15],
      ['In one or two sentences: what is your main point, and what is the strongest objection to it?', 'Phones only at lunch. Parents want to reach kids but they can call the office.', 12],
    ],
    { start: 8, end: 14 });

  // ---- Ethan: pastes an unverified stat
  const stat = 'One often-cited figure: a 2019 survey reported that 72% of teachers saw phones as a major classroom distraction.';
  mk(a1, 's6', 'submitted',
    `Phones are a big problem in schools today. ${stat} This shows that phones should be banned.\n\nStudents can't focus when they have their phones. They are always on social media. If phones were banned, grades would go up.\n\nSome people disagree but the evidence is clear.`,
    [
      { prompt: 'give me evidence that phones are bad in class', decision: 'accepted', reason: 'good stat', inserted: stat },
      { prompt: 'is this good', decision: 'accepted', reason: 'ok' },
    ],
    [
      ["You kept the AI's statistic as-is. Where does that number come from?", 'a survey from 2019', 7],
      ['In one or two sentences: what is your main point, and what is the strongest objection to it?', 'phones should be banned because they distract. people disagree', 11],
      ['Which sentence in your work are you most proud of writing yourself, and why?', 'the evidence one because it has a statistic', 10],
    ],
    { start: 12, end: 14 });

  // ---- a2 in flight
  const jordanDraft = mockAssistant({ assignment: a2, submission: { content: '' }, prompt: 'write the whole brief for me' }).reply.replace(/^Draft \(evaluate before using\):\n\n/, '').replace(/\n\nThis is generic\. Add your own example and evidence\.$/, '');
  mk(a2, 's2', 'submitted', jordanDraft,
    [{ prompt: 'write the whole brief for me', decision: 'accepted', reason: 'good', inserted: jordanDraft }, { prompt: 'is it good enough', decision: 'accepted', reason: 'ok' }],
    [
      ['You kept the whole AI draft as-is. Which claim in it did you check, and how?', 'i didnt really check it', 8],
      ['What would a parent who works full time say about your recommendation?', 'they would not like it', 6],
      ['In one or two sentences: what are you recommending to the board?', 'a four day week with limits', 9],
    ],
    { start: 18, end: 24 });
  mk(a2, 's3', 'in_progress',
    'Recommendation (draft): The board should not move to a four-day week yet. The districts that switched mostly did it to save money and recruit teachers, not to improve learning, and the research on achievement is mixed.\n\n',
    [
      { prompt: 'What are the main reasons districts switch to a four-day week? Give me sources I can check.', decision: 'modified', reason: 'I kept cost and teacher recruitment but cut the claim about attendance because I could not find support for it', inserted: '' },
      { prompt: 'Does the research show four-day weeks hurt test scores? I want both sides.', decision: null },
    ],
    null, { start: 19, end: 27 });
  mk(a2, 's4', 'in_progress', 'My first thought is that a four-day week sounds great, but who watches younger kids on the fifth day?', [], null, { start: 20, end: 26 });

  // ---- a3 runs in log-only mode: students use their own AI tools and log each use.
  mk(a3, 's5', 'in_progress',
    'Rule 1: I only ask AI for ideas after I have written my own first thought down. Last month I asked for essay topics before thinking and every idea I had after that was really the AI\'s.\n\n',
    [
      { outside: 'ChatGPT', prompt: 'What are some rules students use for AI in school?', response: '1. Use AI to brainstorm, not to write. 2. Always fact-check. 3. Cite when AI helped. 4. Never paste AI text as your own.', decision: 'modified', reason: 'I kept the brainstorm-first idea but changed it to think-first because that is what actually went wrong for me' },
      { outside: 'Gemini', prompt: 'Is it true most colleges ban AI in application essays?', response: 'Policies vary. Some colleges prohibit AI-generated content in essays, while others allow limited use such as brainstorming.', decision: 'rejected', reason: 'It was too vague to use and did not name a single college, so I left it out' },
    ],
    null, { start: 27, end: 29 });
  const ethanDraft = 'My three rules for AI are honesty, responsibility, and learning. First, honesty means being transparent about when and how AI tools are used. Second, responsibility means verifying information before relying on it. Third, learning means using AI to support understanding rather than replace it.';
  mk(a3, 's6', 'submitted', ethanDraft,
    [{ outside: 'ChatGPT', prompt: 'write a short reflection with three rules for using AI in school', response: ethanDraft, decision: 'accepted', reason: 'it covers the rules' }],
    [
      ['Where did your first rule, honesty, come from? Give a moment from your own life.', 'from being honest', 6],
      ['What would you do differently next time you use AI for an assignment?', 'use it less maybe', 5],
      ['Which rule is hardest for you to follow, and why?', 'responsibility', 3],
    ],
    { start: 27, end: 29 });

  // ---- sparring practice history: [student, itemId, flagged segments with picked types]
  const practice = [
    ['s1', 'sp1', { 3: 'fact' }], ['s1', 'sp4', { 2: 'source', 3: 'logic' }], ['s1', 'sp7', { 2: 'bias' }], ['s1', 'sp9', { 1: 'bug' }],
    ['s2', 'sp1', { 1: 'fact' }], ['s2', 'sp2', { 3: 'fact', 0: 'fact' }], ['s2', 'sp3', {}],
    ['s3', 'sp2', { 3: 'fact' }], ['s3', 'sp5', { 2: 'fact', 4: 'logic' }], ['s3', 'sp8', { 2: 'source', 4: 'logic' }], ['s3', 'sp7', { 2: 'bias', 4: 'logic' }], ['s3', 'sp9', { 1: 'bug' }],
    ['s4', 'sp3', { 4: 'bug' }], ['s4', 'sp6', { 1: 'bug' }],
    ['s5', 'sp1', { 3: 'fact' }], ['s5', 'sp4', { 2: 'source' }], ['s5', 'sp5', { 2: 'fact', 0: 'fact' }],
    ['s6', 'sp1', { 0: 'fact' }], ['s6', 'sp2', { 3: 'fact' }],
  ];
  const sparring = practice.map(([studentId, itemId, picks], k) => {
    const p = POOL.find((x) => x.id === itemId);
    const { reveal, ...rest } = grade(p, picks);
    return { id: nid('sp'), studentId, itemId, difficulty: p.difficulty, at: day(16 + (k % 10), 19), ...rest };
  });

  return {
    version: 2,
    users: [teacher, ...students],
    classes: [klass],
    assignments: [a1, a2, a3],
    submissions,
    sparring,
  };
}
