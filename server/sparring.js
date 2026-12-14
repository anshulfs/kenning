// AI sparring: pre-made "AI answers" with planted mistakes. No live AI needed.
// Each segment is one sentence (or one line of code); `err` marks a planted mistake.
import { ERROR_TYPES } from '../src/shared.js';

const s = (t, type, why) => (type ? { t, err: { type, why } } : { t });

export const POOL = [
  // ---- difficulty 1: one obvious mistake
  {
    id: 'sp1', difficulty: 1, kind: 'text', subject: 'Science',
    prompt: 'Explain photosynthesis in simple terms.',
    segments: [
      s('Photosynthesis is how plants turn light into chemical energy they can store.'),
      s('Plants take in carbon dioxide from the air and water from the soil.'),
      s('Using energy from sunlight, they make glucose and release oxygen.'),
      s('Most of this happens in the mitochondria, the green parts of plant cells.', 'fact', 'It happens in chloroplasts. Mitochondria handle respiration, and they are not what makes leaves green.'),
      s("That's why plants sit at the base of almost every food chain on land."),
    ],
  },
  {
    id: 'sp2', difficulty: 1, kind: 'text', subject: 'History',
    prompt: 'Give me a quick summary of the first Moon landing.',
    segments: [
      s('Apollo 11 landed on the Moon on July 20, 1969.'),
      s('Neil Armstrong and Buzz Aldrin walked on the surface while Michael Collins stayed in orbit.'),
      s('Armstrong was the first person to step onto the Moon.'),
      s('The astronauts spent about three days exploring the surface before heading home.', 'fact', 'They spent about 21 hours on the surface, and only about two and a half hours outside the lander.'),
      s('The crew splashed down in the Pacific Ocean on July 24, 1969.'),
    ],
  },
  {
    id: 'sp3', difficulty: 1, kind: 'code', subject: 'Computer science',
    prompt: 'Write a Python function that returns the average of a list of numbers.',
    segments: [
      s('def average(nums):'),
      s('    total = 0'),
      s('    for n in nums:'),
      s('        total += n'),
      s('    return total / (len(nums) - 1)', 'bug', 'It divides by one less than the count. The average is total / len(nums), and this version crashes on a one-item list.'),
    ],
  },
  // ---- difficulty 2: two mistakes, one of them about reasoning or sources
  {
    id: 'sp4', difficulty: 2, kind: 'text', subject: 'English',
    prompt: 'Give me evidence that phone bans improve grades.',
    segments: [
      s('Several countries have restricted phones in schools, including France in 2018.'),
      s('A widely cited 2015 study from the London School of Economics found test scores rose after schools banned phones, especially for lower-achieving students.'),
      s('A 2024 Harvard study proved that every school that banned phones saw grades rise by 20%.', 'source', 'There is no such study. "Every school" and a round 20% are warning signs of an invented source.'),
      s('Since grades went up after the bans, the bans must be what caused the improvement.', 'logic', 'Something happening after a change does not prove the change caused it. Other things changed at the same time.'),
      s('Results vary, so it is worth looking for studies of schools like yours.'),
    ],
  },
  {
    id: 'sp5', difficulty: 2, kind: 'text', subject: 'History',
    prompt: 'Why did the Titanic sink so badly?',
    segments: [
      s('The Titanic struck an iceberg in the North Atlantic late on April 14, 1912.'),
      s('The collision opened several of its watertight compartments to the sea.'),
      s('There were enough lifeboats for everyone, but most passengers refused to get in them.', 'fact', 'There were lifeboats for only about half the people on board. Some left partly empty, but the shortage was the real problem.'),
      s('The ship sank in under three hours, early on April 15.'),
      s('Because the Titanic was the largest ship of its time, its sinking proves that big ships are always more dangerous.', 'logic', 'One disaster cannot prove a rule about all large ships. It generalizes from a single case.'),
      s('The disaster led to international rules requiring enough lifeboat space for everyone aboard.'),
    ],
  },
  {
    id: 'sp6', difficulty: 2, kind: 'code', subject: 'Computer science',
    prompt: 'Write a JavaScript function that checks whether a number is even.',
    segments: [
      s('function isEven(n) {'),
      s('  if (n % 2 = 0) {', 'bug', 'A single = assigns instead of comparing. It should be n % 2 === 0.'),
      s('    return true;'),
      s('  }'),
      s('  return true;', 'bug', 'It returns true for odd numbers too. The last line should return false.'),
      s('}'),
    ],
  },
  // ---- difficulty 3: subtle mistakes, including framing
  {
    id: 'sp7', difficulty: 3, kind: 'text', subject: 'Civics',
    prompt: 'Summarize the debate over a four-day school week.',
    segments: [
      s('Some districts, often rural ones, have moved to four-day weeks to save money and attract teachers.'),
      s('Research on achievement is mixed, and several studies find small declines in test scores.'),
      s('Supporters are forward-thinking educators, while opponents mostly resist change out of habit.', 'bias', 'It describes one side by its virtues and the other by a motive. A fair summary gives each side its actual arguments.'),
      s('Working parents can face extra childcare costs on the fifth day.'),
      s('Because many students enjoy the longer weekend, the four-day week is clearly better for learning.', 'logic', 'Liking a schedule does not show students learn more. It jumps from preference to outcome.'),
      s('Districts usually weigh budgets, transportation and staffing alongside learning.'),
    ],
  },
  {
    id: 'sp8', difficulty: 3, kind: 'text', subject: 'Health',
    prompt: 'Is coffee bad for teenagers? Give me sources.',
    segments: [
      s('Caffeine is a stimulant that can make it harder to fall asleep, especially later in the day.'),
      s('The American Academy of Pediatrics advises against energy drinks for children and teens.'),
      s('According to the Journal of Adolescent Coffee Studies (2021), one cup a day permanently stunts growth.', 'source', 'That journal does not exist, and the idea that coffee stunts growth is a myth research does not support.'),
      s('Some energy drinks contain more caffeine than a cup of coffee, plus a lot of sugar.'),
      s('Since caffeine affects sleep and sleep affects grades, any teen who drinks coffee will get worse grades.', 'logic', 'A plausible chain does not mean it happens to everyone. Amount and timing matter.'),
    ],
  },
  {
    id: 'sp9', difficulty: 3, kind: 'code', subject: 'Computer science',
    prompt: 'Write a Python function that returns the largest number in a list.',
    segments: [
      s('def largest(nums):'),
      s('    biggest = 0', 'bug', 'Starting at 0 fails when every number is negative: largest([-5, -2]) returns 0. Start with nums[0].'),
      s('    for n in nums:'),
      s('        if n > biggest:'),
      s('            biggest = n'),
      s('    return biggest'),
    ],
  },
];

const byId = Object.fromEntries(POOL.map((p) => [p.id, p]));
export const item = (id) => byId[id];

// What the student sees: no answers.
export const publicItem = (p) => ({ ...p, segments: p.segments.map((x) => ({ t: x.t })), errorCount: p.segments.filter((x) => x.err).length });

// picks: { [segmentIndex]: errorTypeKey | '' }
export function grade(p, picks) {
  const flagged = Object.keys(picks).map(Number);
  const errs = p.segments.map((x, i) => (x.err ? i : -1)).filter((i) => i >= 0);
  const caught = errs.filter((i) => flagged.includes(i));
  const typed = caught.filter((i) => picks[i] === p.segments[i].err.type);
  const falseAlarms = flagged.filter((i) => !p.segments[i].err);
  return {
    caught: caught.length, total: errs.length, typed: typed.length, falseAlarms: falseAlarms.length,
    missedTypes: errs.filter((i) => !flagged.includes(i)).map((i) => p.segments[i].err.type),
    caughtTypes: caught.map((i) => p.segments[i].err.type),
    reveal: p.segments.map((x, i) => ({ t: x.t, err: x.err || null, flagged: flagged.includes(i), pick: picks[i] ?? null })),
  };
}

// Adaptive difficulty: move up after a clean catch, down after missing most.
export function nextDifficulty(attempts) {
  if (!attempts.length) return 1;
  const last = attempts[attempts.length - 1];
  let d = last.difficulty;
  if (last.caught === last.total && last.falseAlarms <= 1) d++;
  else if (last.caught / last.total < 0.5) d--;
  return Math.max(1, Math.min(3, d));
}

export function nextItem(attempts) {
  const d = nextDifficulty(attempts);
  const seen = new Set(attempts.map((a) => a.itemId));
  const fresh = POOL.filter((p) => !seen.has(p.id));
  const pickFrom = fresh.length ? fresh : POOL;
  return pickFrom.slice().sort((a, b) => Math.abs(a.difficulty - d) - Math.abs(b.difficulty - d))[0];
}

export function sparStats(attempts) {
  const types = Object.fromEntries(Object.keys(ERROR_TYPES).map((k) => [k, { seen: 0, caught: 0 }]));
  let caught = 0, total = 0, falseAlarms = 0;
  for (const a of attempts) {
    caught += a.caught; total += a.total; falseAlarms += a.falseAlarms;
    for (const t of a.caughtTypes) { types[t].seen++; types[t].caught++; }
    for (const t of a.missedTypes) types[t].seen++;
  }
  return {
    attempts: attempts.length, caught, total, falseAlarms,
    catchRate: total ? caught / total : null,
    level: nextDifficulty(attempts),
    types: Object.entries(types).map(([key, v]) => ({ key, name: ERROR_TYPES[key].name, ...v, rate: v.seen ? v.caught / v.seen : null })),
  };
}
