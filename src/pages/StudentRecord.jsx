import { DIMENSIONS } from '../shared.js';
import { useApi, Ring, LevelBadge, Loading, ErrorBox, Icon, fmtDate, scoreColor, pct } from '../ui.jsx';
import { DimensionBars, SparringBars } from './charts.jsx';

export default function StudentRecord({ studentId }) {
  const { data, error } = useApi(`/students/${studentId}/record`);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const { student, entries, insights, sparring } = data;
  const first = student.name.split(' ')[0];
  const confirmed = entries.filter((e) => e.confirmed);

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>{student.name}'s AI-literacy record</h1>
          <p className="sub measure">How {first} uses AI on real work, built from teacher-confirmed scores and practice rounds. Print it or save it as a PDF to share with families, counselors or colleges.</p>
          <div className="row wrap noprint" style={{ marginTop: 14 }}>
            <button className="btn ghost sm" onClick={() => window.print()}><Icon name="print" /> Print or save as PDF</button>
            <a className="btn ghost sm" href={`#/student/${studentId}/digest`}><Icon name="mail" /> Family update</a>
          </div>
        </div>
        <Ring value={insights.overall} size={84} label="Overall AI-judgment score" />
      </div>

      <div className="grid g3">
        <section className="card">
          <h3>Skills</h3>
          {entries.length ? <DimensionBars dims={insights.dimAvg} /> : <p className="small muted" style={{ marginTop: 10 }}>No scored assignments yet.</p>}
        </section>
        <section className="card">
          <h3>Score over time</h3>
          {entries.length ? (
            <>
              <div className="spark" style={{ marginTop: 30 }}>
                {entries.map((e) => (
                  <div key={e.id} style={{ height: `${e.overall}%`, background: e.overall >= 75 ? 'var(--good)' : e.overall >= 55 ? 'var(--warn)' : 'var(--bad)', boxShadow: 'inset 0 0 0 1.5px var(--ink)', opacity: e.confirmed ? 1 : 0.4 }} title={e.assignment.title}>
                    <span>{e.overall}</span>
                  </div>
                ))}
              </div>
              <div className="small muted" style={{ marginTop: 10 }}>{confirmed.length} confirmed. Faded bars are waiting for teacher review.</div>
            </>
          ) : <p className="small muted" style={{ marginTop: 10 }}>Finish an AI-allowed assignment to start the record.</p>}
        </section>
        <section className="card">
          <div className="row between">
            <h3>Catching AI mistakes</h3>
            <span className="num big-sm">{sparring.catchRate == null ? '–' : pct(sparring.catchRate)}</span>
          </div>
          <SparringBars types={sparring.types} />
          {sparring.attempts > 0 && <div className="small muted" style={{ marginTop: 10 }}>{sparring.caught} of {sparring.total} planted mistakes over {sparring.attempts} practice rounds.</div>}
        </section>
      </div>

      <h2 className="section-h" style={{ marginTop: 32 }}>Assignments</h2>
      <div className="stack">
        {entries.map((e) => (
          <article key={e.id} className="card">
            <div className="row between" style={{ alignItems: 'flex-start', gap: 16 }}>
              <div>
                <h3>{e.assignment.title}</h3>
                <div className="row wrap" style={{ marginTop: 8 }}>
                  <LevelBadge level={e.assignment.aiLevel} />
                  <span className="small muted">{fmtDate(e.submittedAt)}</span>
                  {!e.confirmed && <span className="badge amber">Awaiting teacher</span>}
                </div>
              </div>
              <Ring value={e.overall} size={52} stroke={5} />
            </div>
            <div className="row wrap" style={{ marginTop: 12, gap: 18 }}>
              {DIMENSIONS.map((d) => (
                <span key={d.key} className="small"><span className="muted">{d.name}</span> <b className="num">{e.dims[d.key]?.score ?? '–'}/4</b></span>
              ))}
            </div>
            {e.comment && <blockquote className="teacher-note">{e.comment}</blockquote>}
          </article>
        ))}
        {entries.length === 0 && <div className="card empty">No scored assignments yet.</div>}
      </div>
    </div>
  );
}
