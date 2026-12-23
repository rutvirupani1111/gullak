// Shop-local time. Every shop in v1 is Asia/Kolkata (UTC+05:30, no daylight saving), so the
// arithmetic is exact without a tz database.
const OFFSET = 330 * 60 * 1000;

export function localParts(d = new Date()) {
  const l = new Date(d.getTime() + OFFSET);
  return { y: l.getUTCFullYear(), m: l.getUTCMonth(), d: l.getUTCDate(), dow: l.getUTCDay(), minute: l.getUTCHours() * 60 + l.getUTCMinutes(), hour: l.getUTCHours() };
}
/** The instant the shop's local clock reads 00:00 on this local date. Month is 0-based; the day may run past the month. */
export function localDayStart(y: number, m: number, d: number) {
  return new Date(Date.UTC(y, m, d) - OFFSET);
}
export function localDay(d = new Date()) {
  const p = localParts(d);
  return `${p.y}-${String(p.m + 1).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}
export function isoWeek(d = new Date()) {
  const l = new Date(d.getTime() + OFFSET);
  const t = new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((t.getTime() - y0.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(wk).padStart(2, "0")}`;
}
export function periodBucket(period: string, d = new Date()) {
  return period === "week" ? isoWeek(d) : period === "campaign" ? "all" : localDay(d);
}
/** Next local midnight for a daily period, next Monday 00:00 for a weekly one. */
export function nextPlayAt(period: string, endsAt: Date, d = new Date()): string {
  if (period === "campaign") return endsAt.toISOString();
  const p = localParts(d);
  const midnightLocal = Date.UTC(p.y, p.m, p.d + 1) - OFFSET;
  if (period === "day") return new Date(midnightLocal).toISOString();
  const daysToMon = ((8 - p.dow) % 7) || 7;
  return new Date(Date.UTC(p.y, p.m, p.d + daysToMon) - OFFSET).toISOString();
}
/** Open hours may cross midnight: 6 pm to 1 am is open from 18:00 and until 01:00 the next morning. */
export function isOpenAt(m: number, open: number, close: number) {
  return close > open ? m >= open && m < close : m >= open || m < close;
}
/** The next time the shop's local clock reads this minute of the day. */
export function nextLocalMinute(minute: number, d = new Date()): string {
  const p = localParts(d);
  let t = Date.UTC(p.y, p.m, p.d) - OFFSET + minute * 60000;
  if (t <= d.getTime()) t += 86400000;
  return new Date(t).toISOString();
}
export function minuteLabel(m: number) {
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  const h12 = h % 12 || 12;
  return `${h12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${h < 12 ? "am" : "pm"}`;
}
export function timeLabel(iso: string | Date) {
  const p = localParts(new Date(iso));
  return minuteLabel(p.minute);
}
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "8:19 pm" for a moment earlier today, "22 Dec, 8:19 pm" for any other day. */
export function whenLabel(iso: string | Date, now = new Date()) {
  const p = localParts(new Date(iso));
  return localDay(new Date(iso)) === localDay(now) ? minuteLabel(p.minute) : `${p.d} ${MON[p.m]}, ${minuteLabel(p.minute)}`;
}

/** A game stops at the midnight (shop time) after its last day; this is that last day as YYYY-MM-DD. */
export const lastDayOf = (endsAt: string | Date) => localDay(new Date(new Date(endsAt).getTime() - 1));
/** "27 Dec" for a YYYY-MM-DD day, with the year when it is not this year. */
export function dayWords(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MON[m - 1]}${y !== localParts().y ? ` ${y}` : ""}`;
}
/** Days a game still runs, counting today: 1 means today is its last day, 0 or less that it has ended. */
export const daysLeftOf = (endsAt: string | Date) => Math.round((Date.parse(lastDayOf(endsAt)) - Date.parse(localDay())) / 86400000) + 1;
/** When a game stops, in words: "at midnight after 22 Jan", or "on 22 Jan at 5:40 am" for a game that stops at another hour. */
export function stopWords(endsAt: string | Date) {
  const t = new Date(endsAt);
  const p = localParts(t);
  if (p.minute === 0 && t.getUTCSeconds() === 0 && t.getUTCMilliseconds() === 0) return `at midnight after ${dayWords(lastDayOf(t))}`;
  return `on ${dayWords(localDay(t))} at ${minuteLabel(p.minute)}`;
}
/** The first shop midnight at or after this moment: a game always stops at the end of a day. */
export function localMidnightAtOrAfter(t: number) {
  const p = localParts(new Date(t - 1));
  return localDayStart(p.y, p.m, p.d + 1).getTime();
}
/** The dates Start gives a game, as the server sets them: a draft's days count from now, a paused game gets at least a week more,
 *  and either way it stops at the end of a day. */
export function startDates(c: { status: string; starts_at: string; ends_at: string }, now = Date.now()) {
  const s0 = new Date(c.starts_at).getTime(), e0 = new Date(c.ends_at).getTime();
  return c.status === "draft"
    ? { starts_at: new Date(now).toISOString(), ends_at: new Date(localMidnightAtOrAfter(now + Math.max(e0 - s0, 86400000))).toISOString() }
    : { starts_at: new Date(Math.min(s0, now)).toISOString(), ends_at: new Date(localMidnightAtOrAfter(Math.max(e0, now + 7 * 86400000))).toISOString() };
}
