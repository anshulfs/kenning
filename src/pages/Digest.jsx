import { BRAND } from '../shared.js';
import { useApi, Icon, Loading, ErrorBox } from '../ui.jsx';

export default function Digest({ studentId }) {
  const { data, error } = useApi(`/students/${studentId}/digest`);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const { student, counts, overall, strength, growth, latest, sparring, ask } = data;
  const first = student.name.split(' ')[0];

  return (
    <div className="page narrow">
      <div className="row between noprint" style={{ marginBottom: 16 }}>
        <a href={`#/student/${studentId}/record`} className="back"><Icon name="back" /> Record</a>
        <button className="btn ghost sm" onClick={() => window.print()}><Icon name="print" /> Print or save as PDF</button>
      </div>

      <article className="letter">
        <header>
          <div className="small">{data.className}, {data.teacher}</div>
          <h1>How {first} is using AI in school</h1>
          <p className="sub">A short update for families. Scores below are confirmed by {first}'s teacher.</p>
        </header>

        <section>
          <h2>This month</h2>
          <p>
            {first} finished {counts.finished} AI-allowed assignment{counts.finished === 1 ? '' : 's'}
            {counts.inProgress ? ` and has ${counts.inProgress} in progress` : ''}, and used AI {counts.aiUses} time{counts.aiUses === 1 ? '' : 's'} along the way.
            Each time, {first} had to decide whether to keep, change or reject what the AI said, and give a reason.
          </p>
          {overall != null && (
            <p>Their AI-judgment score is <b>{overall} out of 100</b>. It measures how well they use AI, not whether they use it.</p>
          )}
        </section>

        {(strength || growth) && (
          <section>
            <h2>What stands out</h2>
            {strength && <p><b>Doing well:</b> {strength}.</p>}
            {growth && <p><b>Working on:</b> {growth}.</p>}
          </section>
        )}

        {latest && (
          <section>
            <h2>Latest feedback</h2>
            <p className="muted small">{latest.title}: {latest.overall} out of 100</p>
            {latest.comment && <blockquote>{latest.comment}</blockquote>}
          </section>
        )}

        {sparring && (
          <section>
            <h2>Practice</h2>
            <p>In practice rounds, {first} caught {sparring.caught} of {sparring.total} mistakes planted in AI answers: made-up facts, fake sources, faulty reasoning and code bugs.</p>
          </section>
        )}

        <section>
          <h2>Questions to ask at home</h2>
          <ul>{ask.map((q) => <li key={q}>{q}</li>)}</ul>
        </section>

        <footer className="small muted">Sent from {BRAND}. Practice rounds don't affect grades.</footer>
      </article>
    </div>
  );
}
