import { useEffect, useState } from 'react';
import { ERROR_TYPES } from '../shared.js';
import { api, useApi, Icon, Bar, Loading, ErrorBox, pct, fmtDate } from '../ui.jsx';

const LEVEL_NAMES = { 1: 'Warm-up', 2: 'Tricky', 3: 'Sneaky' };

function Segment({ seg, kind, picked, onToggle, onType, result }) {
  const cls = ['seg', kind === 'code' ? 'code' : ''];
  let note = null;
  if (result) {
    if (result.err && result.flagged) cls.push('hit');
    else if (result.err) cls.push('miss');
    else if (result.flagged) cls.push('false');
    if (result.err) {
      note = (
        <span className="seg-note">
          <b>{result.flagged ? 'Caught' : 'Missed'}: {ERROR_TYPES[result.err.type].name}.</b>{' '}
          {result.err.why}
          {result.flagged && result.pick && result.pick !== result.err.type && <> You called it {ERROR_TYPES[result.pick].name.toLowerCase()}.</>}
        </span>
      );
    } else if (result.flagged) note = <span className="seg-note">This one was accurate.</span>;
  } else if (picked !== undefined) cls.push('flagged');

  return (
    <span className={cls.join(' ')}>
      <button type="button" className="seg-text" disabled={!!result} onClick={onToggle} aria-pressed={picked !== undefined}>{seg.t}</button>
      {!result && picked !== undefined && (
        <span className="seg-types" role="group" aria-label="What kind of mistake?">
          {Object.entries(ERROR_TYPES).filter(([k]) => (kind === 'code') === (k === 'bug')).map(([k, v]) => (
            <button type="button" key={k} className={picked === k ? 'on' : ''} onClick={() => onType(picked === k ? '' : k)}>{v.name}</button>
          ))}
        </span>
      )}
      {note}
    </span>
  );
}

export default function Practice({ studentId }) {
  const { data, error } = useApi(`/students/${studentId}/practice`);
  const [item, setItem] = useState(null);
  const [stats, setStats] = useState(null);
  const [picks, setPicks] = useState({});
  const [result, setResult] = useState(null);
  const [next, setNext] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { if (data) { setItem(data.item); setStats(data.stats); setPicks({}); setResult(null); } }, [data]);

  if (error) return <ErrorBox error={error} />;
  if (!data || !item) return <Loading />;

  const toggle = (i) => setPicks((p) => { const q = { ...p }; if (i in q) delete q[i]; else q[i] = ''; return q; });
  const check = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api(`/students/${studentId}/practice`, { body: { itemId: item.id, picks } });
      setResult(r.result); setStats(r.stats); setNext(r.next);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const advance = () => { setItem(next); setPicks({}); setResult(null); setNext(null); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const flagged = Object.keys(picks).length;
  const levelUp = result && stats.level > item.difficulty;
  const levelDown = result && stats.level < item.difficulty;

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Catch the AI's mistakes</h1>
          <p className="sub">Each answer below was written with mistakes planted in it. Click every sentence you think is wrong, then say what kind of mistake it is. The answers get harder as you get better.</p>
        </div>
      </div>

      <div className="split">
        <section className="lobe green practice">
          <div className="row between wrap">
            <div className="row wrap">
              <span className={`diff d${item.difficulty}`}>{LEVEL_NAMES[item.difficulty]}</span>
              <span className="small muted">{item.subject}</span>
            </div>
            {item.difficulty === 1 && !result && <span className="small muted">{item.errorCount} mistake{item.errorCount > 1 ? 's' : ''} hidden here</span>}
          </div>
          <div className="ask"><span className="muted small">A student asked</span><div>{item.prompt}</div></div>
          <div className={`answer ${item.kind}`}>
            {item.segments.map((seg, i) => (
              <Segment key={`${item.id}-${i}`} seg={seg} kind={item.kind} picked={picks[i]} result={result?.reveal[i]}
                onToggle={() => toggle(i)} onType={(t) => setPicks((p) => ({ ...p, [i]: t }))} />
            ))}
          </div>

          {err && <div className="banner red" style={{ marginTop: 14 }}>{err}</div>}
          {!result ? (
            <div className="row between" style={{ marginTop: 18 }}>
              <span className="small muted">{flagged ? `${flagged} flagged` : 'Nothing flagged yet'}</span>
              <button className="btn" onClick={check} disabled={busy}>{flagged ? 'Check my answer' : 'It looks right to me'}</button>
            </div>
          ) : (
            <div className="result">
              <div>
                <b>You caught {result.caught} of {result.total}</b>
                {result.falseAlarms > 0 && <span className="muted">, plus {result.falseAlarms} false alarm{result.falseAlarms > 1 ? 's' : ''}</span>}
                <div className="small muted" style={{ marginTop: 2 }}>
                  {levelUp ? `Clean catch. Next one is ${LEVEL_NAMES[stats.level].toLowerCase()}.` : levelDown ? 'Next one is a bit easier. Read each claim and ask: how would I check this?' : 'Next one is at the same level.'}
                </div>
              </div>
              <button className="btn" onClick={advance}>Next answer <Icon name="next" /></button>
            </div>
          )}
        </section>

        <aside className="stack">
          <div className="card">
            <h3>Your catch rate</h3>
            <div className="bigline">
              <span className="big">{stats.catchRate == null ? '–' : pct(stats.catchRate)}</span>
              <span className="small muted">{stats.caught} of {stats.total} mistakes over {stats.attempts} answers</span>
            </div>
            <div className="stack" style={{ marginTop: 14 }}>
              {stats.types.filter((t) => t.seen).map((t) => (
                <div key={t.key} className="dimrow wide">
                  <span>{t.name}</span>
                  <Bar value={t.rate} color={t.rate >= 0.75 ? 'var(--good)' : t.rate >= 0.5 ? 'var(--warn)' : 'var(--bad)'} />
                  <span className="num">{t.caught}/{t.seen}</span>
                </div>
              ))}
              {!stats.attempts && <div className="small muted">Finish one answer to see how you're doing.</div>}
            </div>
          </div>
          {data.history.length > 0 && (
            <div className="card">
              <h3>Recent answers</h3>
              <ul className="plainlist">
                {data.history.map((h) => (
                  <li key={h.id} className="row between">
                    <span className="clamp1">{h.prompt}</span>
                    <span className="num muted">{h.caught}/{h.total}</span>
                  </li>
                ))}
              </ul>
              <div className="small muted" style={{ marginTop: 6 }}>Last practiced {fmtDate(data.history[0].at)}</div>
            </div>
          )}
          <p className="small muted">Practice doesn't affect your grades. Your teacher sees which kinds of mistakes the class misses most.</p>
        </aside>
      </div>
    </div>
  );
}
