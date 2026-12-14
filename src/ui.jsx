import { useEffect, useState, useCallback } from 'react';
import { LEVELS } from './shared.js';

const STATIC = import.meta.env.MODE === 'static';
let local;

export async function api(path, opts = {}) {
  const method = opts.method || (opts.body ? 'POST' : 'GET');
  if (STATIC) {
    local ??= import('./localApi.js').then((m) => m.handle);
    const handle = await local;
    const out = await handle(method, path, opts.body ? JSON.parse(JSON.stringify(opts.body)) : {});
    const data = out.body === undefined ? {} : JSON.parse(JSON.stringify(out.body));
    if (out.status >= 400) throw new Error(data.error || `Request failed (${out.status})`);
    return data;
  }
  const res = await fetch(`/api${path}`, {
    method,
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function useApi(path, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const reload = useCallback(() => {
    api(path).then(setData).catch((e) => setError(e.message));
  }, [path]);
  useEffect(() => { setData(null); reload(); }, [path, ...deps]); // eslint-disable-line
  return { data, error, reload, setData };
}

export const go = (hash) => { window.location.hash = hash; };
export const pct = (x) => `${Math.round((x || 0) * 100)}%`;
export const fmtDate = (d) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—');

export const LevelBadge = ({ level, full = true }) => (
  <span className={`lvl l${level}`} title={LEVELS[level].teacher}>
    {full ? `Level ${level}: ${LEVELS[level].name}` : `AI level ${level}`}
  </span>
);

export const scoreColor = (s) => (s == null ? 'var(--ink-3)' : s >= 75 ? 'var(--good-ink)' : s >= 55 ? 'var(--warn-ink)' : 'var(--bad-ink)');
const scoreTone = (s) => (s == null ? '' : s >= 75 ? 's-good' : s >= 55 ? 's-warn' : 's-bad');

// A score stamp: a solid blob in the score's colour with the number on it.
export function Ring({ value, size = 64, label }) {
  return (
    <div className={`ring ${scoreTone(value)}`} style={{ width: size, height: size, fontSize: size * 0.4 }} role="img" aria-label={label || `Score ${value ?? 'not set'}`}>
      <span>{value ?? '–'}</span>
    </div>
  );
}

export const Bar = ({ value, color }) => (
  <div className="bar"><i style={{ width: `${Math.max(0, Math.min(1, value || 0)) * 100}%`, background: color }} /></div>
);

export const StatusBadge = ({ status, confirmed }) => {
  if (status === 'graded' || confirmed) return <span className="badge teal">Graded</span>;
  if (status === 'submitted') return <span className="badge amber">Needs review</span>;
  if (status === 'in_progress') return <span className="badge blue">In progress</span>;
  return <span className="badge">Not started</span>;
};

// One stroke icon family (24px grid, 1.8 stroke) so nothing leans on emoji or unicode glyphs.
const ICONS = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  x: 'M6 6l12 12M18 6L6 18',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  stop: 'M7 7h10v10H7z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  flag: 'M5 21V4h11l-2 4 2 4H5',
  print: 'M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  lock: 'M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11',
};
export const Icon = ({ name, size = 16, className = '', title }) => (
  <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
    {title && <title>{title}</title>}
    <path d={ICONS[name]} />
  </svg>
);

export const Coach = ({ children }) => (
  <div className="coach"><Icon name="bulb" size={17} /><div>{children}</div></div>
);

export const Loading = () => <div className="page"><div className="empty">Loading…</div></div>;
export const ErrorBox = ({ error }) => <div className="page"><div className="banner red">{error}</div></div>;
