import { useEffect, useRef, useState } from "react";
import { getWeeklyRecap } from "../lib/api";
import { formatStudyTime } from "../utils";
import "./recap.css";

const SEEN_KEY = "studytrack-recap-seen";

function thisMonday() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString("en-CA"); // YYYY-MM-DD
}

const time = (sec) => formatStudyTime(Math.floor(sec / 60));

export default function WeeklyRecap({ goalMinutes, timerRunning }) {
  const [recap, setRecap] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef(null);

  async function show() {
    setError("");
    try {
      setRecap(await getWeeklyRecap());
      setOpen(true);
    } catch {
      setError("Couldn't load the recap. Please try again.");
    }
  }

  // open by itself once a week, but never over a running timer
  useEffect(() => {
    if (!timerRunning && localStorage.getItem(SEEN_KEY) !== thisMonday()) show();
  }, [timerRunning]);

  useEffect(() => {
    if (open && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  function handleClose() {
    localStorage.setItem(SEEN_KEY, thisMonday());
    setOpen(false);
  }

  const days = Object.entries(recap?.daySec ?? {}).sort((a, b) => b[1] - a[1]);
  const subjects = Object.entries(recap?.subjectSec ?? {}).sort((a, b) => b[1] - a[1]);
  const diff = recap ? recap.totalSec - recap.prevSec : 0;
  const goalDays = days.filter(([, sec]) => sec >= goalMinutes * 60).length;
  const bestDay = days[0]
    ? new Date(`${days[0][0]}T00:00`).toLocaleDateString("en-IN", { weekday: "long" })
    : "None";

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${thisMonday()}T00:00`);
    d.setDate(d.getDate() - 7 + i);
    const key = d.toLocaleDateString("en-CA");
    return {
      key,
      date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      label: d.toLocaleDateString("en-IN", { weekday: "short" }),
      sec: recap?.daySec[key] ?? 0,
    };
  });
  const maxSec = Math.max(goalMinutes * 60, ...week.map((d) => d.sec));
  const range = `${week[0].date} to ${week[6].date}`;

  return (
    <>
      <button type="button" className="recap-open" onClick={show}>
        Last week's recap
      </button>
      {error && <p role="alert">{error}</p>}

      {open && (
        <dialog ref={dialog} className="recap-dialog" onClose={handleClose}>
          <h2>Last week</h2>
          <p className="recap-range">{range}</p>

          <div className="recap-hero">
            <p className="recap-total">{time(recap.totalSec)}</p>
            <span className={`recap-diff ${diff > 0 ? "up" : ""}`}>
              {diff === 0 ? "Same as before" : `${diff > 0 ? "▲" : "▼"} ${time(Math.abs(diff))}`}
            </span>
          </div>

          <div className="recap-bars">
            {week.map((d) => (
              <div key={d.key} title={`${d.label}: ${time(d.sec)}`}>
                <span className="recap-track">
                  <i
                    className={d.sec >= goalMinutes * 60 ? "hit" : ""}
                    style={{ height: `${Math.max(4, (d.sec / maxSec) * 100)}%` }}
                  />
                </span>
                <small>{d.label}</small>
              </div>
            ))}
          </div>

          <div className="recap-tiles">
            <p><strong>{bestDay}</strong>Best day</p>
            <p><strong>{goalDays}/7</strong>Goal days</p>
            <p><strong>{subjects[0]?.[0] ?? "None"}</strong>Top subject</p>
            <p><strong>{subjects.length > 1 ? subjects[subjects.length - 1][0] : "None"}</strong>Least time</p>
          </div>

          {recap.totalSec === 0 && (
            <p className="recap-note">A new week is a clean page. Start with one session.</p>
          )}

          <button type="button" className="primary-button" onClick={() => dialog.current.close()}>
            Close
          </button>
        </dialog>
      )}
    </>
  );
}
