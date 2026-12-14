import { useState } from 'react';
import { LEVELS, ASSISTANT_MODES, EXPLAIN_MODES } from '../shared.js';
import { api, go, Icon } from '../ui.jsx';

function Choice({ name, value, current, onPick, title, desc }) {
  return (
    <label className={`optcard ${current === value ? 'on' : ''}`}>
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onPick(value)} />
      <b>{title}</b>
      <span>{desc}</span>
    </label>
  );
}

export default function NewAssignment() {
  const [f, setF] = useState({ title: '', topic: '', subject: 'English 11', instructions: '', aiLevel: 3, assistant: 'builtin', explainMode: 'flag', due: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const pick = (k) => (v) => setF({ ...f, [k]: v });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const a = await api('/assignments', { body: f });
      go(`teacher/assignment/${a.id}`);
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };

  return (
    <div className="page narrow">
      <a href="#/teacher" className="back"><Icon name="back" /> Class</a>
      <h1 style={{ marginTop: 10 }}>New assignment</h1>
      <p className="sub">Set the task, how much AI is allowed, and where students get it. Every AI answer goes into their decision log.</p>

      <form className="stack-lg" style={{ marginTop: 24 }} onSubmit={submit}>
        <fieldset className="card stack">
          <legend>The task</legend>
          <div>
            <label className="f" htmlFor="t">Title</label>
            <input id="t" className="input" value={f.title} onChange={set('title')} placeholder="e.g. Op-ed: Should our town build a skate park?" required />
          </div>
          <div className="grid g3">
            <div><label className="f" htmlFor="tp">Topic, in a few words</label><input id="tp" className="input" value={f.topic} onChange={set('topic')} placeholder="a new skate park" /></div>
            <div><label className="f" htmlFor="sj">Subject</label><input id="sj" className="input" value={f.subject} onChange={set('subject')} /></div>
            <div><label className="f" htmlFor="du">Due</label><input id="du" className="input" type="date" value={f.due} onChange={set('due')} /></div>
          </div>
          <div>
            <label className="f" htmlFor="in">Instructions for students</label>
            <textarea id="in" className="input" rows={4} value={f.instructions} onChange={set('instructions')} placeholder="What should they produce, and what does a strong answer include?" required />
          </div>
        </fieldset>

        <fieldset className="card">
          <legend>How much AI is allowed</legend>
          <p className="small muted" style={{ margin: '0 0 12px' }}>Based on the AI Assessment Scale. The built-in assistant enforces it; logged outside use beyond it gets flagged.</p>
          <div className="levelpick">
            {[1, 2, 3, 4, 5].map((l) => (
              <Choice key={l} name="level" value={l} current={f.aiLevel} onPick={pick('aiLevel')} title={<><span className={`lvlnum l${l}`}>{l}</span>{LEVELS[l].name}</>} desc={LEVELS[l].teacher} />
            ))}
          </div>
        </fieldset>

        <fieldset className="card">
          <legend>Where students get AI</legend>
          <div className="grid g2">
            {Object.entries(ASSISTANT_MODES).map(([k, v]) => <Choice key={k} name="assistant" value={k} current={f.assistant} onPick={pick('assistant')} title={v.name} desc={v.desc} />)}
          </div>
        </fieldset>

        <fieldset className="card">
          <legend>Explain-back questions</legend>
          <p className="small muted" style={{ margin: '0 0 12px' }}>Before submitting, students answer three short questions about their own decisions, typed or spoken.</p>
          <div className="grid g3">
            {Object.entries(EXPLAIN_MODES).map(([k, v]) => <Choice key={k} name="eb" value={k} current={f.explainMode} onPick={pick('explainMode')} title={k === 'flag' ? `${v.name} (recommended)` : v.name} desc={v.desc} />)}
          </div>
        </fieldset>

        {err && <div className="banner red" role="alert">{err}</div>}
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create assignment'}</button>
          <a className="btn ghost" href="#/teacher">Cancel</a>
        </div>
      </form>
    </div>
  );
}
