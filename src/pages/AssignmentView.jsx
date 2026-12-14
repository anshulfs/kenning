import { LEVELS, ASSISTANT_MODES, EXPLAIN_MODES } from '../shared.js';
import { useApi, LevelBadge, Ring, StatusBadge, Loading, ErrorBox, Icon, fmtDate, pct, scoreColor, go } from '../ui.jsx';
import { DimensionBars, CategoryChart, ConceptList } from './charts.jsx';

export default function AssignmentView({ id }) {
  const { data, error } = useApi(`/assignments/${id}`);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const { assignment: a, roster, insights, concepts } = data;
  const order = { submitted: 0, graded: 1, in_progress: 2, not_started: 3 };
  const rows = roster.slice().sort((x, y) => Number(!!y.flag) - Number(!!x.flag) || order[x.status] - order[y.status]);
  const open = (r) => r.id && r.status !== 'in_progress' && go(`teacher/submission/${r.id}`);

  return (
    <div className="page">
      <a href="#/teacher" className="back"><Icon name="back" /> Class</a>
      <div className="head" style={{ marginTop: 10 }}>
        <div>
          <h1>{a.title}</h1>
          <div className="row wrap" style={{ marginTop: 10 }}>
            <LevelBadge level={a.aiLevel} />
            <span className="badge">{ASSISTANT_MODES[a.assistant || 'builtin'].name}</span>
            <span className="badge">Explain-back: {EXPLAIN_MODES[a.explainMode || (a.explainBack ? 'graded' : 'off')].name.toLowerCase()}</span>
            <span className="small muted">Due {fmtDate(a.due)}</span>
          </div>
          <p className="sub measure" style={{ marginTop: 12 }}>{a.instructions}</p>
          <p className="small muted" style={{ marginTop: 6 }}>AI rule: {LEVELS[a.aiLevel].teacher}</p>
        </div>
        <Ring value={a.overall} size={76} label="Assignment average" />
      </div>

      <div className="split">
        <section className="card">
          <div className="row between">
            <h2>Students</h2>
            <span className="small muted">{a.counts.submitted} of {a.counts.students} submitted</span>
          </div>
          <div className="tablewrap">
            <table style={{ marginTop: 12 }}>
              <thead>
                <tr><th>Student</th><th>Status</th><th title="Times they used AI">AI uses</th><th title="Share of AI answers kept without changes">Kept as-is</th><th title="Share of the final text that is unchanged AI wording">AI text</th><th>Judgment</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.studentId} className={r.id && r.status !== 'in_progress' ? 'click' : ''} onClick={() => open(r)}>
                    <td>
                      <b>{r.studentName}</b>
                      {r.flag && <div className="small flagline"><Icon name="flag" size={13} /> Talk with them first</div>}
                    </td>
                    <td><StatusBadge status={r.status} confirmed={r.confirmed} /></td>
                    <td className="num">{r.metrics ? r.metrics.prompts : '–'}{r.metrics?.blocked ? <span className="muted"> ({r.metrics.blocked} blocked)</span> : ''}</td>
                    <td className="num">{r.metrics?.decided ? pct(r.metrics.asIsRate) : '–'}</td>
                    <td className="num" style={{ color: r.metrics?.aiShare > 0.3 ? 'var(--bad-ink)' : undefined, fontWeight: r.metrics?.aiShare > 0.3 ? 700 : undefined }}>{r.metrics ? pct(r.metrics.aiShare) : '–'}</td>
                    <td>
                      {r.overall != null ? (
                        <span className="num" style={{ fontWeight: 750, color: scoreColor(r.overall) }}>
                          {r.overall}{!r.confirmed && <span className="muted" style={{ fontWeight: 400 }}> draft</span>}
                        </span>
                      ) : <span className="muted">–</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ marginTop: 12 }}>Open a submitted student to see their decision log, explain-back answers and drafted score.</p>
        </section>

        <div className="stack-lg">
          {concepts.length > 0 && (
            <section className="lobe yellow bleed-r">
              <h2 style={{ fontSize: 34, marginBottom: 16 }}>Revisit with the class</h2>
              <ConceptList items={concepts} />
            </section>
          )}
          <section className="card"><h3>Judgment by skill</h3><DimensionBars dims={insights.dimAvg} /></section>
          <section className="card"><h3>What this class asks AI for</h3><CategoryChart categories={insights.categories} /></section>
        </div>
      </div>
    </div>
  );
}
