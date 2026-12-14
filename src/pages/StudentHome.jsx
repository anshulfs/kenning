import { useApi, LevelBadge, StatusBadge, Loading, ErrorBox, Icon, fmtDate } from '../ui.jsx';
import { LEVELS } from '../shared.js';

export default function StudentHome({ studentId }) {
  const { data, error } = useApi(`/students/${studentId}/home`);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const first = data.student.name.split(' ')[0];

  return (
    <div className="page narrow">
      <div className="head">
        <div>
          <h1>Hi {first}. Here's your work.</h1>
          <p className="sub">{data.className}. On these assignments you're graded on how well you use AI, not on whether you use it.</p>
        </div>
      </div>
      <div className="stack">
        {data.items.map(({ assignment: a, submission: s }) => {
          const open = !s || s.status === 'in_progress';
          return (
            <a key={a.id} className="card card-link" href={`#/student/${studentId}/work/${a.id}`}>
              <div className="row between" style={{ alignItems: 'flex-start', gap: 20 }}>
                <div style={{ minWidth: 0 }}>
                  <h3>{a.title}</h3>
                  <div className="row wrap" style={{ marginTop: 8 }}>
                    <LevelBadge level={a.aiLevel} />
                    <StatusBadge status={s?.status || 'not_started'} confirmed={s?.confirmed} />
                    <span className="small muted">Due {fmtDate(a.due)}</span>
                  </div>
                  <div className="small muted" style={{ marginTop: 8 }}>
                    {a.assistant === 'outside' ? 'Use any AI tool you like and log each use. ' : ''}{LEVELS[a.aiLevel].student}
                  </div>
                </div>
                <span className={`btn sm ${open ? '' : 'ghost'}`} style={{ flexShrink: 0 }}>{!s ? 'Start' : open ? 'Continue' : s.confirmed ? 'See feedback' : 'View'}</span>
              </div>
            </a>
          );
        })}
      </div>

      <a className="card card-link promo" href={`#/student/${studentId}/practice`}>
        <Icon name="target" size={22} />
        <div>
          <h3>Practice: catch the AI's mistakes</h3>
          <div className="small muted" style={{ marginTop: 4 }}>Short rounds with planted mistakes: fake facts, made-up sources, bad reasoning, buggy code. Doesn't affect grades.</div>
        </div>
        <Icon name="next" className="muted" />
      </a>
    </div>
  );
}
