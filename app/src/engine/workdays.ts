/**
 * Working-days helper (5.8). Dates are plain calendar dates, "YYYY-MM-DD", so there is no
 * time zone or DST arithmetic here. The time zone only decides what "today" is (todayIn).
 * Working days are Monday to Friday. Public holidays are later (5.8).
 *
 * Convention: an end date is exclusive. A one-day task starting Monday ends Tuesday, and its
 * successor starts Tuesday (5.8: end = start plus duration; start = latest predecessor end).
 */
export type ISODate = string;

const DAY = 86_400_000;

export function parseDate(d: ISODate): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) throw new Error(`"${d}" is not a date. Use the format YYYY-MM-DD.`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
export function formatDate(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}
export function isWorkday(d: ISODate): boolean {
  const dow = new Date(parseDate(d)).getUTCDay();
  return dow !== 0 && dow !== 6;
}
/** The date itself if it is a working day, otherwise the next Monday. */
export function nextWorkday(d: ISODate): ISODate {
  let ms = parseDate(d);
  while (!isWorkday(formatDate(ms))) ms += DAY;
  return formatDate(ms);
}
/** Moves n working days forward (or back when n is negative). The start is first moved to a working day. */
export function addWorkdays(d: ISODate, n: number): ISODate {
  let ms = parseDate(nextWorkday(d));
  let left = Math.abs(Math.trunc(n));
  const step = n < 0 ? -DAY : DAY;
  while (left > 0) {
    ms += step;
    if (isWorkday(formatDate(ms))) left--;
  }
  return formatDate(ms);
}
/** Signed count of working days in [a, b). Positive when b is after a. */
export function workdaysBetween(a: ISODate, b: ISODate): number {
  const A = parseDate(a), B = parseDate(b);
  if (A === B) return 0;
  const [lo, hi, sign] = A < B ? [A, B, 1] : [B, A, -1];
  let n = 0;
  for (let ms = lo; ms < hi; ms += DAY) if (isWorkday(formatDate(ms))) n++;
  return n * sign;
}
export function maxDate(...ds: ISODate[]): ISODate {
  return ds.reduce((a, b) => (parseDate(b) > parseDate(a) ? b : a));
}
/** Today's date in a time zone (2.12). */
export function todayIn(timeZone: string, now: Date = new Date()): ISODate {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
