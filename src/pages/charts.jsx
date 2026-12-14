import { DIMENSIONS } from '../shared.js';
import { Bar, pct } from '../ui.jsx';

const dimColor = (v) => (v == null ? 'var(--track)' : v >= 3 ? 'var(--good)' : v >= 2.3 ? 'var(--warn)' : 'var(--bad)');
const rateColor = (r) => (r == null ? 'var(--track)' : r >= 0.75 ? 'var(--good)' : r >= 0.5 ? 'var(--warn)' : 'var(--bad)');

export function DimensionBars({ dims }) {
  return (
    <div className="stack" style={{ marginTop: 14 }}>
      {DIMENSIONS.map((d) => (
        <div key={d.key} className="dimrow" title={d.desc}>
          <span>{d.name}</span>
          <Bar value={(dims[d.key] || 0) / 4} color={dimColor(dims[d.key])} />
          <span className="num">{dims[d.key] != null ? dims[d.key].toFixed(1) : '–'}</span>
        </div>
      ))}
      <div className="small muted">Out of 4. Hover a skill for what it measures.</div>
    </div>
  );
}

export function SparringBars({ types }) {
  const seen = types.filter((t) => t.seen);
  if (!seen.length) return <div className="small muted" style={{ marginTop: 10 }}>No practice rounds yet.</div>;
  return (
    <div className="stack" style={{ marginTop: 14 }}>
      {seen.map((t) => (
        <div key={t.key} className="dimrow wide">
          <span>{t.name}</span>
          <Bar value={t.rate} color={rateColor(t.rate)} />
          <span className="num">{pct(t.rate)}</span>
        </div>
      ))}
    </div>
  );
}

export function ConceptList({ items }) {
  return (
    <ol className="concepts">
      {items.map((c) => (
        <li key={c.title}>
          <b>{c.title}</b>
          <span className="small muted">{c.detail}</span>
          <span className="small lesson">{c.lesson}</span>
        </li>
      ))}
    </ol>
  );
}

export function CategoryChart({ categories }) {
  if (!categories.length) return <div className="small muted" style={{ marginTop: 10 }}>No AI requests yet.</div>;
  const max = Math.max(...categories.map((c) => c.asked));
  return (
    <div style={{ marginTop: 14 }}>
      {categories.map((c) => {
        const other = c.asked - c.accepted - c.blocked;
        return (
          <div key={c.name} className="catrow">
            <span>{c.name}</span>
            <div className="stackbar" style={{ width: `${(c.asked / max) * 100}%` }} aria-label={`${c.asked} requests, ${c.accepted} kept as-is, ${c.blocked} blocked`}>
              <i style={{ flex: c.accepted, background: 'var(--kept)' }} />
              <i style={{ flex: other, background: 'var(--good)' }} />
              <i style={{ flex: c.blocked, background: 'var(--bad)' }} />
            </div>
            <span className="small muted num">{c.asked}, {pct(c.accepted / c.asked)}</span>
          </div>
        );
      })}
      <div className="legend" style={{ marginTop: 12 }}>
        <span><i style={{ background: 'var(--kept)' }} />Kept as-is</span>
        <span><i style={{ background: 'var(--good)' }} />Changed, rejected or pending</span>
        <span><i style={{ background: 'var(--bad)' }} />Blocked by AI level</span>
      </div>
    </div>
  );
}
