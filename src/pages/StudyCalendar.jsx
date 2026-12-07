import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, GraduationCap } from "lucide-react";
import { getMonthStats, SESSION_SAVED_EVENT } from "../lib/api";
import { getLocalDateKey } from "../utils";
import {
  MIN_YEAR, MONTHS, WEEKDAYS,
  addDays, addMonths, dateToKey, daysBetween, fmt, keyOf, keyToDate, levelFor,
} from "./calendarUtils";
import { usePlans, useSubjectColors } from "./calendarStorage";
import MonthPicker from "./MonthPicker";
import DayDetails from "./DayDetails";
import "./StudyCalendar.css";
import "./StudyCalendar.plans.css";

const SWIPE_DISTANCE = 50;
const NO_DAYS = {};

export default function StudyCalendar({ settings }) {
  const goalMinutes = Math.max(1, Number(settings?.dailyStudyGoal) || 180);
  const todayKey = getLocalDateKey();
  const today = keyToDate(todayKey);
  const curY = today.getFullYear();
  const curM = today.getMonth();
  const maxYear = curY + 2;

  const [view, setView] = useState({ y: curY, m: curM });
  const [data, setData] = useState({ id: "", days: null, status: "loading" });
  const [selected, setSelected] = useState(todayKey);
  const [filter, setFilter] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const cache = useRef(new Map()); // past months rarely change, so keep them
  const requestId = useRef(0);
  const viewRef = useRef(view);
  viewRef.current = view;
  const gridRef = useRef(null);
  const focusPending = useRef(false);
  const touch = useRef(null);

  const { plans, addPlan, togglePlan, removePlan, saveFailed } = usePlans();

  const load = useCallback(async (y, m, force = false) => {
    const id = `${y}-${m}`;
    const now = keyToDate(getLocalDateKey());
    const order = y * 12 + m - (now.getFullYear() * 12 + now.getMonth());
    const req = ++requestId.current;

    // future months have no study time yet, only plans
    if (order > 0) {
      setData({ id, days: {}, status: "ready" });
      return;
    }
    if (!force && order < 0 && cache.current.has(id)) {
      setData({ id, days: cache.current.get(id), status: "ready" });
      return;
    }

    // keep showing this month's data while it refreshes
    setData((prev) =>
      prev.id === id && prev.days ? prev : { id, days: null, status: "loading" }
    );
    try {
      const days = await getMonthStats(y, m + 1);
      if (req !== requestId.current) return;
      if (order < 0) cache.current.set(id, days);
      setData({ id, days, status: "ready" });
    } catch (error) {
      if (req !== requestId.current) return;
      console.error(error);
      setData((prev) => ({ id, days: prev.id === id ? prev.days : null, status: "error" }));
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

  useEffect(() => {
    if (!sheetOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setSheetOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const viewId = `${view.y}-${view.m}`;
  const status = data.id === viewId ? data.status : "loading";
  const days = (data.id === viewId && data.days) || NO_DAYS;
  const hasData = data.id === viewId && data.days !== null;
  const isCurrentView = view.y === curY && view.m === curM;

  const monthSubjectNames = Object.values(days).flatMap((d) => Object.keys(d.subjects || {}));
  const { colorOf, knownSubjects } = useSubjectColors(monthSubjectNames);

  const month = useMemo(() => {
    const dim = new Date(view.y, view.m + 1, 0).getDate();
    const offset = (new Date(view.y, view.m, 1).getDay() + 6) % 7; // Monday first

    const cells = [];
    const totals = {};
    let totalSec = 0;
    let activeDays = 0;
    let goalDays = 0;
    let elapsedDays = 0;
    let lastStudied = null;
    let best = { sec: 0, day: 0 };

    for (let d = 1; d <= dim; d++) {
      const key = keyOf(view.y, view.m, d);
      const future = key > todayKey;
      const entry = future ? null : days[key];
      const daySec = entry?.sec || 0;
      const sec = filter ? Number(entry?.subjects?.[filter]) || 0 : daySec;
      const subjects = Object.entries(entry?.subjects || {})
        .filter(([, v]) => Number(v) > 0)
        .sort((a, b) => b[1] - a[1]);

      subjects.forEach(([name, v]) => {
        totals[name] = (totals[name] || 0) + Number(v);
      });
      if (!future) elapsedDays += 1;
      if (daySec > 0) lastStudied = key;
      if (sec > 0) {
        totalSec += sec;
        activeDays += 1;
        if (sec > best.sec) best = { sec, day: d };
      }
      const goalMet = Math.floor(daySec / 60) >= goalMinutes;
      if (goalMet) goalDays += 1;

      cells.push({
        key,
        day: d,
        sec,
        future,
        isToday: key === todayKey,
        level: levelFor(sec, goalMinutes),
        goalMet: !filter && goalMet,
        subjects: subjects.map(([name]) => name).filter((n) => !filter || n === filter),
      });
    }

    const subjectList = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    return {
      offset, cells, totalSec, activeDays, goalDays, elapsedDays, best, subjectList, lastStudied,
    };
  }, [days, view, todayKey, goalMinutes, filter]);

  // chosen day, otherwise today, otherwise the last studied day of the month
  const inView = (key) => key?.startsWith(keyOf(view.y, view.m, 1).slice(0, 8));
  const activeKey = inView(selected)
    ? selected
    : isCurrentView
      ? todayKey
      : month.lastStudied || keyOf(view.y, view.m, 1);

  const nextExam = useMemo(() => {
    const key = Object.keys(plans)
      .filter((k) => k >= todayKey && plans[k].some((p) => p.type === "exam" && !p.done))
      .sort()[0];
    if (!key) return null;
    const exam = plans[key].find((p) => p.type === "exam" && !p.done);
    return { key, title: exam.title, inDays: daysBetween(todayKey, key) };
  }, [plans, todayKey]);

  const inRange = (y) => y >= MIN_YEAR && y <= maxYear;

  function goTo(y, m) {
    if (!inRange(y)) return;
    setView({ y, m });
    setSelected(y === curY && m === curM ? todayKey : null);
    setSheetOpen(false);
  }
  function step(dir) {
    const d = new Date(view.y, view.m + dir, 1);
    goTo(d.getFullYear(), d.getMonth());
  }
  function selectDate(date) {
    if (!inRange(date.getFullYear())) return false;
    if (date.getFullYear() !== view.y || date.getMonth() !== view.m) {
      setView({ y: date.getFullYear(), m: date.getMonth() });
    }
    setSelected(dateToKey(date));
    return true;
  }

  // move keyboard focus after the new day has rendered
  useEffect(() => {
    if (!focusPending.current) return;
    focusPending.current = false;
    gridRef.current?.querySelector(`[data-key="${activeKey}"]`)?.focus();
  });

  function onGridKey(e) {
    const key = e.target.dataset?.key;
    if (!key || e.altKey || e.ctrlKey || e.metaKey) return;
    const date = keyToDate(key);
    const weekday = (date.getDay() + 6) % 7;
    let next;
    if (e.key === "ArrowLeft") next = addDays(date, -1);
    else if (e.key === "ArrowRight") next = addDays(date, 1);
    else if (e.key === "ArrowUp") next = addDays(date, -7);
    else if (e.key === "ArrowDown") next = addDays(date, 7);
    else if (e.key === "Home") next = addDays(date, -weekday);
    else if (e.key === "End") next = addDays(date, 6 - weekday);
    else if (e.key === "PageUp") next = addMonths(date, e.shiftKey ? -12 : -1);
    else if (e.key === "PageDown") next = addMonths(date, e.shiftKey ? 12 : 1);
    else if (e.key === "t" || e.key === "T") next = today;
    else return;
    e.preventDefault();
    if (selectDate(next)) focusPending.current = true;
  }

  function onTouchStart(e) {
    touch.current =
      e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }
  function onTouchEnd(e) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    step(dx < 0 ? 1 : -1);
  }

  const show = (value) => (hasData ? value : "-");
  const chips = [...month.subjectList];
  if (filter && !chips.some(([name]) => name === filter)) chips.push([filter, 0]);

  return (
    <div className="sc-page">
      <header className="sc-top">
        <div>
          <small>Study calendar</small>
          <MonthPicker view={view} curY={curY} curM={curM} maxYear={maxYear} onPick={goTo} />
        </div>
        <div className="sc-nav">
          {!isCurrentView && (
            <button type="button" className="sc-btn" onClick={() => goTo(curY, curM)}>
              Today
            </button>
          )}
          <button
            type="button"
            className="sc-icon-btn"
            onClick={() => step(-1)}
            disabled={view.y === MIN_YEAR && view.m === 0}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="sc-icon-btn"
            onClick={() => step(1)}
            disabled={view.y === maxYear && view.m === 11}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      {nextExam && (
        <button
          type="button"
          className="sc-exam-banner"
          onClick={() => {
            if (selectDate(keyToDate(nextExam.key))) setSheetOpen(true);
          }}
        >
          <GraduationCap size={18} />
          <span>{nextExam.title}</span>
          <b>
            {nextExam.inDays === 0 ? "Today" : nextExam.inDays === 1 ? "Tomorrow" : `In ${nextExam.inDays} days`}
          </b>
        </button>
      )}

      <div className="sc-metrics">
        <div className="panel sc-metric">
          <span>{filter ? `${filter} total` : "Month total"}</span>
          <strong>{show(fmt(month.totalSec))}</strong>
        </div>
        <div className="panel sc-metric">
          <span>Active days</span>
          <strong>
            {show(month.activeDays)}
            <em> / {month.elapsedDays}</em>
          </strong>
        </div>
        <div className="panel sc-metric">
          <span>Goal days</span>
          <strong>{show(month.goalDays)}</strong>
        </div>
        <div className="panel sc-metric">
          <span>Best day</span>
          <strong>
            {show(month.best.sec ? fmt(month.best.sec) : "-")}
            {hasData && month.best.day > 0 && (
              <em>
                {" "}
                {MONTHS[view.m].slice(0, 3)} {month.best.day}
              </em>
            )}
          </strong>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="sc-filters" role="group" aria-label="Filter by subject">
          <button type="button" aria-pressed={!filter} onClick={() => setFilter(null)}>
            All subjects
          </button>
          {chips.map(([name, v]) => (
            <button
              type="button"
              key={name}
              aria-pressed={filter === name}
              onClick={() => setFilter(filter === name ? null : name)}
            >
              <i style={{ background: colorOf(name) }} />
              {name} <b>{fmt(v)}</b>
            </button>
          ))}
        </div>
      )}

      <div className="sc-layout">
        <section
          className="panel sc-calendar"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onTouchCancel={() => (touch.current = null)}
        >
          <div className="sc-grid sc-weekdays" aria-hidden="true">
            {WEEKDAYS.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>

          <div
            ref={gridRef}
            className={`sc-grid ${status === "loading" ? "is-loading" : ""}`}
            role="group"
            aria-label={`${MONTHS[view.m]} ${view.y}. Use arrow keys to move between days.`}
            aria-busy={status === "loading"}
            onKeyDown={onGridKey}
          >
            {Array.from({ length: month.offset }).map((_, i) => (
              <div key={`gap-${i}`} />
            ))}
            {month.cells.map((c) => {
              const dayPlans = plans[c.key] || [];
              const hasExam = dayPlans.some((p) => p.type === "exam");
              const examTitle = dayPlans
                .filter((p) => p.type === "exam")
                .map((p) => p.title)
                .join(", ");
              // unfinished plans first, so they aren't hidden behind finished ones
              const studyPlans = dayPlans
                .filter((p) => p.type === "study")
                .sort((a, b) => Number(!!a.done) - Number(!!b.done));
              const maxShown = 2;
              const hiddenPlans = studyPlans.length - maxShown;
              const label = [
                `${c.day} ${MONTHS[view.m]}`,
                c.future ? "" : !hasData ? "study time not loaded" : c.sec ? fmt(c.sec) : "no study",
                c.goalMet ? "goal reached" : "",
                ...dayPlans.map((p) => `${p.type === "exam" ? "exam" : "plan"}: ${p.title}`),
              ].filter(Boolean).join(", ");

              return (
                <button
                  type="button"
                  key={c.key}
                  data-key={c.key}
                  className={[
                    "sc-cell",
                    `level-${c.level}`,
                    c.future ? "future" : "",
                    c.isToday ? "today" : "",
                    c.key === activeKey ? "selected" : "",
                    hasExam ? "exam" : "",
                  ].join(" ")}
                  onClick={() => {
                    setSelected(c.key);
                    setSheetOpen(true);
                  }}
                  aria-label={label}
                  aria-pressed={c.key === activeKey}
                  aria-current={c.isToday ? "date" : undefined}
                  tabIndex={c.key === activeKey ? 0 : -1}
                >
                  <span className="sc-cell-top">
                    <span className="sc-num">{c.day}</span>
                    {hasExam ? (
                      <GraduationCap className="sc-exam-icon" size={13} />
                    ) : (
                      c.goalMet && <Check className="sc-goal-icon" size={13} />
                    )}
                  </span>
                  {hasExam && (
                    <span className="sc-exam-name" title={examTitle}>
                      {examTitle}
                    </span>
                  )}
                  {studyPlans.length > 0 && (
                    <span className="sc-tile-plans">
                      {studyPlans.slice(0, maxShown).map((p) => (
                        <span
                          key={p.id}
                          className={`sc-tile-plan ${p.done ? "done" : ""}`}
                          style={{ "--c": colorOf(p.title) }}
                          title={p.title}
                        >
                          {p.title}
                        </span>
                      ))}
                      {hiddenPlans > 0 && <span className="sc-tile-more">+{hiddenPlans} more</span>}
                    </span>
                  )}
                  <span className="sc-time">{c.sec ? fmt(c.sec) : ""}</span>
                  {c.sec > 0 && (
                    <span className="sc-progress" aria-hidden="true">
                      <span style={{ width: `${Math.min(100, (c.sec / (goalMinutes * 60)) * 100)}%` }} />
                    </span>
                  )}
                  <span className="sc-dots">
                    {c.subjects.slice(0, 3).map((name) => (
                      <i key={name} style={{ background: colorOf(name) }} />
                    ))}
                    {studyPlans.some((p) => !p.done) && <i className="planned sc-tile-dot" />}
                  </span>
                </button>
              );
            })}
          </div>

          {status === "error" && (
            <div className="sc-error" role="alert">
              Couldn't load this month.{" "}
              <button type="button" className="view-button" onClick={() => load(view.y, view.m, true)}>
                Try again
              </button>
            </div>
          )}

          <div className="sc-legend">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((l) => (
              <i key={l} className={`level-${l}`} />
            ))}
            <span>
              {fmt(goalMinutes * 60)}
              {filter ? ` of ${filter}` : " goal"}
            </span>
            <span className="sc-legend-plan">
              <i className="planned" /> Planned
            </span>
          </div>
        </section>

        {sheetOpen && <div className="sc-backdrop" onClick={() => setSheetOpen(false)} />}
        <aside
          className={`panel sc-detail ${sheetOpen ? "open" : ""}`}
          aria-label="Day details"
        >
          <DayDetails
            key={activeKey}
            dateKey={activeKey}
            todayKey={todayKey}
            entry={days[activeKey]}
            status={status}
            goalMinutes={goalMinutes}
            filter={filter}
            colorOf={colorOf}
            subjects={knownSubjects}
            plans={plans[activeKey] || []}
            saveFailed={saveFailed}
            onAdd={(plan) => addPlan(activeKey, plan)}
            onToggle={(id) => togglePlan(activeKey, id)}
            onRemove={(id) => removePlan(activeKey, id)}
            onStep={(dir) => selectDate(addDays(keyToDate(activeKey), dir))}
            onClose={() => setSheetOpen(false)}
          />
        </aside>
      </div>
    </div>
  );
}
