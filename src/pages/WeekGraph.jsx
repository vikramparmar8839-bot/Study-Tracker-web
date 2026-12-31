import { Fragment, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { TZ } from '../lib/api';
import './WeekGraph.css';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STYLES = ['Line', 'Heatmap', 'Time of day'];
const STYLE_KEY = 'wg-style';

const sum = (list) => list.reduce((a, b) => a + b, 0);

function savedStyle() {
  try {
    const s = localStorage.getItem(STYLE_KEY);
    return STYLES.includes(s) ? s : 'Line';
  } catch {
    return 'Line';
  }
}

// 14 numbers for one person: 0-6 last week, 7-13 this week
function valuesFor(daily, userId) {
  const values = Array(14).fill(0);
  daily.forEach((d) => {
    if (d.user_id === userId) values[d.day_no] = Number(d.total_sec) || 0;
  });
  return values;
}

function LineChart({ last, now, today, fmt }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(...last, ...now, 3600); // at least a 1 hour scale
  const thisSoFar = now.slice(0, today + 1); // no line for days that haven't happened
  const x = (i) => i * 100 + 50; // centre of each day's column
  const y = (v) => 100 - (v / max) * 100;
  const line = (list) => list.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const dot = (v, i) => ({ left: `${x(i) / 7}%`, top: `${y(v)}%` });
  const hasNow = (i) => i <= today;
  // tooltip sits above the higher of the day's two points, or below it when that point is near the top
  const tipTop = hover === null ? 0 : Math.min(y(last[hover]), hasNow(hover) ? y(now[hover]) : 100);
  const tipClass = hover === null ? '' : `${tipTop < 40 ? 'below' : ''} ${hover === 0 ? 'edge-l' : ''} ${hover === 6 ? 'edge-r' : ''}`;

  return (
    <>
      <div className="wg-plot" onMouseLeave={() => setHover(null)}>
        <span className="wg-scale">{fmt(max)}</span>
        <svg viewBox="0 0 700 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="wg-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 50, 100].map((g) => <line key={g} className="wg-grid" x1="0" x2="700" y1={g} y2={g} />)}
          <path d={`${line(thisSoFar)} L${x(today)},100 L${x(0)},100 Z`} fill="url(#wg-fill)" />
          <path className="wg-line-last" d={line(last)} />
          <path className="wg-line-now" d={line(thisSoFar)} />
        </svg>
        {hover !== null && <i className="wg-guide blue" style={{ left: `${x(hover) / 7}%` }} />}
        {last.map((v, i) => <i key={`l${i}`} className={`wg-dot wg-last ${hover === i ? 'hot' : ''}`} style={dot(v, i)} />)}
        {thisSoFar.map((v, i) => <i key={`n${i}`} className={`wg-dot wg-now ${hover === i ? 'hot' : ''}`} style={dot(v, i)} />)}
        <div className="wg-hits" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
          {DAYS.map((day, i) => (
            <div key={day} className="wg-col" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
          ))}
        </div>
        {hover !== null && (
          <div className={`wg-tip ${tipClass}`} style={{ left: `${x(hover) / 7}%`, top: `${tipTop}%` }} role="status">
            <strong>{DAYS[hover]}</strong>
            <span><i className="wg-last" />Last week <b>{fmt(last[hover])}</b></span>
            <span><i className="wg-now" />This week <b>{hasNow(hover) ? fmt(now[hover]) : '–'}</b></span>
          </div>
        )}
      </div>
      <div className="wg-days">
        {DAYS.map((day, i) => (
          <div
            className={`wg-day ${i === today ? 'today' : ''}`}
            key={day}
            title={`${day}: last week ${fmt(last[i])}, this week ${i > today ? '-' : fmt(now[i])}`}
          >
            <span>{day}</span>
            <small>{i > today ? '–' : fmt(now[i])}</small>
          </div>
        ))}
      </div>
    </>
  );
}

const hourName = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// smooth curve through the points (Catmull-Rom -> cubic bezier), kept inside the chart so it never dips below zero
function smoothPath(pts) {
  if (!pts.length) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const c1y = clamp(p1[1] + (p2[1] - p0[1]) / 6, 0, 100);
    const c2y = clamp(p2[1] - (p3[1] - p1[1]) / 6, 0, 100);
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${c1y} ${p2[0] - (p3[0] - p1[0]) / 6},${c2y} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function TimeOfDay({ hourly, userId, today, fmt }) {
  const [day, setDay] = useState(today);
  const [picked, setPicked] = useState(null);
  const hours = Array(24).fill(0);
  hourly.forEach((d) => {
    if (d.user_id === userId && d.day_no === day) hours[d.hour_no] = Number(d.total_sec) || 0;
  });
  const total = sum(hours);
  const shown = picked ?? hours.indexOf(Math.max(...hours));
  const pickDay = (i) => { setDay(i); setPicked(null); };

  // a full-height point is a full hour, so days compare fairly
  const x = (h) => h * 10 + 5; // centre of each hour's column (viewBox is 240 wide)
  const y = (v) => 100 - clamp(v / 3600, 0, 1) * 100;
  const lastHour = day === today ? new Date().getHours() : 23; // no line for hours that haven't happened
  const pts = hours.slice(0, lastHour + 1).map((v, h) => [x(h), y(v)]);
  const line = smoothPath(pts);
  const area = pts.length ? `${line} L${pts[pts.length - 1][0]},100 L${pts[0][0]},100 Z` : '';
  const pos = ((shown + 0.5) / 24) * 100;

  return (
    <>
      <div className="wg-daytabs" role="group" aria-label="Day">
        {DAYS.map((name, i) => (
          <button key={name} type="button" aria-pressed={day === i} disabled={i > today} onClick={() => pickDay(i)}>
            {name}
          </button>
        ))}
      </div>
      <p className="wg-peak">
        {total ? (
          <>
            Total <b>{fmt(total)}</b> · {hourName(shown)} – {hourName(shown + 1)}: <b>{fmt(hours[shown])}</b>
          </>
        ) : `No study on ${DAYS[day]}${day === today ? ' yet' : ''}.`}
      </p>
      <div className="wg-plot wg-tod" onMouseLeave={() => setPicked(null)}>
        <svg viewBox="0 0 240 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="wg-tod-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5fd0c5" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#5fd0c5" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 50, 100].map((g) => <line key={g} className="wg-grid" x1="0" x2="240" y1={g} y2={g} />)}
          {area && <path d={area} fill="url(#wg-tod-fill)" />}
          {line && <path className="wg-line-tod" d={line} />}
        </svg>
        {shown <= lastHour && (
          <>
            <i className="wg-guide" style={{ left: `${pos}%` }} />
            <i className="wg-dot wg-tod-dot" style={{ left: `${pos}%`, top: `${y(hours[shown])}%` }} />
          </>
        )}
        <div className="wg-hits">
          {hours.map((v, h) => (
            <button
              key={h}
              type="button"
              className="wg-hit"
              aria-label={`${hourName(h)}: ${fmt(v)}`}
              onMouseEnter={() => setPicked(h)}
              onFocus={() => setPicked(h)}
              onClick={() => setPicked(h)}
            />
          ))}
        </div>
      </div>
      <div className="wg-hour-axis">
        {[0, 6, 12, 18].map((h) => <span key={h}>{hourName(h)}</span>)}
      </div>
      <p className="wg-note">The top of the chart means the whole hour was spent studying.</p>
    </>
  );
}

function Heatmap({ rows, daily, today, fmt }) {
  const people = rows.map((r) => ({ ...r, values: valuesFor(daily, r.user_id) }));
  const max = Math.max(...people.flatMap((p) => p.values.slice(7)), 3600);

  return (
    <>
      <div className="wg-heat">
        <span />
        {DAYS.map((day, i) => <span key={day} className={`wg-heat-day ${i === today ? 'today' : ''}`}>{day}</span>)}
        <span className="wg-heat-day">Total</span>
        {people.map((p) => {
          const name = p.is_me ? 'You' : p.display_name;
          return (
            <Fragment key={p.user_id}>
              <span className={`wg-heat-name ${p.is_me ? 'me' : ''}`} title={name}>{name}</span>
              {DAYS.map((day, i) => {
                const future = i > today;
                const v = future ? 0 : p.values[7 + i];
                const strength = v / max;
                return (
                  <span
                    key={day}
                    className={`wg-cell ${future ? 'future' : ''}`}
                    style={v > 0 ? {
                      background: `rgba(var(--accent-rgb), ${strength})`,
                      borderColor: `rgba(var(--accent-rgb), ${0.3 + 0.6 * strength})`,
                    } : undefined}
                    title={`${name}, ${day}: ${future ? 'not yet' : fmt(v)} (last week ${fmt(p.values[i])})`}
                  >
                    {v > 0 ? fmt(v) : ''}
                  </span>
                );
              })}
              <b className="wg-heat-total">{fmt(sum(p.values.slice(7)))}</b>
            </Fragment>
          );
        })}
      </div>
      <p className="wg-note">This week. Brighter squares mean more study.</p>
    </>
  );
}

export default function WeekGraph({ rows, fmt }) {
  const [daily, setDaily] = useState(null);
  const [error, setError] = useState('');
  const [hourly, setHourly] = useState(null);
  const [hourlyError, setHourlyError] = useState('');
  const [pickedId, setPickedId] = useState('');
  const [style, setStyle] = useState(savedStyle);

  const pickStyle = (s) => {
    setStyle(s);
    try { localStorage.setItem(STYLE_KEY, s); } catch { /* storage blocked */ }
  };

  useEffect(() => {
    let active = true;
    supabase.rpc('friends_daily_compare', { p_tz: TZ }).then(({ data, error: err }) => {
      if (!active) return;
      if (err) setError(err.message);
      else setDaily(data ?? []);
    });
    supabase.rpc('friends_time_of_day', { p_tz: TZ }).then(({ data, error: err }) => {
      if (!active) return;
      if (err) setHourlyError(err.message);
      else setHourly(data ?? []);
    });
    return () => { active = false; };
  }, []);

  const person = rows.find((r) => r.user_id === pickedId) ?? rows.find((r) => r.is_me) ?? rows[0];
  const values = valuesFor(daily ?? [], person.user_id);
  const last = values.slice(0, 7);
  const now = values.slice(7);
  const today = (new Date().getDay() + 6) % 7; // Monday = 0
  return (
    <div className="lb-card glass">
      <div className="wg-head">
        <h3>Day by day</h3>
        {style !== 'Heatmap' && <select
          className="wg-select"
          aria-label="Whose study time to show"
          value={person.user_id}
          onChange={(e) => setPickedId(e.target.value)}
        >
          {rows.map((r) => (
            <option key={r.user_id} value={r.user_id}>{r.is_me ? 'You' : r.display_name}</option>
          ))}
        </select>}
      </div>

      <div className="wg-tabs" role="group" aria-label="Graph style">
        {STYLES.map((s) => (
          <button key={s} type="button" aria-pressed={style === s} onClick={() => pickStyle(s)}>{s}</button>
        ))}
      </div>

      {style !== 'Time of day' && (
        <>
          {error && <p className="st-error">{error}</p>}
          {!daily && !error && <p className="st-muted">Loading…</p>}
        </>
      )}

      {daily && style === 'Line' && (
        <>
          <div className="wg-legend">
            <span><i className="wg-last" />Last week: <b>{fmt(sum(last))}</b></span>
            <span><i className="wg-now" />This week: <b>{fmt(sum(now))}</b></span>
          </div>
          <LineChart last={last} now={now} today={today} fmt={fmt} />
        </>
      )}
      {daily && style === 'Heatmap' && <Heatmap rows={rows} daily={daily} today={today} fmt={fmt} />}

      {style === 'Time of day' && (
        <>
          {hourlyError && <p className="st-error">{hourlyError}</p>}
          {!hourly && !hourlyError && <p className="st-muted">Loading…</p>}
          {hourly && <TimeOfDay key={person.user_id} hourly={hourly} userId={person.user_id} today={today} fmt={fmt} />}
        </>
      )}
    </div>
  );
}
