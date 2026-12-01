import { useEffect, useState } from 'react';
import { friendsLeaderboard } from '../lib/api';
import './social.css';
import './Leaderboard.css';

const TABS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'year', label: 'Year' },
];

export const fmtDuration = (sec) => {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h >= 1000) return `${h.toLocaleString('en-US')}h`;
  return `${h}h ${String(m % 60).padStart(2, '0')}m`;
};

// Bar and avatar colours, cycled down the list
const ACCENTS = ['#a78bfa', '#f5a30b', '#f472b6', '#38bdf8', '#34d399'];

function Avatar({ row, color }) {
  return (
    <span className="lb-avatar" style={{ '--accent': color }}>
      {row.avatar_url ? <img src={row.avatar_url} alt="" /> : row.display_name?.[0]?.toUpperCase()}
    </span>
  );
}

function Streak({ value }) {
  if (!Number(value)) return <span className="lb-streak" />;
  return (
    <span className="lb-streak" title={`${value} day streak`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 2.500-5 0 2 1 3 2 3 1.500-2 0-5 1.500-9Z" />
      </svg>
      {value}
    </span>
  );
}

function Crown() {
  return (
    <svg className="lb-crown" viewBox="0 0 40 30" aria-hidden="true">
      <path d="M4 8l9 8 7-12 7 12 9-8-3 19H7Z" fill="#f5a30b" />
      <circle cx="4" cy="7" r="3" fill="#fcd34d" />
      <circle cx="20" cy="4" r="3" fill="#fcd34d" />
      <circle cx="36" cy="7" r="3" fill="#fcd34d" />
    </svg>
  );
}

export default function Leaderboard() {
  const [period, setPeriod] = useState('week');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setRows(null);
    setError('');
    friendsLeaderboard(period)
      .then((r) => active && setRows(r))
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [period]);

  const top = Number(rows?.[0]?.total_sec) || 0;
  const podium = rows?.slice(0, 3) ?? [];
  const rest = rows?.slice(3) ?? [];

  return (
    <section className="st-page">
      <div className="page-header">
        <div>
          <h1>Leaderboard</h1>
          <p>See how your study time stacks up against your friends.</p>
        </div>
      </div>

      <div className="st-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={period === t.key}
                  className={period === t.key ? 'active' : ''} onClick={() => setPeriod(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="st-error">{error}</p>}
      {!rows && !error && <p className="st-muted">Loading…</p>}

      {rows && rows.length === 1 && (
        <p className="st-muted">It's just you so far. Add friends from the Friends page to compete.</p>
      )}

      {podium.length > 0 && (
        <div className="lb-card glass" key={period}>
          <ol className="lb-podium">
            {podium.map((r, i) => (
              <li key={r.user_id}
                  className={`lb-spot slot-${i + 1} rank-${Math.min(Number(r.rank), 3)} ${r.is_me ? 'me' : ''}`}>
                {i === 0 && <Crown />}
                <Avatar row={r} color={ACCENTS[(i + 3) % ACCENTS.length]} />
                <strong className="lb-name" title={`@${r.username}`}>
                  {r.is_me ? 'You' : r.display_name}
                </strong>
                <span className="lb-spot-time">{fmtDuration(Number(r.total_sec))}</span>
                <Streak value={r.streak} />
                <div className="lb-block">{r.rank}</div>
              </li>
            ))}
          </ol>

          {rest.length > 0 && (
            <ol className="lb-list">
              {rest.map((r, i) => {
                const color = ACCENTS[i % ACCENTS.length];
                return (
                  <li key={r.user_id} className={`lb-row ${r.is_me ? 'me' : ''}`}>
                    <span className="lb-rank">{r.rank}</span>
                    <Avatar row={r} color={color} />
                    <strong className="lb-name" title={`@${r.username}`}>
                      {r.is_me ? 'You' : r.display_name}
                    </strong>
                    <Streak value={r.streak} />
                    <span className="lb-bar">
                      <i style={{ width: top ? `${(Number(r.total_sec) / top) * 100}%` : 0, background: color }} />
                    </span>
                    <span className="lb-time">{fmtDuration(Number(r.total_sec))}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
