import { useCallback, useEffect, useMemo, useState } from "react";
import { SUBJECT_COLORS } from "./calendarUtils";

const PLANS_KEY = "studytrack.calendar.plans";
const COLORS_KEY = "studytrack.calendar.subjectColors";

function read(key) {
  try {
    const value = JSON.parse(window.localStorage.getItem(key));
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// Plans are kept in this browser only: { "YYYY-MM-DD": [plan, ...] }
export function usePlans() {
  const [plans, setPlans] = useState(() => read(PLANS_KEY));
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    setSaveFailed(!write(PLANS_KEY, plans));
  }, [plans]);

  const addPlan = useCallback((dateKey, plan) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setPlans((all) => ({
      ...all,
      [dateKey]: [...(all[dateKey] || []), { ...plan, id, done: false }],
    }));
  }, []);

  const togglePlan = useCallback((dateKey, id) => {
    setPlans((all) => ({
      ...all,
      [dateKey]: (all[dateKey] || []).map((p) => (p.id === id ? { ...p, done: !p.done } : p)),
    }));
  }, []);

  const removePlan = useCallback((dateKey, id) => {
    setPlans((all) => {
      const next = { ...all };
      const list = (next[dateKey] || []).filter((p) => p.id !== id);
      if (list.length) next[dateKey] = list;
      else delete next[dateKey];
      return next;
    });
  }, []);

  return { plans, addPlan, togglePlan, removePlan, saveFailed };
}

// Each subject gets a colour the first time it is seen, and keeps it
export function useSubjectColors(names) {
  const [saved, setSaved] = useState(() => read(COLORS_KEY));
  const signature = JSON.stringify([...new Set(names)].sort());

  const colors = useMemo(() => {
    const next = { ...saved };
    JSON.parse(signature).forEach((name) => {
      if (!Object.prototype.hasOwnProperty.call(next, name)) {
        next[name] = Object.keys(next).length % SUBJECT_COLORS.length;
      }
    });
    return next;
  }, [saved, signature]);

  useEffect(() => {
    if (Object.keys(colors).length !== Object.keys(saved).length) {
      setSaved(colors);
      write(COLORS_KEY, colors);
    }
  }, [colors, saved]);

  const colorOf = useCallback(
    (name) => SUBJECT_COLORS[colors[name]] || "var(--faint)",
    [colors]
  );

  return { colorOf, knownSubjects: Object.keys(colors) };
}
