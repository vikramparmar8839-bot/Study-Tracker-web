import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { MIN_YEAR, MONTHS } from "./calendarUtils";

export default function MonthPicker({ view, curY, curM, maxYear, onPick }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(view.y);
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="sc-picker" ref={root}>
      <button
        type="button"
        ref={trigger}
        className="sc-picker-trigger"
        aria-expanded={open}
        onClick={() => {
          setYear(view.y);
          setOpen((o) => !o);
        }}
      >
        <h2>
          {MONTHS[view.m]} {view.y}
        </h2>
        <ChevronDown size={18} />
      </button>

      {open && (
        <div className="sc-picker-pop" role="dialog" aria-label="Choose month and year">
          <div className="sc-picker-year">
            <button
              type="button"
              className="sc-icon-btn"
              onClick={() => setYear((y) => y - 1)}
              disabled={year <= MIN_YEAR}
              aria-label="Previous year"
            >
              <ChevronLeft size={16} />
            </button>
            <strong aria-live="polite">{year}</strong>
            <button
              type="button"
              className="sc-icon-btn"
              onClick={() => setYear((y) => y + 1)}
              disabled={year >= maxYear}
              aria-label="Next year"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="sc-picker-months">
            {MONTHS.map((name, m) => (
              <button
                type="button"
                key={name}
                className={[
                  year === view.y && m === view.m ? "active" : "",
                  year === curY && m === curM ? "now" : "",
                ].join(" ")}
                onClick={() => {
                  onPick(year, m);
                  setOpen(false);
                  trigger.current?.focus();
                }}
              >
                {name.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
