import { useEffect, useState } from 'react';
import { BRAND } from './shared.js';
import { api, go } from './ui.jsx';
import TeacherHome from './pages/TeacherHome.jsx';
import NewAssignment from './pages/NewAssignment.jsx';
import AssignmentView from './pages/AssignmentView.jsx';
import SubmissionReport from './pages/SubmissionReport.jsx';
import StudentHome from './pages/StudentHome.jsx';
import Workspace from './pages/Workspace.jsx';
import StudentRecord from './pages/StudentRecord.jsx';
import Practice from './pages/Practice.jsx';
import Digest from './pages/Digest.jsx';

const parse = () => (window.location.hash.replace(/^#\/?/, '') || 'teacher').split('/');

function Mark() {
  // A green headland with a yellow capsule pinned to its coast.
  return (
    <svg className="brand-mark" width="34" height="30" viewBox="0 0 34 30" aria-hidden="true">
      <path d="M3 5c6-3 14-2 19 1s6 9 3 13-1 7-6 9-13 1-16-4S-1 7 3 5z" fill="#8ed462" />
      <rect x="17" y="2" width="16" height="9" rx="4.5" fill="#f5e211" />
    </svg>
  );
}

export default function App() {
  const [route, setRoute] = useState(parse);
  const [meta, setMeta] = useState(null);

  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => { api('/meta').then(setMeta); }, []);
  useEffect(() => { document.title = `${BRAND}: AI-use judgment`; }, []);

  const [role, a, b, c] = route;
  const studentId = role === 'student' ? a : null;
  const viewAs = studentId || 't1';
  const students = meta?.users.filter((u) => u.role === 'student') || [];

  let page;
  if (role === 'teacher') {
    if (a === 'new') page = <NewAssignment />;
    else if (a === 'assignment') page = <AssignmentView id={b} />;
    else if (a === 'submission') page = <SubmissionReport id={b} />;
    else page = <TeacherHome />;
  } else if (role === 'student' && studentId) {
    if (b === 'work') page = <Workspace studentId={studentId} assignmentId={c} />;
    else if (b === 'record') page = <StudentRecord studentId={studentId} />;
    else if (b === 'practice') page = <Practice studentId={studentId} />;
    else if (b === 'digest') page = <Digest studentId={studentId} />;
    else page = <StudentHome studentId={studentId} />;
  }

  const reset = async () => {
    if (!confirm('Reset all demo data to the starting state?')) return;
    await api('/reset', { body: {} });
    go('teacher');
    window.location.reload();
  };

  const tab = (href, on, label) => <a href={href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>{label}</a>;

  return (
    <>
      <header className="top">
        <a className="brand" href={role === 'teacher' ? '#/teacher' : `#/student/${studentId}`}>
          <Mark />{BRAND}
        </a>
        <nav aria-label="Main">
          {role === 'teacher' ? (
            <>
              {tab('#/teacher', !a || a === 'assignment' || a === 'submission', 'Class')}
              {tab('#/teacher/new', a === 'new', 'New assignment')}
            </>
          ) : studentId ? (
            <>
              {tab(`#/student/${studentId}`, !b || b === 'work', 'Assignments')}
              {tab(`#/student/${studentId}/practice`, b === 'practice', 'Practice')}
              {tab(`#/student/${studentId}/record`, b === 'record' || b === 'digest', 'My record')}
            </>
          ) : null}
        </nav>
        <div className="spacer" />
        <label className="viewas">
          <span>View as</span>
          <select value={viewAs} onChange={(e) => go(e.target.value === 't1' ? 'teacher' : `student/${e.target.value}`)}>
            <option value="t1">Ms. Rivera (teacher)</option>
            {students.map((s) => <option key={s.id} value={s.id}>{s.name} (student)</option>)}
          </select>
        </label>
        <button className="linkbtn" onClick={reset}>Reset demo</button>
      </header>
      <main>
        {page || <div className="page"><div className="empty">Page not found. <a href="#/teacher">Go to class</a></div></div>}
      </main>
    </>
  );
}
