import { useEffect, useRef, useState } from 'react';
import { LEVELS, DIMENSIONS, OUTSIDE_TOOLS, overallFromDims } from '../shared.js';
import { api, LevelBadge, Ring, Loading, ErrorBox, Icon, Coach, pct } from '../ui.jsx';

const wc = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;

// Best guess at the part of an AI answer a student would put in their draft.
function insertable(text) {
  const q = text.match(/["“]([^"”]{40,})["”]/);
  if (q) return q[1].trim();
  return text.replace(/^Draft \(evaluate before using\):\s*/i, '').replace(/\n\nThis is generic[\s\S]*$/, '').trim();
}

const CHOICES = [
  { key: 'accepted', label: 'Use as-is', ph: 'Why is this right for your work, as it is?' },
  { key: 'modified', label: 'Edit, then use', ph: 'What did you change, and why?' },
  { key: 'rejected', label: 'Reject', ph: "What's wrong with it, or why don't you need it?" },
];

function DecisionBox({ ix, onDecide, busy }) {
  const [choice, setChoice] = useState(null);
  const [reason, setReason] = useState('');
  const [edited, setEdited] = useState(insertable(ix.response));
  const [insert, setInsert] = useState(/["“][^"”]{40,}["”]|^Draft/.test(ix.response));
  const [replace, setReplace] = useState(/tight|rephrase|reword|clearer|grammar|fix|polish|edit/i.test(ix.prompt));
  const unchanged = choice === 'modified' && edited.trim() === insertable(ix.response);
  const ok = choice && reason.trim().split(/\s+/).length >= 3 && !unchanged;
  const text = choice === 'modified' ? edited : choice === 'accepted' && insert ? insertable(ix.response) : '';
  const save = () => ok && onDecide({ decision: choice, reason, text, replace: !!text && replace });
  return (
    <div className="decide">
      <div className="decide-q">What will you do with this answer?</div>
      <div className="choices">
        {CHOICES.map((c) => <button key={c.key} className={`choice ${choice === c.key ? 'on' : ''}`} onClick={() => setChoice(c.key)}>{c.label}</button>)}
      </div>
      {choice === 'modified' && (
        <>
          <textarea className="input" rows={4} style={{ marginTop: 8, fontSize: 14 }} value={edited} onChange={(e) => setEdited(e.target.value)} />
          {unchanged && <div className="small" style={{ fontWeight: 700, marginTop: 4 }}>Make your changes in the box above first, or choose "Use as-is".</div>}
        </>
      )}
      {choice === 'accepted' && (
        <label className="row small" style={{ marginTop: 8, gap: 6 }}>
          <input type="checkbox" checked={insert} onChange={(e) => setInsert(e.target.checked)} /> Insert it into my draft
        </label>
      )}
      {text && (
        <div className="row small" style={{ marginTop: 6, gap: 14 }}>
          <label className="row" style={{ gap: 5 }}><input type="radio" checked={!replace} onChange={() => setReplace(false)} /> Add to the end</label>
          <label className="row" style={{ gap: 5 }}><input type="radio" checked={replace} onChange={() => setReplace(true)} /> Replace my last paragraph</label>
        </div>
      )}
      {choice && (
        <div className="row" style={{ marginTop: 8 }}>
          <input className="input" style={{ fontSize: 14 }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={CHOICES.find((c) => c.key === choice).ph}
            onKeyDown={(e) => e.key === 'Enter' && save()} autoFocus />
          <button className="btn sm" disabled={!ok || busy} onClick={save}>Save</button>
        </div>
      )}
      <div className="small muted" style={{ marginTop: 8 }}>Your choice and reason go in your decision log. That's what your teacher grades.</div>
    </div>
  );
}

// For AI used outside the app: the student reports what they asked, what came back and what they did with it.
function OutsideLog({ onLog, busy, level }) {
  const blank = { tool: 'ChatGPT', prompt: '', response: '', decision: null, reason: '' };
  const [f, setF] = useState(blank);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = f.prompt.trim() && f.decision && f.reason.trim().split(/\s+/).length >= 3;
  const save = async () => { if (ok && (await onLog(f))) setF(blank); };
  return (
    <div className="logform">
      <div className="row" style={{ gap: 8 }}>
        <label className="f" htmlFor="tool" style={{ margin: 0 }}>Tool</label>
        <select id="tool" className="input sm" value={f.tool} onChange={set('tool')}>{OUTSIDE_TOOLS.map((t) => <option key={t}>{t}</option>)}</select>
      </div>
      <textarea className="input" rows={2} value={f.prompt} onChange={set('prompt')} placeholder="What did you ask it?" aria-label="What you asked" />
      <textarea className="input" rows={2} value={f.response} onChange={set('response')} placeholder="Paste what it gave you (recommended)" aria-label="What the AI answered" />
      <div className="choices" role="group" aria-label="What you did with it">
        {CHOICES.map((c) => <button type="button" key={c.key} className={`choice ${f.decision === c.key ? 'on' : ''}`} onClick={() => setF({ ...f, decision: c.key })}>{c.label.replace('Use as-is', 'Used as-is').replace('Edit, then use', 'Edited, then used').replace('Reject', 'Rejected')}</button>)}
      </div>
      <input className="input" value={f.reason} onChange={set('reason')} placeholder={f.decision ? CHOICES.find((c) => c.key === f.decision).ph : 'Why? One line.'} aria-label="Your reason"
        onKeyDown={(e) => e.key === 'Enter' && save()} />
      <div className="row between">
        <span className="small muted">{level === 1 ? 'AI is not allowed here. Log any use honestly.' : 'Logging is how your AI use gets credit.'}</span>
        <button className="btn sm" disabled={!ok || busy} onClick={save}>Add to log</button>
      </div>
    </div>
  );
}

function ExplainBack({ sub, onDone, graded }) {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState(sub.explainBack.answers.map((a) => ({ answer: a.answer || '', seconds: 0, pasted: false, spoken: false })));
  const [secs, setSecs] = useState(0);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const rec = useRef(null);
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => { setSecs(0); const t = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(t); }, [i]);
  useEffect(() => () => rec.current?.stop(), []);

  const upd = (patch) => setAnswers((a) => a.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  const toggleMic = () => {
    if (listening) { rec.current?.stop(); return; }
    const r = new SR();
    r.continuous = true; r.interimResults = false; r.lang = 'en-US';
    r.onresult = (e) => {
      const text = Array.from(e.results).slice(e.resultIndex).map((x) => x[0].transcript).join(' ');
      setAnswers((a) => a.map((x, n) => (n === i ? { ...x, answer: (x.answer ? x.answer + ' ' : '') + text.trim(), spoken: true } : x)));
    };
    r.onend = () => setListening(false);
    rec.current = r; r.start(); setListening(true);
  };
  const next = async () => {
    rec.current?.stop();
    const all = answers.map((x, n) => (n === i ? { ...x, seconds: secs } : x));
    setAnswers(all);
    if (i < all.length - 1) { setI(i + 1); return; }
    setBusy(true);
    await onDone(all);
  };
  const q = sub.explainBack.answers[i];
  const a = answers[i];

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', width: '100%' }}>
      <div className="row between">
        <h2>Explain your own work</h2>
        <span className="small muted">Question {i + 1} of {answers.length}</span>
      </div>
      <p className="small muted" style={{ marginTop: 6 }}>Aim for 30–60 seconds each, and say it out loud if you can. {graded ? 'Your answers count toward your Understanding score.' : "This isn't graded. It helps your teacher decide what to talk with you about."}</p>
      <div className="eb-q" style={{ marginTop: 14 }}>
        <div className="q">{q.question}</div>
        <textarea className="input" rows={5} style={{ marginTop: 14, fontSize: 15.5 }} value={a.answer} autoFocus
          onChange={(e) => upd({ answer: e.target.value })} onPaste={() => upd({ pasted: true })} placeholder="Type or press Speak…" />
        <div className="row between" style={{ marginTop: 10 }}>
          <div className="row">
            {SR && <button className={`mic ${listening ? 'on' : ''}`} onClick={toggleMic}><Icon name={listening ? 'stop' : 'mic'} size={15} />{listening ? 'Stop' : 'Speak'}</button>}
            <span className={`timer`} style={{ color: secs > 60 ? 'var(--bad-ink)' : undefined }}>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span>
            {a.pasted && <span className="badge red">Pasted text is noted</span>}
          </div>
          <button className="btn" disabled={!a.answer.trim() || busy} onClick={next}>{i < answers.length - 1 ? <>Next question <Icon name="next" /></> : busy ? 'Submitting…' : 'Submit assignment'}</button>
        </div>
      </div>
    </div>
  );
}

function Done({ sub, assignment, metrics }) {
  const dims = sub.review?.dims;
  return (
    <div style={{ maxWidth: 760, margin: '0 auto', width: '100%' }} className="stack">
      {!sub.review ? (
        <div className="banner teal"><Icon name="check" size={18} /><div><b>Submitted.</b> Your teacher will look at your work and your decision log{sub.explainBack ? ' and explain-back answers' : ''}, then confirm your AI-judgment score.</div></div>
      ) : (
        <div className="card">
          <div className="row between">
            <div><h2>{assignment.title}</h2><div className="small muted">AI-judgment score, confirmed by your teacher</div></div>
            <Ring value={overallFromDims(dims)} size={72} />
          </div>
          {sub.review.comment && <blockquote className="teacher-note">{sub.review.comment}</blockquote>}
          <div style={{ marginTop: 8 }}>
            {DIMENSIONS.map((d) => (
              <div key={d.key} className="rub">
                <div className="row between"><b>{d.name}</b><span className="num">{dims[d.key]?.score ?? '–'}/4</span></div>
                <div className="small muted">{sub.score?.dims[d.key]?.rationale}</div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="card">
        <h3>What your decision log shows</h3>
        <div className="grid g3" style={{ marginTop: 10 }}>
          <div className="fig"><b>{metrics.prompts}</b><span>times you used AI</span></div>
          <div className="fig"><b>{metrics.modified + metrics.rejected}</b><span>answers you changed or rejected</span></div>
          <div className="fig"><b>{pct(1 - metrics.aiShare)}</b><span>of your final text is your own wording</span></div>
        </div>
      </div>
    </div>
  );
}

export default function Workspace({ studentId, assignmentId }) {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  const [content, setContent] = useState('');
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState('saved');
  const [tab, setTab] = useState('ask');
  const chatRef = useRef(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    api('/workspace', { body: { assignmentId, studentId } })
      .then((d) => { setState(d); setContent(d.submission.content); })
      .catch((e) => setError(e.message));
  }, [assignmentId, studentId]);

  useEffect(() => { chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' }); }, [state?.submission.interactions.length, busy]);

  if (error && !state) return <ErrorBox error={error} />;
  if (!state) return <Loading />;
  const { submission: sub, assignment: a, metrics } = state;
  const level = a.aiLevel;
  const phase = sub.status !== 'in_progress' ? 'done' : sub.explainBack ? 'explain' : 'write';
  const pending = sub.interactions.find((i) => !i.blocked && !i.decision);
  const decided = sub.interactions.filter((i) => i.decision);
  const streak = decided.slice(-3).length === 3 && decided.slice(-3).every((i) => i.decision === 'accepted');

  const edit = (v) => {
    setContent(v);
    setSaveState('saving');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const r = await api(`/submissions/${sub.id}`, { method: 'PATCH', body: { content: v } });
      setState((s) => ({ ...s, metrics: r.metrics, submission: { ...s.submission, content: v } }));
      setSaveState('saved');
    }, 700);
  };

  const send = async () => {
    const p = prompt.trim();
    if (!p || busy) return;
    setBusy(true); setError(''); setPrompt('');
    setState((s) => ({ ...s, submission: { ...s.submission, interactions: [...s.submission.interactions, { id: 'tmp', prompt: p, response: '', tmp: true }] } }));
    try {
      const r = await api(`/submissions/${sub.id}/chat`, { body: { prompt: p, content } });
      setState((s) => ({ ...s, metrics: r.metrics, submission: { ...s.submission, interactions: [...s.submission.interactions.filter((i) => !i.tmp), r.interaction] } }));
    } catch (e) {
      setError(e.message); setPrompt(p);
      setState((s) => ({ ...s, submission: { ...s.submission, interactions: s.submission.interactions.filter((i) => !i.tmp) } }));
    }
    setBusy(false);
  };

  const decide = async (ix, { decision, reason, text, replace }) => {
    setBusy(true); setError('');
    let newContent = content;
    if (text) {
      const paras = content.trimEnd().split(/\n\s*\n/);
      if (replace && content.trim()) newContent = [...paras.slice(0, -1), text].join('\n\n');
      else newContent = content.trim() ? `${content.trimEnd()}\n\n${text}` : text;
    }
    try {
      const r = await api(`/submissions/${sub.id}/decide`, { body: { interactionId: ix.id, decision, reason, insertedText: text, content: newContent } });
      setContent(newContent);
      setState((s) => ({ ...s, metrics: r.metrics, submission: { ...s.submission, content: newContent, interactions: s.submission.interactions.map((i) => (i.id === ix.id ? r.interaction : i)) } }));
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const logOutside = async (f) => {
    setBusy(true); setError('');
    try {
      const r = await api(`/submissions/${sub.id}/log`, { body: { ...f, content } });
      setState((s) => ({ ...s, metrics: r.metrics, submission: { ...s.submission, content, interactions: [...s.submission.interactions, r.interaction] } }));
      setBusy(false);
      return true;
    } catch (e) { setError(e.message); setBusy(false); return false; }
  };

  const finish = async () => {
    setBusy(true); setError('');
    try {
      if (a.explainBack) {
        const r = await api(`/submissions/${sub.id}/explain-back`, { body: { content } });
        setState((s) => ({ ...s, submission: { ...s.submission, content, explainBack: r.explainBack } }));
      } else {
        const r = await api(`/submissions/${sub.id}/submit`, { body: { answers: [] } });
        setState((s) => ({ ...s, submission: r.submission }));
      }
    } catch (e) { setError(e.message); }
    setBusy(false);
  };

  const submitAnswers = async (answers) => {
    try {
      const r = await api(`/submissions/${sub.id}/submit`, { body: { answers } });
      const ws = await api('/workspace', { body: { assignmentId, studentId } });
      setState({ ...ws, submission: r.submission });
    } catch (e) { setError(e.message); }
  };

  const outsideOnly = a.assistant === 'outside';
  const panel = outsideOnly || level === 1 ? 'log' : tab;
  const tabs = !outsideOnly && phase === 'write' && level > 1;

  return (
    <div className="ws">
      <div className="ws-main">
        <div className="row between wrap" style={{ marginBottom: 14, gap: 12 }}>
          <a href={`#/student/${studentId}`} className="back"><Icon name="back" /> Assignments</a>
          <ol className="steps" aria-label="Progress">
            <li className={phase === 'write' ? 'on' : 'done'}>Work</li>
            {a.explainBack && <li className={phase === 'explain' ? 'on' : phase === 'done' ? 'done' : ''}>Explain-back</li>}
            <li className={phase === 'done' ? 'on' : ''}>Submitted</li>
          </ol>
        </div>
        <div className="row wrap" style={{ marginBottom: 8 }}><LevelBadge level={level} /><span className="small muted">{LEVELS[level].student}</span></div>
        <h1 className="ws-title">{a.title}</h1>
        <p className="sub small" style={{ marginBottom: 16 }}>{a.instructions}</p>
        {error && <div className="banner red" style={{ marginBottom: 12 }} role="alert">{error}</div>}

        {phase === 'write' && (
          <>
            <textarea className="editor" value={content} onChange={(e) => edit(e.target.value)} placeholder="Start writing here. Your own words first." aria-label="Your work" />
            <div className="row between" style={{ marginTop: 10 }}>
              <span className="small muted">{wc(content)} words, {saveState === 'saved' ? 'saved' : 'saving…'}</span>
              <button className="btn" onClick={finish} disabled={busy || wc(content) < 20 || !!pending} title={pending ? 'Decide what to do with the last AI answer first' : wc(content) < 20 ? 'Write at least 20 words first' : ''}>
                {a.explainBack ? <>Finish <Icon name="next" /></> : 'Submit'}
              </button>
            </div>
          </>
        )}
        {phase === 'explain' && <ExplainBack sub={sub} onDone={submitAnswers} graded={a.explainMode === 'graded'} />}
        {phase === 'done' && <Done sub={sub} assignment={a} metrics={metrics} />}
      </div>

      <aside className="ws-side" aria-label="AI use">
        <div className="chat-head">
          <div className="row between">
            <h3>{outsideOnly ? 'AI use log' : 'AI assistant'}</h3>
            <span className="small muted">{metrics.prompts} uses, {metrics.decided} decisions</span>
          </div>
          <div className="small muted" style={{ marginTop: 3 }}>
            {outsideOnly ? 'Use any AI tool you like, then log each use here: what you asked and what you did with it.' : `Level ${level}: ${LEVELS[level].name}. Every answer is logged with your decision.`}
          </div>
          {tabs && (
            <div className="seg-tabs" role="tablist">
              <button role="tab" aria-selected={panel === 'ask'} className={panel === 'ask' ? 'on' : ''} onClick={() => setTab('ask')}>Ask here</button>
              <button role="tab" aria-selected={panel === 'log'} className={panel === 'log' ? 'on' : ''} onClick={() => setTab('log')}>Used another AI?</button>
            </div>
          )}
        </div>
        <div className="chat" ref={chatRef}>
          {sub.interactions.length === 0 && (
            <div className="empty small" style={{ padding: '28px 8px' }}>
              {outsideOnly ? (
                <>Nothing logged yet. If you don't use AI on this one, that's fine too.</>
              ) : level === 1 ? 'AI is off for this assignment.' : (
                <>Ask something specific about <i>your</i> work:
                  <ul className="examples">
                    <li>What's the strongest objection to my thesis?</li>
                    <li>Which of my paragraphs has the weakest evidence?</li>
                    <li>Is it true that…? How could I check?</li>
                  </ul>
                </>
              )}
            </div>
          )}
          {sub.interactions.map((ix) => (
            <div key={ix.id} className="turn">
              <div className="msg me">
                {ix.source === 'outside' && <div className="via">Logged from {ix.tool}</div>}
                <div>{ix.prompt}</div>
              </div>
              {ix.tmp ? (
                <div className="msg"><div className="ai typing" aria-label="Thinking"><i /><i /><i /></div></div>
              ) : (
                <div className="msg">
                  {(ix.source !== 'outside' || ix.response) && <div className={`ai ${ix.blocked ? 'blocked' : ''} ${ix.source === 'outside' ? 'pasted' : ''}`}>{ix.response}</div>}
                  <div className="ai-meta">
                    <span className="badge">{ix.category}</span>
                    {ix.blocked && <span className="badge red">Blocked: Level {level}</span>}
                    {ix.outOfLevel && <span className="badge red">Beyond Level {level}</span>}
                  </div>
                  {ix.coaching && <Coach>{ix.coaching}</Coach>}
                  {!ix.blocked && !ix.decision && phase === 'write' && <DecisionBox ix={ix} busy={busy} onDecide={(d) => decide(ix, d)} />}
                  {ix.decision && (
                    <div className={`decided ${ix.decision}`}>
                      <Icon name={ix.decision === 'accepted' ? 'check' : ix.decision === 'modified' ? 'edit' : 'x'} size={14} />
                      <div><b>{ix.decision === 'accepted' ? 'Used as-is' : ix.decision === 'modified' ? 'Edited, then used' : 'Rejected'}.</b> {ix.reason}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          {streak && phase === 'write' && (
            <Coach>You've used the last three AI answers without changing anything. Before the next one, ask yourself: is this true? Does it sound like me? What would I cut?</Coach>
          )}
          {metrics.aiShare > 0.4 && phase === 'write' && (
            <Coach>About {pct(metrics.aiShare)} of your draft is AI wording you haven't changed. Your teacher grades how you shape AI help, so rewrite parts in your own words.</Coach>
          )}
        </div>
        {phase === 'write' && panel === 'log' && <OutsideLog onLog={logOutside} busy={busy} level={level} />}
        {phase === 'write' && panel === 'ask' && (
          <div className="composer">
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} disabled={level === 1 || !!pending || busy} aria-label="Ask the AI"
              placeholder={level === 1 ? 'AI is turned off for this assignment' : pending ? 'Decide what to do with the answer above first' : 'Ask the AI about your work…'}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
            <div className="row between" style={{ marginTop: 6 }}>
              <span className="small muted">Enter sends. Shift+Enter adds a line.</span>
              <button className="btn sm" onClick={send} disabled={level === 1 || !!pending || busy || !prompt.trim()}>Ask</button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
