// All API routes, shared by the Node server and the browser-only build (GitHub Pages).
// `store` supplies load() and save(db); nothing here touches Node or the DOM.
import { buildSeed } from './seed.js';
import { computeMetrics } from './metrics.js';
import { aiMode, assistantReply, explainBackQuestions, scoreSubmission, categorize } from './ai.js';
import { item as sparItem, publicItem, grade, nextItem, sparStats } from './sparring.js';
import { DIMENSIONS, CATEGORIES, LEVELS, ERROR_TYPES, OUTSIDE_TOOLS, BRAND, overallFromDims, outsideLevel } from '../src/shared.js';

export function createApi(store) {
  const routes = [];
  const add = (method) => (pattern, fn) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
    routes.push({ method, re, keys, fn });
  };
  const api = { get: add('GET'), post: add('POST'), patch: add('PATCH') };

  // ------------------------------------------------------------------ storage
  let db;
  function load() {
    db = store.load();
    if (!db || db.version !== 2) reset();
  }
  function save() { store.save(db); }
  function reset() {
    db = buildSeed();
    save();
  }
  const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const now = () => new Date().toISOString();
  load();

  // ------------------------------------------------------------------ view helpers
  const user = (id) => db.users.find((u) => u.id === id);
  const assignment = (id) => db.assignments.find((a) => a.id === id);
  const finalDims = (s) => s.review?.dims || s.score?.dims || null;

  function subSummary(s) {
    const m = computeMetrics(s);
    const dims = finalDims(s);
    return {
      id: s.id, assignmentId: s.assignmentId, studentId: s.studentId, studentName: user(s.studentId)?.name,
      status: s.status, updatedAt: s.updatedAt, submittedAt: s.submittedAt,
      overall: dims ? overallFromDims(dims) : null, confirmed: !!s.review, flag: !!s.score?.flag && !s.review, flagReason: s.score?.flagReason || '',
      metrics: { prompts: m.prompts, decided: m.decided, asIsRate: m.asIsRate, aiShare: m.aiShare, blocked: m.blocked, words: m.words },
    };
  }

  function insights(subs) {
    const cats = Object.fromEntries(CATEGORIES.map((c) => [c, { asked: 0, accepted: 0, blocked: 0 }]));
    for (const s of subs)
      for (const i of s.interactions) {
        const c = cats[i.category] || (cats[i.category] = { asked: 0, accepted: 0, blocked: 0 });
        c.asked++;
        if (i.decision === 'accepted') c.accepted++;
        if (i.blocked) c.blocked++;
      }
    const scored = subs.filter((s) => finalDims(s));
    const dimAvg = Object.fromEntries(
      DIMENSIONS.map((d) => {
        const vals = scored.map((s) => finalDims(s)[d.key]?.score).filter((v) => typeof v === 'number');
        return [d.key, vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null];
      }),
    );
    const overall = scored.length ? Math.round(scored.reduce((a, s) => a + overallFromDims(finalDims(s)), 0) / scored.length) : null;
    return {
      categories: Object.entries(cats).map(([name, v]) => ({ name, ...v })).filter((c) => c.asked).sort((a, b) => b.asked - a.asked),
      dimAvg, overall, scoredCount: scored.length,
    };
  }

  function assignmentSummary(a) {
    const subs = db.submissions.filter((s) => s.assignmentId === a.id);
    const klass = db.classes.find((c) => c.id === a.classId);
    const ins = insights(subs);
    return {
      ...a,
      className: klass?.name,
      counts: {
        students: klass?.studentIds.length || 0,
        started: subs.length,
        submitted: subs.filter((s) => s.status !== 'in_progress').length,
        toReview: subs.filter((s) => s.status === 'submitted').length,
        flagged: subs.filter((s) => s.score?.flag && !s.review).length,
      },
      overall: ins.overall,
    };
  }

  const pctTxt = (x) => `${Math.round(x * 100)}%`;
  const studentAttempts = (sid) => db.sparring.filter((a) => a.studentId === sid);
  const words = (t) => (t || '').trim().split(/\s+/).filter(Boolean).length;

  const LESSONS = {
    prompting: 'Practice turning "make it better" into a specific question about one paragraph.',
    evaluation: 'Have students write one-line reasons for keeping or rejecting a sample AI answer, then compare.',
    ownership: 'Have students rewrite one AI sentence in their own voice and explain what changed.',
    understanding: 'Pair students to explain one choice in their work to each other in 60 seconds.',
  };

  // "What to revisit with the class": findings a teacher can turn into a 10-minute mini-lesson.
  function concepts(subs, attempts) {
    const out = [];
    const ins = insights(subs);
    for (const c of ins.categories) {
      const answered = c.asked - c.blocked;
      if (answered >= 3 && c.accepted / answered >= 0.5)
        out.push({
          weight: c.accepted / answered,
          title: `Students keep AI answers about ${c.name.toLowerCase()} unchanged`,
          detail: `${c.accepted} of ${answered} answers were used as-is.`,
          lesson: ['Evidence & research', 'Fact-checking'].includes(c.name)
            ? 'Model checking one AI-supplied fact live: find the original source, check the date, decide.'
            : 'Show one kept-as-is answer anonymously and ask the class what they would change.',
        });
    }
    const pushers = subs.filter((s) => s.interactions.some((i) => i.blocked || i.outOfLevel));
    const pushed = pushers.reduce((n, s) => n + s.interactions.filter((i) => i.blocked || i.outOfLevel).length, 0);
    if (pushed >= 2)
      out.push({
        weight: 0.6 + pushed / 20,
        title: 'Some students are pushing past the AI level',
        detail: `${pushed} requests from ${pushers.length} student${pushers.length === 1 ? '' : 's'} asked for more than the level allows.`,
        lesson: 'Revisit what each level allows, and why: the planning or editing is the part being graded.',
      });
    const weakest = DIMENSIONS.filter((d) => ins.dimAvg[d.key] != null).sort((a, b) => ins.dimAvg[a.key] - ins.dimAvg[b.key])[0];
    if (weakest && ins.dimAvg[weakest.key] < 2.6)
      out.push({
        weight: (3 - ins.dimAvg[weakest.key]) / 2,
        title: `${weakest.name} is the weakest skill`,
        detail: `Average ${ins.dimAvg[weakest.key].toFixed(1)} out of 4 across ${ins.scoredCount} scored submissions.`,
        lesson: LESSONS[weakest.key],
      });
    const ebs = subs.flatMap((s) => (s.explainBack?.answers || []).filter((a) => a.answer));
    const thin = ebs.filter((a) => words(a.answer) < 12 || a.pasted);
    if (ebs.length >= 3 && thin.length / ebs.length >= 0.3)
      out.push({
        weight: thin.length / ebs.length,
        title: 'Explain-back answers are thin',
        detail: `${thin.length} of ${ebs.length} answers were under 12 words or pasted.`,
        lesson: 'Model a strong 30-second explanation of a decision, then have students redo one answer out loud.',
      });
    for (const t of sparStats(attempts).types)
      if (t.seen >= 3 && t.rate < 0.6)
        out.push({
          weight: 1 - t.rate,
          title: `Students miss ${t.name.toLowerCase()}s in practice`,
          detail: `Caught ${t.caught} of ${t.seen} in sparring practice (${pctTxt(t.rate)}).`,
          lesson: `Walk through one planted ${t.name.toLowerCase()} together. ${ERROR_TYPES[t.key].hint}.`,
        });
    return out.sort((a, b) => b.weight - a.weight).slice(0, 4).map(({ weight, ...r }) => r);
  }

  // ------------------------------------------------------------------ app
  const wrap = (fn) => fn;

  api.get('/meta', (req, res) => res.json({ aiMode: aiMode(), brand: BRAND, users: db.users, classes: db.classes }));
  api.post('/reset', (req, res) => { reset(); res.json({ ok: true }); });

  // ---- teacher
  api.get('/teacher/overview', (req, res) => {
    const subs = db.submissions;
    res.json({
      assignments: db.assignments.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(assignmentSummary),
      insights: insights(subs),
      queue: subs
        .filter((s) => s.status === 'submitted')
        .map((s) => ({ ...subSummary(s), assignmentTitle: assignment(s.assignmentId).title }))
        .sort((x, y) => Number(y.flag) - Number(x.flag) || (x.submittedAt || '').localeCompare(y.submittedAt || '')),
      students: db.users.filter((u) => u.role === 'student').map((u) => {
        const graded = subs.filter((s) => s.studentId === u.id && finalDims(s));
        const sp = sparStats(studentAttempts(u.id));
        return { ...u, overall: graded.length ? Math.round(graded.reduce((a, s) => a + overallFromDims(finalDims(s)), 0) / graded.length) : null, count: graded.length, catchRate: sp.catchRate, practiced: sp.attempts };
      }),
      sparring: sparStats(db.sparring),
      concepts: concepts(subs, db.sparring),
    });
  });

  api.post('/assignments', (req, res) => {
    const { title, subject, instructions, aiLevel, explainMode, assistant, due, topic } = req.body;
    if (!title || !instructions) return res.status(400).json({ error: 'Title and instructions are required' });
    const mode = ['off', 'flag', 'graded'].includes(explainMode) ? explainMode : 'flag';
    const a = {
      id: uid('a'), classId: 'c1', title, topic: topic || '', subject: subject || 'English 11', instructions, aiLevel: Number(aiLevel) || 3,
      assistant: assistant === 'outside' ? 'outside' : 'builtin', explainMode: mode, explainBack: mode !== 'off', due: due || '', createdAt: now(),
    };
    db.assignments.push(a);
    save();
    res.json(a);
  });

  api.get('/assignments/:id', (req, res) => {
    const a = assignment(req.params.id);
    if (!a) return res.status(404).json({ error: 'Not found' });
    const subs = db.submissions.filter((s) => s.assignmentId === a.id);
    const klass = db.classes.find((c) => c.id === a.classId);
    const roster = klass.studentIds.map((sid) => {
      const s = subs.find((x) => x.studentId === sid);
      return s ? subSummary(s) : { studentId: sid, studentName: user(sid).name, status: 'not_started' };
    });
    res.json({ assignment: assignmentSummary(a), roster, insights: insights(subs), concepts: concepts(subs, []) });
  });

  api.get('/submissions/:id', (req, res) => {
    const s = db.submissions.find((x) => x.id === req.params.id);
    if (!s) return res.status(404).json({ error: 'Not found' });
    res.json({ submission: s, summary: subSummary(s), metrics: computeMetrics(s), assignment: assignment(s.assignmentId), student: user(s.studentId) });
  });

  api.post('/submissions/:id/review', (req, res) => {
    const s = db.submissions.find((x) => x.id === req.params.id);
    const { dims, comment, checkIn } = req.body;
    s.review = { dims, comment: comment || '', checkIn: checkIn || '', confirmedAt: now() };
    s.status = 'graded';
    save();
    res.json({ submission: s, summary: subSummary(s) });
  });

  // ---- student
  api.get('/students/:sid/home', (req, res) => {
    const u = user(req.params.sid);
    const klass = db.classes.find((c) => c.studentIds.includes(u.id));
    const items = db.assignments
      .filter((a) => a.classId === klass.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((a) => {
        const s = db.submissions.find((x) => x.assignmentId === a.id && x.studentId === u.id);
        return { assignment: a, submission: s ? subSummary(s) : null };
      });
    res.json({ student: u, className: klass.name, items });
  });

  api.get('/students/:sid/record', (req, res) => {
    const u = user(req.params.sid);
    const subs = db.submissions.filter((s) => s.studentId === u.id && finalDims(s)).sort((a, b) => (a.submittedAt || '').localeCompare(b.submittedAt || ''));
    res.json({
      student: u,
      entries: subs.map((s) => ({
        ...subSummary(s), assignment: assignment(s.assignmentId), dims: finalDims(s), comment: s.review?.comment || '', confirmed: !!s.review,
      })),
      insights: insights(subs),
      sparring: sparStats(studentAttempts(u.id)),
    });
  });

  // Plain-language summary for families. Built from teacher-confirmed data only; no AI call.
  const PLAIN = {
    prompting: 'asking AI clear, specific questions',
    evaluation: 'checking whether AI answers are right before using them',
    ownership: 'keeping the work in their own words',
    understanding: 'explaining the choices in their own work',
  };
  api.get('/students/:sid/digest', (req, res) => {
    const u = user(req.params.sid);
    if (!u) return res.status(404).json({ error: 'Not found' });
    const mine = db.submissions.filter((s) => s.studentId === u.id);
    const graded = mine.filter((s) => s.review).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const ins = insights(graded);
    const sp = sparStats(studentAttempts(u.id));
    const ranked = DIMENSIONS.filter((d) => ins.dimAvg[d.key] != null).sort((a, b) => ins.dimAvg[b.key] - ins.dimAvg[a.key]);
    const latest = graded[graded.length - 1];
    const ask = [];
    if (graded.some((s) => s.interactions.some((i) => i.decision === 'rejected')))
      ask.push("Tell me about a time the AI gave you an answer you didn't use. What was wrong with it?");
    if (sp.attempts) ask.push('In practice you hunt for mistakes in AI answers. Which kind is hardest to spot?');
    ask.push('What is one thing you will not let AI do for you, and why?');
    res.json({
      student: u,
      className: db.classes.find((c) => c.studentIds.includes(u.id))?.name,
      teacher: user('t1').name,
      counts: { finished: mine.filter((s) => s.status !== 'in_progress').length, inProgress: mine.filter((s) => s.status === 'in_progress').length, aiUses: mine.reduce((a, s) => a + s.interactions.length, 0) },
      overall: ins.overall,
      strength: ranked[0] ? PLAIN[ranked[0].key] : null,
      growth: ranked.length > 1 && ins.dimAvg[ranked[ranked.length - 1].key] < ins.dimAvg[ranked[0].key] ? PLAIN[ranked[ranked.length - 1].key] : null,
      latest: latest ? { title: assignment(latest.assignmentId).title, overall: overallFromDims(latest.review.dims), comment: latest.review.comment } : null,
      sparring: sp.attempts ? { attempts: sp.attempts, caught: sp.caught, total: sp.total } : null,
      ask,
    });
  });

  // ---- sparring practice
  api.get('/students/:sid/practice', (req, res) => {
    const attempts = studentAttempts(req.params.sid);
    res.json({
      item: publicItem(nextItem(attempts)),
      stats: sparStats(attempts),
      history: attempts.slice(-6).reverse().map((a) => ({ ...a, prompt: sparItem(a.itemId).prompt })),
    });
  });

  api.post('/students/:sid/practice', (req, res) => {
    const p = sparItem(req.body.itemId);
    if (!p) return res.status(400).json({ error: 'Unknown practice item' });
    const result = grade(p, req.body.picks || {});
    const { reveal, ...rest } = result;
    db.sparring.push({ id: uid('sp'), studentId: req.params.sid, itemId: p.id, difficulty: p.difficulty, at: now(), ...rest });
    save();
    const attempts = studentAttempts(req.params.sid);
    res.json({ result, stats: sparStats(attempts), next: publicItem(nextItem(attempts)) });
  });

  // Open (or create) the student's workspace for an assignment.
  api.post('/workspace', (req, res) => {
    const { assignmentId, studentId } = req.body;
    let s = db.submissions.find((x) => x.assignmentId === assignmentId && x.studentId === studentId);
    if (!s) {
      s = { id: uid('sub'), assignmentId, studentId, status: 'in_progress', content: '', startedAt: now(), updatedAt: now(), submittedAt: null, interactions: [], explainBack: null, score: null, review: null };
      db.submissions.push(s);
      save();
    }
    res.json({ submission: s, assignment: assignment(assignmentId), metrics: computeMetrics(s) });
  });

  const editable = (s, res) => {
    if (!s) return res.status(404).json({ error: 'Not found' }), false;
    if (s.status !== 'in_progress') return res.status(409).json({ error: 'Already submitted' }), false;
    return true;
  };

  api.patch('/submissions/:id', (req, res) => {
    const s = db.submissions.find((x) => x.id === req.params.id);
    if (!editable(s, res)) return;
    s.content = String(req.body.content ?? s.content);
    s.updatedAt = now();
    save();
    res.json({ ok: true, metrics: computeMetrics(s) });
  });

  api.post('/submissions/:id/chat', wrap(async (req, res) => {
    const s = db.submissions.find((x) => x.id === req.params.id);
    if (!editable(s, res)) return;
    const prompt = String(req.body.prompt || '').trim();
    if (!prompt) return res.status(400).json({ error: 'Empty prompt' });
    if (typeof req.body.content === 'string') s.content = req.body.content;
    const pending = s.interactions.find((i) => !i.blocked && !i.decision);
    if (pending) return res.status(409).json({ error: 'Decide what to do with the last AI answer first.' });
    const a = assignment(s.assignmentId);
    const r = await assistantReply({ assignment: a, submission: s, prompt });
    const ix = { id: uid('ix'), at: now(), prompt, response: r.reply, category: CATEGORIES.includes(r.category) ? r.category : 'Thesis & argument', blocked: !!r.blocked, coaching: r.coaching || '', decision: null, reason: '', insertedText: '', source: r.source };
    s.interactions.push(ix);
    s.updatedAt = now();
    save();
    res.json({ interaction: ix, metrics: computeMetrics(s) });
  }));

  // Log AI use that happened outside the app (ChatGPT, Gemini, ...).
  api.post('/submissions/:id/log', (req, res) => {
    const s = db.submissions.find((x) => x.id === req.params.id);
    if (!editable(s, res)) return;
    const { tool, prompt, response, decision, reason, content } = req.body;
    if (!String(prompt || '').trim()) return res.status(400).json({ error: 'Say what you asked the AI.' });
    if (!['accepted', 'modified', 'rejected'].includes(decision)) return res.status(400).json({ error: 'Choose what you did with the answer.' });
    if (!reason || words(reason) < 3) return res.status(400).json({ error: 'Give a one-line reason (at least a few words).' });
    const a = assignment(s.assignmentId);
    const category = categorize(prompt);
    const answer = String(response || '').trim();
    const ix = {
      id: uid('ix'), at: now(), source: 'outside', tool: OUTSIDE_TOOLS.includes(tool) ? tool : 'Other',
      prompt: prompt.trim(), response: answer, category, blocked: false, outOfLevel: outsideLevel(a.aiLevel, category),
      coaching: '', decision, reason: reason.trim(), insertedText: decision === 'accepted' ? answer : '', decidedAt: now(),
    };
    if (ix.outOfLevel) ix.coaching = `This assignment is Level ${a.aiLevel} (${LEVELS[a.aiLevel].name}), so this use goes past it and your teacher will see it flagged. Logging it honestly was the right call.`;
    s.interactions.push(ix);
    if (typeof content === 'string') s.content = content;
    s.updatedAt = now();
    save();
    res.json({ interaction: ix, metrics: computeMetrics(s) });
  });

  api.post('/submissions/:id/decide', (req, res) => {
    const s = db.submissions.find((x) => x.id === req.params.id);
    if (!editable(s, res)) return;
    const { interactionId, decision, reason, insertedText, content } = req.body;
    const ix = s.interactions.find((i) => i.id === interactionId);
    if (!ix || ix.blocked) return res.status(400).json({ error: 'Nothing to decide' });
    if (!['accepted', 'modified', 'rejected'].includes(decision)) return res.status(400).json({ error: 'Bad decision' });
    if (!reason || reason.trim().split(/\s+/).length < 3) return res.status(400).json({ error: 'Give a one-line reason (at least a few words).' });
    Object.assign(ix, { decision, reason: reason.trim(), insertedText: insertedText || '', decidedAt: now() });
    if (typeof content === 'string') s.content = content;
    s.updatedAt = now();
    save();
    res.json({ interaction: ix, metrics: computeMetrics(s) });
  });

  api.post('/submissions/:id/explain-back', wrap(async (req, res) => {
    const s = db.submissions.find((x) => x.id === req.params.id);
    if (!editable(s, res)) return;
    if (typeof req.body.content === 'string') s.content = req.body.content;
    if (s.interactions.some((i) => !i.blocked && !i.decision)) return res.status(409).json({ error: 'Decide what to do with the last AI answer first.' });
    const a = assignment(s.assignmentId);
    const { questions, source } = await explainBackQuestions({ assignment: a, submission: s });
    s.explainBack = { startedAt: now(), source, answers: questions.slice(0, 3).map((q) => ({ question: q.question, refInteractionId: q.refInteractionId || '', answer: '', seconds: 0, pasted: false, spoken: false })) };
    save();
    res.json({ explainBack: s.explainBack });
  }));

  api.post('/submissions/:id/submit', wrap(async (req, res) => {
    const s = db.submissions.find((x) => x.id === req.params.id);
    if (!editable(s, res)) return;
    const answers = req.body.answers || [];
    if (s.explainBack) s.explainBack.answers = s.explainBack.answers.map((a, i) => ({ ...a, ...(answers[i] || {}) }));
    s.status = 'submitted';
    s.submittedAt = now();
    const a = assignment(s.assignmentId);
    s.score = { ...(await scoreSubmission({ assignment: a, submission: s })), createdAt: now() };
    save();
    res.json({ submission: s, summary: subSummary(s) });
  }));


  // Run one request: returns { status, body }.
  return async function handle(method, url, body = {}) {
    const path = url.split('?')[0];
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = path.match(r.re);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const out = { status: 200, body: undefined };
      const res = { status(c) { out.status = c; return res; }, json(b) { out.body = b; return res; } };
      try {
        await r.fn({ params, body: body || {} }, res);
      } catch (e) {
        console.error(e);
        return { status: 500, body: { error: e.message } };
      }
      return out;
    }
    return { status: 404, body: { error: 'Not found' } };
  };
}
