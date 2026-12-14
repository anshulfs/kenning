import { useApi, LevelBadge, Ring, Loading, ErrorBox, Icon, fmtDate, pct, go } from '../ui.jsx';
import { DimensionBars, CategoryChart, ConceptList, SparringBars } from './charts.jsx';

export default function TeacherHome() {
  const { data, error } = useApi('/teacher/overview');
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const { assignments, insights, queue, students, sparring, concepts } = data;
  const flagged = queue.filter((q) => q.flag).length;
  const levelOf = Object.fromEntries(assignments.map((a) => [a.id, a.aiLevel]));

  return (
    <div className="page">
      <div className="head">
        <div>
          <div className="titleline">
            <h1 className="display">Period 3</h1>
            <span className="course">English 11</span>
          </div>
          <p className="sub">Scores are drafted from each student's decision log and explain-back answers. Nothing counts until you confirm it.</p>
        </div>
        <a className="btn" href="#/teacher/new"><Icon name="plus" /> New assignment</a>
      </div>

      <div className="split">
        <div className="stack-lg">
          <section className="lobe green bleed-l" aria-labelledby="needs-you">
            <div className="lobe-head">
              <h2 id="needs-you">Needs you</h2>
              <span className="count">
                {queue.length === 0 ? 'All caught up' : `${queue.length} to review${flagged ? `, ${flagged} to talk with first` : ''}`}
              </span>
            </div>
            {queue.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>New submissions show up here.</p>
            ) : (
              <ul className="queue">
                {queue.map((q) => (
                  <li key={q.id}>
                    <button className="queue-row" onClick={() => go(`teacher/submission/${q.id}`)}>
                      <span className="queue-main">
                        <span className="queue-who">{q.studentName}</span>
                        <span className="queue-what">{q.assignmentTitle}</span>
                        <span className="queue-tags">
                          {levelOf[q.assignmentId] && <LevelBadge level={levelOf[q.assignmentId]} full={false} />}
                          {q.flag ? <span className="badge red">Talk with them first</span> : <span className="badge amber">Ready for review</span>}
                        </span>
                        {q.flag && <span className="queue-why">{q.flagReason.replace('Check in live: ', '').replace(/^./, (c) => c.toUpperCase())}</span>}
                      </span>
                      <span className="num score">{q.overall ?? '–'}<small>draft score</small></span>
                      <Icon name="next" size={20} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="section-h">Assignments</h2>
            <div className="stack">
              {assignments.map((a) => (
                <a key={a.id} className="card card-link" href={`#/teacher/assignment/${a.id}`}>
                  <div className="row between" style={{ alignItems: 'flex-start', gap: 16 }}>
                    <div style={{ minWidth: 0 }}>
                      <h3>{a.title}</h3>
                      <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
                        <LevelBadge level={a.aiLevel} />
                        {a.assistant === 'outside' && <span className="badge">Own AI tools, logged</span>}
                        {a.counts.flagged > 0 && <span className="badge red">{a.counts.flagged} to talk with</span>}
                        {a.counts.toReview > 0 && <span className="badge amber">{a.counts.toReview} to review</span>}
                      </div>
                      <div className="small muted" style={{ marginTop: 10 }}>
                        Due {fmtDate(a.due)}. {a.counts.submitted} of {a.counts.students} submitted{a.counts.started - a.counts.submitted ? `, ${a.counts.started - a.counts.submitted} in progress` : ''}.
                      </div>
                    </div>
                    <Ring value={a.overall} size={58} label={`Assignment average ${a.overall ?? 'not yet scored'}`} />
                  </div>
                </a>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>Students</h3>
            <table className="compact">
              <thead><tr><th>Name</th><th>Judgment</th><th title="Share of planted mistakes caught in practice">Catches</th><th><span className="sr">Family update</span></th></tr></thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id} className="click" onClick={() => go(`student/${s.id}/record`)}>
                    <td><b>{s.name}</b></td>
                    <td>
                      <div className="row" style={{ gap: 10 }}>
                        <div className="bar" style={{ width: 90 }}><i style={{ width: `${s.overall || 0}%`, background: s.overall >= 75 ? 'var(--good)' : s.overall >= 55 ? 'var(--warn)' : 'var(--bad)' }} /></div>
                        <span className="num" style={{ fontWeight: 700 }}>{s.overall ?? '–'}</span>
                      </div>
                    </td>
                    <td className="num">{s.catchRate == null ? '–' : pct(s.catchRate)}</td>
                    <td style={{ textAlign: 'right' }}>
                      <a className="iconlink" href={`#/student/${s.id}/digest`} onClick={(e) => e.stopPropagation()} title={`Family update for ${s.name}`}><Icon name="mail" /></a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        <div className="stack-lg">
          {concepts.length > 0 && (
            <section className="lobe yellow bleed-r" aria-labelledby="revisit">
              <div className="lobe-head" style={{ marginBottom: 6 }}>
                <h2 id="revisit" style={{ fontSize: 36 }}>Revisit with the class</h2>
              </div>
              <p className="muted" style={{ margin: '0 0 16px' }}>Patterns across everyone's logs, each with a 10-minute idea.</p>
              <ConceptList items={concepts} />
            </section>
          )}

          <section className="card">
            <div className="row between">
              <h3>Judgment by skill</h3>
              <span className="small">Class average <b className="num">{insights.overall ?? '–'}</b></span>
            </div>
            <DimensionBars dims={insights.dimAvg} />
          </section>

          <section className="card">
            <div className="row between">
              <h3>Catching AI mistakes</h3>
              <span className="small muted">{sparring.attempts} practice rounds</span>
            </div>
            <p className="small muted" style={{ marginTop: 4 }}>From practice rounds, where students hunt for mistakes planted in AI answers.</p>
            <SparringBars types={sparring.types} />
          </section>

          <section className="card">
            <h3>What students ask AI for</h3>
            <p className="small muted" style={{ marginTop: 4 }}>A long blue stretch means answers get kept without changes. That's where thinking is being handed off.</p>
            <CategoryChart categories={insights.categories} />
          </section>
        </div>
      </div>
    </div>
  );
}
