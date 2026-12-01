import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, GraduationCap, Trash2, X } from "lucide-react";
import { daysBetween, fmt, keyToDate } from "./calendarUtils";

function GoalRing({ pct }) {
  const r = 30;
  const length = 2 * Math.PI * r;
  return (
    <svg className="sc-ring" viewBox="0 0 76 76" role="img" aria-label={`${pct}% of daily goal`}>
      <circle cx="38" cy="38" r={r} className="track" />
      <circle
        cx="38"
        cy="38"
        r={r}
        className={pct >= 100 ? "value done" : "value"}
        strokeDasharray={length}
        strokeDashoffset={length * (1 - Math.min(pct, 100) / 100)}
        transform="rotate(-90 38 38)"
      />
      <text x="38" y="43" textAnchor="middle">
        {pct}%
      </text>
    </svg>
  );
}

function PlanForm({ subjects, onAdd }) {
  const [type, setType] = useState("study");
  const [title, setTitle] = useState("");
  const [minutes, setMinutes] = useState("60");

  function submit(e) {
    e.preventDefault();
    const name = title.trim();
    if (!name) return;
    onAdd({
      type,
      title: name,
      minutes: type === "study" ? Math.max(0, Math.round(Number(minutes) || 0)) : 0,
    });
    setTitle("");
  }

  return (
    <form className="sc-plan-form" onSubmit={submit}>
      <div className="sc-segment" role="group" aria-label="Plan type">
        {[["study", "Study"], ["exam", "Exam"]].map(([value, label]) => (
          <button
            type="button"
            key={value}
            aria-pressed={type === value}
            onClick={() => setType(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="sc-plan-inputs">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={type === "exam" ? "Exam name" : "Subject or topic"}
          aria-label={type === "exam" ? "Exam name" : "Subject or topic"}
          list="sc-subjects"
          maxLength={60}
        />
        {type === "study" && (
          <input
            type="number"
            className="sc-minutes"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            min="5"
            max="1440"
            step="5"
            aria-label="Planned minutes"
            title="Planned minutes"
          />
        )}
        <button type="submit" className="sc-btn primary" disabled={!title.trim()}>
          Add
        </button>
      </div>
      <datalist id="sc-subjects">
        {subjects.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </form>
  );
}

export default function DayDetails({
  dateKey, todayKey, entry, status, goalMinutes, filter, colorOf, subjects,
  plans, saveFailed, onAdd, onToggle, onRemove, onStep, onClose,
}) {
  const date = keyToDate(dateKey);
  const diff = daysBetween(todayKey, dateKey);
  const future = diff > 0;
  const relative =
    diff === 0 ? "Today" : diff === -1 ? "Yesterday" : diff === 1 ? "Tomorrow"
    : diff > 0 ? `In ${diff} days` : `${-diff} days ago`;

  const sec = entry?.sec || 0;
  const pct = Math.round((Math.floor(sec / 60) / goalMinutes) * 100);
  const left = goalMinutes * 60 - sec;
  const list = Object.entries(entry?.subjects || {})
    .map(([name, v]) => [name, Number(v)])
    .sort((a, b) => b[1] - a[1]);
  const plannedMin = plans.reduce((sum, p) => sum + (p.type === "study" ? p.minutes : 0), 0);

  return (
    <>
      <div className="sc-detail-head">
        <div>
          <small>{relative}</small>
          <h3>
            {date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
          </h3>
        </div>
        <div className="sc-detail-nav">
          <button type="button" className="sc-icon-btn" onClick={() => onStep(-1)} aria-label="Previous day">
            <ChevronLeft size={16} />
          </button>
          <button type="button" className="sc-icon-btn" onClick={() => onStep(1)} aria-label="Next day">
            <ChevronRight size={16} />
          </button>
          <button type="button" className="sc-icon-btn sc-close" onClick={onClose} aria-label="Close details">
            <X size={16} />
          </button>
        </div>
      </div>

      {!future && status === "loading" && <p className="sc-muted">Loading...</p>}
      {!future && status === "error" && !entry && (
        <p className="sc-muted">Study time for this day couldn't be loaded.</p>
      )}

      {!future && (status === "ready" || entry) && (
        <>
          <div className="sc-hero">
            <div>
              <strong>{fmt(sec)}</strong>
              <span className="sc-muted">
                {left <= 0 ? "Goal reached" : `${fmt(Math.ceil(left / 60) * 60)} to goal`}
              </span>
            </div>
            <GoalRing pct={pct} />
          </div>

          {list.length > 0 ? (
            <>
              <div className="sc-stack" aria-hidden="true">
                {list.map(([name, v]) => (
                  <span
                    key={name}
                    className={filter && filter !== name ? "dim" : ""}
                    style={{ flexGrow: v, background: colorOf(name) }}
                  />
                ))}
              </div>
              <ul className="sc-subject-list">
                {list.map(([name, v]) => (
                  <li key={name} className={filter && filter !== name ? "dim" : ""}>
                    <i style={{ background: colorOf(name) }} />
                    <span>{name}</span>
                    <b>{fmt(v)}</b>
                    <em>{sec ? Math.round((v / sec) * 100) : 0}%</em>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            sec === 0 && <p className="sc-muted">No study logged this day.</p>
          )}
        </>
      )}

      <div className="sc-plans">
        <div className="sc-plans-head">
          <h4>Plan</h4>
          {plannedMin > 0 && <span className="sc-muted">{fmt(plannedMin * 60)} planned</span>}
        </div>

        {plans.length === 0 && (
          <p className="sc-muted">
            {diff < 0 ? "Nothing was planned." : "Nothing planned yet."}
          </p>
        )}

        <ul>
          {plans.map((p) => (
            <li key={p.id} className={`${p.type} ${p.done ? "done" : ""}`}>
              <button
                type="button"
                className="sc-check"
                aria-pressed={p.done}
                aria-label={`Mark ${p.title} ${p.done ? "not done" : "done"}`}
                onClick={() => onToggle(p.id)}
              >
                {p.done && <Check size={13} />}
              </button>
              {p.type === "exam" && <GraduationCap size={16} aria-label="Exam" />}
              <span>{p.title}</span>
              {p.minutes > 0 && <em>{fmt(p.minutes * 60)}</em>}
              <button
                type="button"
                className="sc-delete"
                aria-label={`Delete ${p.title}`}
                onClick={() => onRemove(p.id)}
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>

        {diff >= 0 && <PlanForm subjects={subjects} onAdd={onAdd} />}
        {saveFailed && (
          <p className="sc-warn" role="alert">
            Your browser blocked saving. Plans will be lost when you leave this page.
          </p>
        )}
      </div>
    </>
  );
}
