/**
 * Times on the page are Amsterdam's (the service levels are kept in Amsterdam time), said with their zone, CET or
 * CEST. A day is an Amsterdam calendar day. `assets/time.js` shows them again in the visitor's own zone.
 */
export const ZONE = 'Europe/Amsterdam'
const LOCALE = 'en-GB'

const parts = (date, options) =>
  Object.fromEntries(new Intl.DateTimeFormat(LOCALE, { timeZone: ZONE, ...options }).formatToParts(date).map((p) => [p.type, p.value]))

/** The Amsterdam calendar day of an instant, `YYYY-MM-DD`. */
export function dayKey(date) {
  const p = parts(date, { year: 'numeric', month: '2-digit', day: '2-digit' })
  return `${p.year}-${p.month}-${p.day}`
}

/** The offset of Amsterdam from UTC at an instant, in minutes. */
function offsetAt(date) {
  const p = parts(date, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const wall = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute))
  return Math.round((wall - Math.floor(date.getTime() / 60_000) * 60_000) / 60_000)
}

/** The instant Amsterdam's day `YYYY-MM-DD` starts (its midnight). */
export function dayStart(key) {
  const [y, m, d] = key.split('-').map(Number)
  const guess = Date.UTC(y, m - 1, d)
  // the offset at that midnight, asked twice: once at the guess, once at the instant the first answer gives
  const first = guess - offsetAt(new Date(guess)) * 60_000
  return new Date(guess - offsetAt(new Date(first)) * 60_000)
}

/** The day after `YYYY-MM-DD`. */
export function nextDay(key) {
  const [y, m, d] = key.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + 1))
  return t.toISOString().slice(0, 10)
}

/** `YYYY-MM-DD` going back `n` days from `key`. */
export function daysBack(key, n) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10)
}

/** The Amsterdam month of an instant, `YYYY-MM`. */
export const monthKey = (date) => dayKey(date).slice(0, 7)

export function monthStart(key) {
  return dayStart(`${key}-01`)
}

export function nextMonth(key) {
  const [y, m] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7)
}

export function previousMonth(key) {
  const [y, m] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)
}

const zoneName = (date) => parts(date, { timeZoneName: 'short' }).timeZoneName

/** "16 December 2026 at 14:32 CET" */
export function formatDateTime(date) {
  const p = parts(date, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return `${p.day} ${p.month} ${p.year} at ${p.hour}:${p.minute} ${zoneName(date)}`
}

/** "14:32 CET" */
export function formatTime(date) {
  const p = parts(date, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return `${p.hour}:${p.minute} ${zoneName(date)}`
}

/** "16 December 2026" */
export function formatDate(date) {
  const p = parts(date, { day: 'numeric', month: 'long', year: 'numeric' })
  return `${p.day} ${p.month} ${p.year}`
}

/** "16 Dec" */
export function formatShortDate(date) {
  const p = parts(date, { day: 'numeric', month: 'short' })
  return `${p.day} ${p.month}`
}

/** "Tuesday 23 December, 06:00–06:30 CET" */
export function formatWindow(start, end) {
  const p = parts(start, { weekday: 'long', day: 'numeric', month: 'long' })
  const sameDay = dayKey(start) === dayKey(end)
  const until = sameDay ? formatTime(end) : `${formatShortDate(end)} ${formatTime(end)}`
  const from = formatTime(start).replace(/ \S+$/, '')
  return `${p.weekday} ${p.day} ${p.month}, ${from}–${until}`
}

/** "December 2026" for `YYYY-MM` */
export function formatMonth(key) {
  const [y, m] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 15)))
}

/** "12 Oct 2026" for a day key */
export function formatDayKey(key) {
  const [y, m, d] = key.split('-').map(Number)
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}

/** "9 minutes", "1 hour 5 minutes", "2 days 3 hours" */
export function formatDuration(ms) {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  const unit = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
  if (minutes < 60) return unit(minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours < 24) return rest ? `${unit(hours, 'hour')} ${unit(rest, 'minute')}` : unit(hours, 'hour')
  const days = Math.floor(hours / 24)
  const h = hours % 24
  return h ? `${unit(days, 'day')} ${unit(h, 'hour')}` : unit(days, 'day')
}
