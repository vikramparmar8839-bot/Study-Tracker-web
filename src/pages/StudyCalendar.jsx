import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getMonthStats, SESSION_SAVED_EVENT } from "../lib/api";
import { getLocalDateKey } from "../utils";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SUBJECT_COLORS = [
  "var(--accent)",
  "var(--green)",
  "var(--amber)",
  "var(--red)",
  "var(--accent-light)",
  "var(--faint)",
];

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

function fmt(sec) {
  const min = Math.floor(sec / 60);
  if (min < 1) return sec > 0 ? "<1m" : "0m";
  const h = Math.floor(min / 60);
  const mm = min % 60;
  if (!h) return `${mm}m`;
  return mm ? `${h}h ${mm}m` : `${h}h`;
}

// Same rule as the weekly chart: level 4 = daily goal reached
function levelFor(minutes, goalMinutes) {
  if (minutes <= 0) return 0;
  const ratio = minutes / goalMinutes;
  return ratio >= 1 ? 4 : ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
}

export default function StudyCalendar({ settings }) {
  const goalMinutes = Math.max(1, Number(settings?.dailyStudyGoal) || 180);
  const todayKey = getLocalDateKey();
  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth();

  const [view, setView] = useState({ y: curY, m: curM });
  const [days, setDays] = useState({});
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [selected, setSelected] = useState(todayKey);

  const cache = useRef(new Map()); // past months never change, so keep them
  const requestId = useRef(0);
  const viewRef = useRef(view);
  viewRef.current = view;

  const load = useCallback(async (y, m, force = false) => {
    const id = `${y}-${m}`;
    const isCurrentMonth = y === new Date().getFullYear() && m === new Date().getMonth();

    if (!force && !isCurrentMonth && cache.current.has(id)) {
      requestId.current += 1;
      setDays(cache.current.get(id));
      setStatus("ready");
      return;
    }

    const req = ++requestId.current;
    setStatus("loading");
    try {
      const data = await getMonthStats(y, m + 1);
      if (req !== requestId.current) return;
      if (!isCurrentMonth) cache.current.set(id, data);
      setDays(data);
      setStatus("ready");
    } catch (error) {
      if (req !== requestId.current) return;
      console.error(error);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load(view.y, view.m);
  }, [view, load]);

  // a session was just saved (or an offline one synced): refresh from the server
  useEffect(() => {
    const onSaved = () => {
      cache.current.clear();
      load(viewRef.current.y, viewRef.current.m, true);
    };
    window.addEventListener(SESSION_SAVED_EVENT, onSaved);
    return () => window.removeEventListener(SESSION_SAVED_EVENT, onSaved);
  }, [load]);

  const isCurrentView = view.y === curY && view.m === curM;

  function goTo(y, m) {
    setView({ y, m });
    setSelected(y === curY && m === curM ? todayKey : null);
  }
  function step(dir) {
    const d = new Date(view.y, view.m + dir, 1);
    if (d.getFullYear() > curY || (d.getFullYear() === curY && d.getMonth() > curM)) return;
    goTo(d.getFullYear(), d.getMonth());
  }

  const month = useMemo(() => {
    const dim = new Date(view.y, view.m + 1, 0).getDate();
    const offset = (new Date(view.y, view.m, 1).getDay() + 6) % 7; // Monday first

    const cells = [];
    let totalSec = 0;
    let activeDays = 0;
    let elapsedDays = 0;
    let best = { sec: 0, day: 0 };
    const subjectTotals = {};

    for (let d = 1; d <= dim; d++) {
      const key = keyOf(view.y, view.m, d);
      const future = key > todayKey;
      const entry = days[key];
      const sec = entry?.sec || 0;
      if (!future) elapsedDays += 1;
      if (sec > 0) {
        totalSec += sec;
        if (Math.floor(sec / 60) > 0) activeDays += 1;
        if (sec > best.sec) best = { sec, day: d };
        Object.entries(entry.subjects || {}).forEach(([name, v]) => {
          subjectTotals[name] = (subjectTotals[name] || 0) + Number(v);
        });
      }
      cells.push({
        key,
        day: d,
        sec,
        future,
        isToday: key === todayKey,
        level: future ? 0 : levelFor(Math.floor(sec / 60), goalMinutes),
      });
    }

    const subjectList = Object.entries(subjectTotals).sort((a, b) => b[1] - a[1]);
    const colorOf = {};
    subjectList.forEach(([name], i) => {
      colorOf[name] = SUBJECT_COLORS[i % SUBJECT_COLORS.length];
    });

    return { offset, cells, totalSec, activeDays, elapsedDays, best, subjectList, colorOf };
  }, [days, view, todayKey, goalMinutes]);

  const selectedCell = month.cells.find((c) => c.key === selected) || null;
  const selectedEntry = selectedCell ? days[selectedCell.key] : null;
  const selectedDate = selectedCell
    ? new Date(view.y, view.m, selectedCell.day).toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    : "";
  const selectedPct = selectedCell
    ? Math.min(100, Math.round((Math.floor(selectedCell.sec / 60) / goalMinutes) * 100))
    : 0;
  const selectedSubjects = selectedEntry
    ? Object.entries(selectedEntry.subjects || {}).sort((a, b) => b[1] - a[1])
    : [];

  return (
    <div className="cal-page">
      <div className="cal-top">
        <div className="cal-title">
          <small>Study calendar</small>
          <h2>
            {MONTHS[view.m]} {view.y}
          </h2>
        </div>
        <div className="cal-nav">
          {!isCurrentView && (
            <button type="button" className="cal-today-btn" onClick={() => goTo(curY, curM)}>
              Today
            </button>
          )}
          <button
            type="button"
            className="cal-icon-btn"
            onClick={() => step(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className={`cal-icon-btn ${isCurrentView ? "off" : ""}`}
            onClick={() => step(1)}
            aria-label="Next month"
            aria-disabled={isCurrentView}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="cal-metrics">
        <div className="cal-metric">
          <span>Month total</span>
          <strong>{fmt(month.totalSec)}</strong>
        </div>
        <div className="cal-metric">
          <span>Active days</span>
          <strong>
            {month.activeDays}
            <em> / {month.elapsedDays}</em>
          </strong>
        </div>
        <div className="cal-metric">
          <span>Best day</span>
          <strong>
            {month.best.sec ? fmt(month.best.sec) : "-"}
            {month.best.day ? (
              <em>
                {" "}
                {MONTHS[view.m].slice(0, 3)} {month.best.day}
              </em>
            ) : null}
          </strong>
        </div>
      </div>

      <div className="panel cal-panel">
        <div className="cal-grid cal-dow-row">
          {WEEKDAYS.map((w) => (
            <div key={w} className="cal-dow">
              {w}
            </div>
          ))}
        </div>

        <div className={`cal-grid cal-days ${status === "loading" ? "is-loading" : ""}`}>
          {Array.from({ length: month.offset }).map((_, i) => (
            <div key={`gap-${i}`} className="cal-gap" />
          ))}
          {month.cells.map((c) => (
            <button
              type="button"
              key={c.key}
              className={[
                "cal-cell",
                `level-${c.level}`,
                c.future ? "future" : "",
                c.isToday ? "today" : "",
                c.key === selected ? "selected" : "",
              ].join(" ")}
              onClick={() => !c.future && setSelected(c.key)}
              aria-label={`${c.day} ${MONTHS[view.m]}: ${c.sec ? fmt(c.sec) : "no study"}`}
              aria-pressed={c.key === selected}
              tabIndex={c.future ? -1 : 0}
            >
              <span className="cal-num">{c.day}</span>
              <span className="cal-time">{c.sec && !c.future ? fmt(c.sec) : ""}</span>
            </button>
          ))}
        </div>

        {status === "error" && (
          <div className="cal-error">
            Couldn't load this month.{" "}
            <button type="button" className="view-button" onClick={() => load(view.y, view.m, true)}>
              Try again
            </button>
          </div>
        )}

        <div className="cal-legend">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <i key={l} className={`cal-swatch level-${l}`} />
          ))}
          <span>Goal reached ({fmt(goalMinutes * 60)})</span>
        </div>
      </div>

      <div className="panel cal-detail">
        {!selectedCell ? (
          <p className="cal-muted">Select a day to see its breakdown.</p>
        ) : (
          <>
            <div className="cal-detail-head">
              <h3>{selectedDate}</h3>
              <span className="cal-muted">
                {selectedCell.sec ? `${fmt(selectedCell.sec)} · ${selectedPct}% of goal` : ""}
              </span>
            </div>
            {selectedCell.sec ? (
              <>
                <div className="cal-bar big">
                  <span style={{ width: `${selectedPct}%` }} />
                </div>
                {selectedSubjects.map(([name, v]) => (
                  <div key={name} className="cal-subject-row">
                    <span className="cal-muted">{name}</span>
                    <div className="cal-bar">
                      <span
                        style={{
                          width: `${Math.round((Number(v) / selectedCell.sec) * 100)}%`,
                          background: month.colorOf[name],
                        }}
                      />
                    </div>
                    <span>{fmt(Number(v))}</span>
                  </div>
                ))}
              </>
            ) : (
              <p className="cal-muted">No study logged this day.</p>
            )}
          </>
        )}

        {month.subjectList.length > 0 && (
          <div className="cal-subject-chips">
            {month.subjectList.map(([name, v]) => (
              <span key={name} className="cal-chip">
                <i style={{ background: month.colorOf[name] }} />
                {name} <b>{fmt(v)}</b>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
