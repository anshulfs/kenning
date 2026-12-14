import { useEffect, useState } from 'react';
import { DIMENSIONS, overallFromDims } from '../shared.js';
import { api, useApi, LevelBadge, Ring, StatusBadge, Loading, ErrorBox, Icon, pct, fmtDate } from '../ui.jsx';

const DECISION = {
  accepted: { label: 'Kept as-is', cls: 'blue' },
  modified: { label: 'Changed it', cls: 'teal' },
  rejected: { label: 'Rejected', cls: 'amber' },
};

export function DecisionLog({ interactions }) {
  if (!interactions.length) return <div className="small muted">No AI use on this assignment.</div>;
  return (
    <div className="log">
      {interactions.map((i, n) => {
        const kind = i.blocked ? 'blocked' : i.decision || 'pending';
        return (
          <div key={i.id} className={`log-item ${kind}`}>
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="small muted num">#{n + 1}</span>
              <span className="badge">{i.category}</span>
              {i.source === 'outside' && <span className="badge">Logged from {i.tool}</span>}
              {i.outOfLevel && <span className="badge red">Beyond the AI level</span>}
              {i.blocked ? <span className="badge red">Blocked by AI level</span> : i.decision ? <span className={`badge ${DECISION[i.decision].cls}`}>{DECISION[i.decision].label}</span> : <span className="badge">No decision</span>}
              <span className="small muted">{fmtDate(i.at)}</span>
            </div>
            <div style={{ margin: '6px 0 5px', fontWeight: 600 }}>“{i.prompt}”</div>
            {i.response ? (
              <details>
                <summary className="small muted">{i.source === 'outside' ? 'What the student pasted from ' + i.tool : 'AI answer'}</summary>
                <div className="quote" style={{ marginTop: 6 }}>{i.response}</div>
              </details>
            ) : <div className="small muted">AI answer not pasted.</div>}
            {i.decision === 'modified' && i.insertedText && <div className="small" style={{ marginTop: 5 }}><span className="muted">Student's version:</span> “{i.insertedText}”</div>}
            {i.reason && <div className="small" style={{ marginTop: 5 }}><span className="muted">Their reason:</span> {i.reason}</div>}
          </div>
        );
      })}
    </div>
  );
}

export default function SubmissionReport({ id }) {
  const { data, error, setData } = useApi(`/submissions/${id}`);
  const [dims, setDims] = useState(null);
  const [comment, setComment] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!data) return;
    const s = data.submission;
    setDims(JSON.parse(JSON.stringify(s.review?.dims || s.score?.dims || null)));
    setComment(s.review?.comment || '');
    setCheckIn(s.review?.checkIn || '');
  }, [data?.submission.id]); // eslint-disable-line

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const { submission: s, assignment: a, student, metrics: m } = data;
  const score = s.score;
  const live = dims ? overallFromDims(dims) : null;

  const confirm = async () => {
    setSaving(true);
    const r = await api(`/submissions/${s.id}/review`, { body: { dims, comment, checkIn } });
    setData({ ...data, submission: r.submission, summary: r.summary });
    setSaving(false);
    setSaved(true);
  };

  return (
    <div className="page wide">
      <a href={`#/teacher/assignment/${a.id}`} className="back"><Icon name="back" /> {a.title}</a>
      <div className="head" style={{ marginTop: 8 }}>
        <div>
          <h1>{student.name}</h1>
          <div className="row wrap" style={{ marginTop: 10 }}>
            <LevelBadge level={a.aiLevel} /><StatusBadge status={s.status} />
            <span className="small muted">Submitted {fmtDate(s.submittedAt)}</span>
          </div>
        </div>
      </div>

      {score?.flag && !s.review && (
        <div className="banner red" style={{ marginBottom: 18 }}>
          <Icon name="flag" size={18} /><div><b>Talk with {student.name.split(' ')[0]} before grading.</b> A 3-minute check-in. Signals: {score.flagReason.replace('Check in live: ', '')}</div>
        </div>
      )}

      <div className="card figs" style={{ marginBottom: 20 }}>
        <div className="fig"><b>{m.prompts}</b><span>AI uses{m.outside ? `, ${m.outside} logged from outside` : ''}{m.blocked ? `, ${m.blocked} blocked` : ''}</span></div>
        <div className="fig"><b>{m.accepted} / {m.modified} / {m.rejected}</b><span>kept as-is, changed, rejected</span></div>
        <div className="fig"><b style={{ color: m.aiShare > 0.3 ? 'var(--bad-ink)' : undefined }}>{pct(m.aiShare)}</b><span>of the final text is unchanged AI wording</span></div>
        <div className="fig"><b>{m.words}</b><span>words in the final work</span></div>
      </div>

      <div className="split" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr)' }}>
        <div className="stack">
          <div className="card">
            <h2>Decision log</h2>
            <p className="small muted" style={{ marginTop: 4 }}>Every AI answer, and what the student did with it.</p>
            <div style={{ marginTop: 14 }}><DecisionLog interactions={s.interactions} /></div>
          </div>

          {s.explainBack && (
            <div className="card">
              <h2>Explain-back</h2>
              <p className="small muted" style={{ marginTop: 4 }}>Questions generated from this student's own work and decisions.{a.explainMode === 'flag' ? ' These decide whether to talk with them; they are not scored.' : ''}</p>
              {s.explainBack.answers.map((x, n) => (
                <div key={n} style={{ marginTop: 14 }}>
                  <div style={{ fontWeight: 600 }}>{n + 1}. {x.question}</div>
                  <div className="quote" style={{ marginTop: 5 }}>{x.answer || <i className="muted">No answer</i>}</div>
                  <div className="row" style={{ marginTop: 5, gap: 6 }}>
                    <span className="small muted">{x.seconds}s</span>
                    {x.spoken && <span className="badge blue">Spoken</span>}
                    {x.pasted && <span className="badge red">Pasted</span>}
                    {x.answer && x.answer.trim().split(/\s+/).length < 12 && <span className="badge amber">Short</span>}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="card">
            <h2>Final work</h2>
            <div className="final-text">{s.content || <i className="muted">Empty</i>}</div>
          </div>
        </div>

        <div className="stack sticky">
          <div className="lobe lilac">
            <div className="row between">
              <div>
                <h2>Judgment score</h2>
                <div className="small muted">{s.review ? `Confirmed ${fmtDate(s.review.confirmedAt)}` : `Drafted by ${score?.source === 'claude' ? 'Claude' : 'the scoring rules'}. You decide.`}</div>
              </div>
              <Ring value={live} size={70} />
            </div>
            {score?.summary && <p className="small" style={{ marginTop: 10 }}>{score.summary}</p>}
            {dims && DIMENSIONS.map((d) => (
              <div key={d.key} className="rub">
                <div className="row between">
                  <div><b>{d.name}</b><div className="small muted">{d.desc}</div></div>
                  <div className="dots">
                    {[1, 2, 3, 4].map((v) => (
                      <button key={v} className={`${dims[d.key].score === v ? 'on' : ''} ${score?.dims[d.key].score === v && dims[d.key].score !== v ? 'drafted' : ''}`}
                        aria-pressed={dims[d.key].score === v} aria-label={`${d.name} ${v} of 4`}
                        title={score?.dims[d.key].score === v ? 'Drafted score' : ''} onClick={() => { setSaved(false); setDims({ ...dims, [d.key]: { ...dims[d.key], score: v, pending: false } }); }}>{v}</button>
                    ))}
                  </div>
                </div>
                {score?.dims[d.key].pending && dims[d.key].score == null && <div className="small pending-note"><Icon name="flag" size={13} /> Set this after you talk with them.</div>}
                <div className="small" style={{ marginTop: 6 }}>{score?.dims[d.key].rationale}</div>
              </div>
            ))}
            <div style={{ marginTop: 10 }}>
              <label className="f">Comment to student</label>
              <textarea className="input" rows={3} value={comment} onChange={(e) => { setSaved(false); setComment(e.target.value); }} placeholder="What should they keep doing, or do differently?" />
            </div>
            <div style={{ marginTop: 10 }}>
              <label className="f">Live check-in note <span className="muted" style={{ fontWeight: 400 }}>(private)</span></label>
              <input className="input" value={checkIn} onChange={(e) => { setSaved(false); setCheckIn(e.target.value); }} placeholder="e.g. Talked Thursday. Could explain the argument well." />
            </div>
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" onClick={confirm} disabled={saving || !dims}>{s.review ? 'Update grade' : 'Confirm grade'}</button>
              {saved && <span className="small saved"><Icon name="check" size={14} /> Saved. The student can see it now.</span>}
            </div>
          </div>

          {score?.talkingPoints?.length > 0 && (
            <div className="card">
              <h3>If you talk with them, ask</h3>
              <ol style={{ margin: '10px 0 0', paddingLeft: 20 }}>{score.talkingPoints.map((t, i) => <li key={i} style={{ marginBottom: 6 }}>{t}</li>)}</ol>
            </div>
          )}
          {score?.handedOff?.length > 0 && (
            <div className="card tight">
              <div className="small muted">Leaned on AI most for</div>
              <div className="row wrap" style={{ marginTop: 6, gap: 6 }}>{score.handedOff.map((c) => <span key={c} className="badge">{c}</span>)}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
