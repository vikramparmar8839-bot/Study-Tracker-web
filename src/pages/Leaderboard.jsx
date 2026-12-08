import { useEffect, useState } from 'react';
import * as api from '../lib/api';
import WeekGraph from './WeekGraph';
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

const ACCENTS = ['#a78bfa', '#f5a30b', '#f472b6', '#38bdf8', '#34d399'];
const MEDALS = { 1: 'gold', 2: 'silver', 3: 'bronze' };

const nameOf = (r) => (r.is_me ? 'You' : r.display_name);
const pct = (value, max) => (max > 0 ? `${(value / max) * 100}%` : '0%');

function Avatar({ row }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="lb-avatar" style={{ '--accent': row.color }}>
      {row.avatar_url && !broken
        ? <img src={row.avatar_url} alt="" onError={() => setBroken(true)} />
        : row.display_name?.[0]?.toUpperCase()}
    </span>
  );
}

function Delta({ value }) {
  if (Math.abs(value) < 60) return <span className="lb-delta">even</span>;
  const up = value > 0;
  return (
    <span className={`lb-delta ${up ? 'up' : 'down'}`}>
      {up ? '▲' : '▼'} {fmtDuration(Math.abs(value))}
    </span>
  );
}

// The line that tells you what to do next
function Standing({ rows, me }) {
  const i = rows.indexOf(me);
  const above = rows[i - 1];
  const below = rows[i + 1];
  let title = "You're leading!";
  let detail = below ? `${nameOf(below)} is ${fmtDuration(me.sec - below.sec)} behind you.` : '';
  if (above) {
    const gap = above.sec - me.sec;
    title = gap < 60 ? `Neck and neck with ${above.display_name}` : `${fmtDuration(gap)} to overtake ${above.display_name}`;
    detail = below ? `${below.display_name} is ${fmtDuration(me.sec - below.sec)} behind you.` : 'Time to climb.';
  }
  if (me.sec === 0 && rows[0].sec === 0) {
    title = 'Nobody has started yet';
    detail = 'The first session takes the lead.';
  }
  return (
    <div className="lb-card glass lb-standing">
      <div className="lb-big-rank">#{me.rank}</div>
      <div>
        <h2>{title}</h2>
        <p>{detail}</p>
        {above && (
          <div className="lb-track" aria-label={`Progress towards ${above.display_name}`}>
            <i style={{ width: pct(me.sec, above.sec) }} />
          </div>
        )}
      </div>
    </div>
  );
}

function HeadToHead({ me, rival, hasLast }) {
  const stats = [
    { label: 'Study time', a: me.sec, b: rival.sec, fmt: fmtDuration },
    hasLast && { label: 'Last week', a: me.lastSec, b: rival.lastSec, fmt: fmtDuration },
    { label: 'Streak', a: Number(me.streak) || 0, b: Number(rival.streak) || 0, fmt: (v) => `${v}d` },
  ].filter(Boolean);

  return (
    <div className="lb-card glass">
      <h3>Head to head</h3>
      <div className="lb-versus">
        <span><Avatar row={me} /><strong>You</strong></span>
        <em>VS</em>
        <span><strong>{rival.display_name}</strong><Avatar row={rival} /></span>
      </div>
      {stats.map((s) => {
        const max = Math.max(s.a, s.b);
        return (
          <div className="lb-duel" key={s.label}>
            <div className="lb-duel-head">
              <b className={s.a > s.b ? 'win' : ''}>{s.fmt(s.a)}</b>
              <span>{s.label}</span>
              <b className={s.b > s.a ? 'win' : ''}>{s.fmt(s.b)}</b>
            </div>
            <div className="lb-duel-bars">
              <span className="left"><i style={{ width: pct(s.a, max), background: '#60a5fa' }} /></span>
              <span><i style={{ width: pct(s.b, max), background: rival.color }} /></span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function WeekCompare({ rows }) {
  const max = Math.max(...rows.map((r) => Math.max(r.sec, r.lastSec)));
  const champ = rows.reduce((a, b) => (b.lastSec > a.lastSec ? b : a));
  return (
    <div className="lb-card glass">
      <div className="lb-compare-head">
        <h3>This week vs last week</h3>
        {champ.lastSec > 0 && (
          <span className="lb-champ">
            Last week's winner: <b>{nameOf(champ)}</b> ({fmtDuration(champ.lastSec)})
          </span>
        )}
      </div>
      <div className="lb-legend">
        <span><i className="now" />This week (colored)</span>
        <span><i className="last" />Last week (full)</span>
      </div>
      {rows.map((r) => (
        <div className={`lb-compare-row ${r.is_me ? 'me' : ''}`} key={r.user_id}>
          <strong className="lb-name">{nameOf(r)}</strong>
          <div className="lb-pair">
            <span><i style={{ width: pct(r.sec, max), background: r.color }} /></span>
            <span className="last"><i style={{ width: pct(r.lastSec, max) }} /></span>
          </div>
          <div className="lb-compare-num">
            <b>{fmtDuration(r.sec)}</b>
            <small>{fmtDuration(r.lastSec)}</small>
          </div>
          {r.paceSec === null ? <span /> : <Delta value={r.sec - r.paceSec} />}
        </div>
      ))}
      {rows.some((r) => r.paceSec !== null) && (
        <p className="lb-note">▲▼ compares with the same point last week.</p>
      )}
    </div>
  );
}

// Merges this period's rows with last week's totals (if available)
function prepare(rows, last) {
  const byId = new Map((last ?? []).map((l) => [l.user_id, l]));
  const list = rows.map((r, i) => {
    const l = byId.get(r.user_id);
    return {
      ...r,
      rank: Number(r.rank),
      sec: Number(r.total_sec) || 0,
      color: ACCENTS[i % ACCENTS.length],
      lastSec: Number(l?.total_sec) || 0,
      paceSec: l?.same_point_sec == null ? null : Number(l.same_point_sec),
    };
  });
  const hadLastWeek = list.some((o) => o.lastSec > 0);
  return list.map((r) => ({
    ...r,
    // positive = climbed since last week
    move: hadLastWeek ? 1 + list.filter((o) => o.lastSec > r.lastSec).length - r.rank : null,
  }));
}

export default function Leaderboard() {
  const [period, setPeriod] = useState('week');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [rivalId, setRivalId] = useState(null);

  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    const lastWeek = period === 'week' && api.friendsLastWeek
      ? api.friendsLastWeek().catch((e) => { console.warn('Last week:', e.message); return null; })
      : Promise.resolve(null);
    Promise.all([api.friendsLeaderboard(period), lastWeek])
      .then(([rows, last]) => active && setData({ period, rows: prepare(rows, last), hasLast: !!last }))
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [period]);

  const current = data?.period === period ? data : null;
  const rows = current?.rows ?? [];
  const me = rows.find((r) => r.is_me);
  const myIndex = rows.indexOf(me);
  // Default rival: the person just above you, or just below if you lead
  const rival = me && (rows.find((r) => r.user_id === rivalId && !r.is_me)
    ?? rows[myIndex - 1] ?? rows[myIndex + 1]);
  const top = rows[0]?.sec ?? 0;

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
      {!current && !error && <p className="st-muted">Loading…</p>}
      {current && rows.length === 1 && (
        <p className="st-muted">It's just you so far. Add friends from the Friends page to compete.</p>
      )}

      {rows.length > 0 && (
        <div className="lb-layout" key={period}>
          {me && rows.length > 1 && <Standing rows={rows} me={me} />}

          <div className="lb-columns">
            <div className="lb-card glass">
              <h3>Rankings</h3>
              <ol className="lb-list">
                {rows.map((r) => (
                  <li key={r.user_id}>
                    <button type="button" disabled={r.is_me || !me}
                            className={`lb-row ${MEDALS[r.rank] ?? ''} ${r.is_me ? 'me' : ''} ${rival?.user_id === r.user_id ? 'rival' : ''}`}
                            aria-pressed={rival?.user_id === r.user_id}
                            onClick={() => setRivalId(r.user_id)}>
                      <span className="lb-rank">
                        {r.rank}
                        {r.move !== null && r.move !== 0 && (
                          <small className={r.move > 0 ? 'up' : 'down'}>
                            {r.move > 0 ? '▲' : '▼'}{Math.abs(r.move)}
                          </small>
                        )}
                      </span>
                      <Avatar row={r} />
                      <span className="lb-who">
                        <strong className="lb-name" title={`@${r.username}`}>
                          {nameOf(r)}
                          {Number(r.streak) > 0 && <span className="lb-streak">🔥 {r.streak}</span>}
                        </strong>
                        <span className="lb-bar"><i style={{ width: pct(r.sec, top), background: r.color }} /></span>
                      </span>
                      <span className="lb-score">
                        <b>{fmtDuration(r.sec)}</b>
                        {me && !r.is_me && (
                          <small className={r.sec > me.sec ? 'down' : 'up'}>
                            {Math.abs(r.sec - me.sec) < 60 ? 'tied with you'
                              : `${fmtDuration(Math.abs(r.sec - me.sec))} ${r.sec > me.sec ? 'ahead' : 'behind'}`}
                          </small>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>

            {rival && <HeadToHead me={me} rival={rival} hasLast={current.hasLast} />}
          </div>

          {current.hasLast && <WeekGraph rows={rows} fmt={fmtDuration} />}
          {current.hasLast && <WeekCompare rows={rows} />}
        </div>
      )}
    </section>
  );
}
