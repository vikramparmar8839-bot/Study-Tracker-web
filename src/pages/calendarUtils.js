export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const SUBJECT_COLORS = [
  "var(--accent)",
  "var(--green)",
  "var(--amber)",
  "var(--red)",
  "var(--accent-light)",
  "var(--faint)",
];
export const MIN_YEAR = 2000;

const pad = (n) => String(n).padStart(2, "0");
export const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
export const dateToKey = (date) => keyOf(date.getFullYear(), date.getMonth(), date.getDate());
export function keyToDate(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export const addDays = (date, n) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);

// Same day number in another month, clamped (31 Jan + 1 month = 28/29 Feb)
export function addMonths(date, n) {
  const first = new Date(date.getFullYear(), date.getMonth() + n, 1);
  const dim = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(date.getDate(), dim));
}

// Whole calendar days from one key to another
export function daysBetween(fromKey, toKey) {
  return Math.round((keyToDate(toKey) - keyToDate(fromKey)) / 86400000);
}

export function fmt(sec) {
  const min = Math.floor(sec / 60);
  if (min < 1) return sec > 0 ? "<1m" : "0m";
  const h = Math.floor(min / 60);
  const mm = min % 60;
  if (!h) return `${mm}m`;
  return mm ? `${h}h ${mm}m` : `${h}h`;
}

// Level 4 = daily goal reached. Any study at all is at least level 1.
export function levelFor(sec, goalMinutes) {
  if (sec <= 0) return 0;
  const ratio = Math.floor(sec / 60) / goalMinutes;
  return ratio >= 1 ? 4 : ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
}
