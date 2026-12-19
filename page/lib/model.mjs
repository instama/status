/**
 * What the page says, worked out from what the checks and the incidents left in the status repository: pure, so the
 * tests hold it to a fixture.
 *
 * Down time is what Upptime records: an issue labelled `status` and a monitor's slug, from when it was opened to when
 * it was closed (or now). Unlike Upptime's own sums, only an outage counts as down: an issue the checks opened as
 * "🛑 … is down", or one we opened by hand and labelled `outage`. A slow answer ("⚠️ … has degraded performance") or
 * an incident without `outage` is shown and told, never counted against the target. Days and months are Amsterdam's.
 *
 * The repository is public, so anyone may open an issue or comment on one: only what its members wrote, or what
 * the checks wrote (`github-actions[bot]`), reaches the page.
 */
import { plain, markdown } from './markdown.mjs'
import { dayKey, dayStart, daysBack, monthKey, monthStart, nextDay, nextMonth, previousMonth } from './time.mjs'

export const DAYS = 90
export const MONTHS = 12
const MINUTE = 60_000
const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])
const BOT = 'github-actions[bot]'
const UPDATE_STATES = ['Investigating', 'Identified', 'Monitoring', 'Update', 'Resolved']

/**
 * Whose words reach the page: the checks, and the organisation's own people. GitHub says a person's association only
 * to a reader who may see their membership: a member whose membership is private reads as CONTRIBUTOR or NONE to the
 * workflow's token, which is how the page is built. So the responders are trusted by their login as well
 * (`responders` in page/monitors.json: the people every incident is assigned to); found on the first maintenance
 * notice, 2026-12-19, which the page left out.
 */
export const isTrusted = (item, responders = []) =>
  TRUSTED.has(item.author_association) || item.user?.login === BOT || (item.user?.login != null && responders.includes(item.user.login))
const isBot = (item) => item.user?.login === BOT
const labelsOf = (issue) => (issue.labels ?? []).map((l) => (typeof l === 'string' ? l : l.name))

/** How long a finished maintenance stays on the page, as "completed": a day. */
export const MAINTENANCE_SHOWN_AFTER_MS = 24 * 60 * 60 * 1000

/** `<!-- start: …, end: …, expectedDown: a, b -->` in a maintenance issue's body (Upptime's own format). */
export function maintenanceWindow(body) {
  const block = /<!--([\s\S]*?)-->/.exec(body ?? '')
  if (!block) return null
  const meta = {}
  for (const line of block[1].split('\n')) {
    const m = /^\s*([A-Za-z]+)\s*:\s*(.+?)\s*$/.exec(line)
    if (m) meta[m[1]] = m[2]
  }
  const start = new Date(meta.start)
  const end = new Date(meta.end)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return null
  const list = (v) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  return { start, end, expectedDown: list(meta.expectedDown), expectedDegraded: list(meta.expectedDegraded) }
}

/** An update's state from its first word ("**Identified:** …", "Monitoring — …"), and the rest of its text. */
export function readUpdate(body) {
  const text = String(body ?? '').trim()
  // the word bold ("**Identified:**", "**Identified**:") or followed by a colon or a dash ("Identified: …")
  const m = /^(?:\*\*\s*([A-Za-z]+)\s*[:—–-]?\s*\*\*\s*[:—–-]?|([A-Za-z]+)\s*[:—–-])\s*/.exec(text)
  const said = m && (m[1] ?? m[2])
  const word = said && UPDATE_STATES.find((s) => s.toLowerCase() === said.toLowerCase())
  if (!word) return { state: 'Update', text }
  return { state: word, text: text.slice(m[0].length).trim() }
}

/** A comment that starts with a "Postmortem" heading: its sections by their `###` headings. */
export function readPostmortem(body) {
  const text = String(body ?? '').replace(/\r\n/g, '\n').trim()
  if (!/^#{1,3}\s*Postmortem\b/i.test(text)) return null
  const rest = text.replace(/^#{1,3}\s*Postmortem[^\n]*\n?/i, '')
  const chunks = rest.split(/^###\s+/m)
  const intro = chunks.shift().trim()
  const sections = chunks.map((chunk) => {
    const [title, ...lines] = chunk.split('\n')
    return { title: title.trim(), html: markdown(lines.join('\n')) }
  })
  return { intro: intro ? markdown(intro) : '', sections }
}

/** What the checks wrote when they opened or closed an issue, said for a person. */
function botUpdate(body, monitorName, kind) {
  const code = /HTTP code:\s*(\d+)/.exec(body ?? '')?.[1]
  const ms = /Response time:\s*(\d+)/.exec(body ?? '')?.[1]
  if (/back up|resolved/i.test(body ?? '')) return { state: 'Resolved', text: `${monitorName} answers normally again.` }
  const how = kind === 'down' ? 'did not answer as it should' : 'answered slowly'
  const detail = code === '0' ? 'no answer' : [code && `HTTP ${code}`, ms && `${ms} ms`].filter(Boolean).join(', ')
  return { state: 'Investigating', text: `Our checks found that ${monitorName} ${how}${detail ? ` (${detail})` : ''}.` }
}

/** Overlap of two ranges, in ms. */
const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0))

function mergeRanges(ranges) {
  const sorted = ranges.filter((r) => r.end > r.start).sort((a, b) => a.start - b.start)
  const out = []
  for (const r of sorted) {
    const last = out[out.length - 1]
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end)
    else out.push({ ...r })
  }
  return out
}

const downWithin = (ranges, from, to) => ranges.reduce((sum, r) => sum + overlap(r.start, r.end, from, to), 0)

/** Availability as the page says it: "100 %" from 99.995 up, else two decimals. */
export function formatPercent(value) {
  if (value == null) return null
  return value >= 99.995 ? '100 %' : `${(Math.floor(value * 100) / 100).toFixed(2)} %`
}

export function buildModel({ monitors, history = {}, issues = [], comments = [], now = new Date(), checkedAt = null, target, repo, responders = [] }) {
  const t = now.getTime()
  const slugs = new Set(monitors.map((m) => m.slug))
  const nameOf = (slug) => monitors.find((m) => m.slug === slug)?.name ?? slug
  const trusted = (item) => isTrusted(item, responders)
  const trustedComments = comments.filter(trusted)
  const commentsOf = (number) =>
    trustedComments.filter((c) => c.issue_number === number).sort((a, b) => new Date(a.created_at) - new Date(b.created_at))

  // --- incidents -------------------------------------------------------------------------------------------------
  const incidents = issues
    .filter((issue) => !issue.pull_request && trusted(issue) && labelsOf(issue).includes('status'))
    .map((issue) => {
      const labels = labelsOf(issue)
      const on = labels.filter((l) => slugs.has(l))
      const auto = isBot(issue)
      const kind = auto ? (issue.title.startsWith('🛑') ? 'down' : 'degraded') : labels.includes('outage') ? 'down' : 'degraded'
      const title = auto ? issue.title.replace(/^\S+\s+/, '') : issue.title
      const start = new Date(issue.created_at)
      const end = issue.state === 'closed' && issue.closed_at ? new Date(issue.closed_at) : null
      const names = on.map(nameOf)
      const updates = []
      let postmortem = null
      const opening = auto ? botUpdate(issue.body, names[0] ?? title, kind) : readUpdate(issue.body || 'Investigating')
      if (!auto && opening.state === 'Update') opening.state = 'Investigating'
      updates.push({ ...opening, at: start })
      for (const c of commentsOf(issue.number)) {
        const pm = readPostmortem(c.body)
        if (pm) {
          postmortem = { ...pm, at: new Date(c.created_at) }
          continue
        }
        const u = isBot(c) ? botUpdate(c.body, names[0] ?? title, kind) : readUpdate(c.body)
        updates.push({ ...u, at: new Date(c.created_at) })
      }
      if (end && updates[updates.length - 1].state !== 'Resolved') updates.push({ state: 'Resolved', text: '', at: end })
      const shown = updates.map((u) => ({ ...u, html: markdown(u.text) })).reverse()
      return {
        number: issue.number,
        title,
        kind,
        auto,
        monitors: on,
        monitorNames: names,
        start,
        end,
        state: end ? 'Resolved' : shown[0].state,
        updates: shown,
        postmortem,
        summary: plain(shown.find((u) => u.text)?.text ?? ''),
        url: issue.html_url,
        path: `/incidents/${issue.number}/`,
      }
    })
    .sort((a, b) => b.start - a.start)

  const downRanges = Object.fromEntries(
    monitors.map((m) => [
      m.slug,
      mergeRanges(
        incidents.filter((i) => i.kind === 'down' && i.monitors.includes(m.slug)).map((i) => ({ start: i.start.getTime(), end: (i.end ?? now).getTime() })),
      ),
    ]),
  )

  // --- maintenance -----------------------------------------------------------------------------------------------
  const maintenance = issues
    .filter((issue) => !issue.pull_request && trusted(issue) && labelsOf(issue).includes('maintenance'))
    .map((issue) => {
      const window = maintenanceWindow(issue.body)
      if (!window) return null
      const touched = [...new Set([...window.expectedDown, ...window.expectedDegraded])].filter((s) => slugs.has(s))
      const text = String(issue.body).replace(/<!--[\s\S]*?-->/g, '').trim()
      const end = window.end.getTime()
      // a notice closed before its window ended was called off: the monitor closes one only after its end
      const calledOff = issue.state !== 'open' && issue.closed_at != null && new Date(issue.closed_at).getTime() < end
      return {
        number: issue.number,
        title: issue.title,
        ...window,
        monitors: touched,
        monitorNames: touched.map(nameOf),
        ongoing: window.start.getTime() <= t && t < end,
        // over, and still worth a visitor's eye: what was done, and that the platform is back (first maintenance,
        // 2026-12-19: the notice left the page the moment its window ended, with the words "back at 23:07")
        done: end <= t && t - end < MAINTENANCE_SHOWN_AFTER_MS && !calledOff,
        html: markdown(text),
        open: issue.state === 'open',
        url: issue.html_url,
      }
    })
    .filter((m) => m && (m.done || (m.end.getTime() > t && (m.open || m.ongoing))))
    .sort((a, b) => a.start - b.start)

  // --- monitors --------------------------------------------------------------------------------------------------
  const today = dayKey(now)
  const dayKeys = Array.from({ length: DAYS }, (_, i) => daysBack(today, DAYS - 1 - i))
  const open = incidents.filter((i) => !i.end)

  const shown = monitors.map((m) => {
    const h = history[m.slug]
    const tracked0 = h?.startTime ? new Date(h.startTime).getTime() : null
    const ranges = downRanges[m.slug]
    const days = dayKeys.map((key) => {
      const from = Math.max(dayStart(key).getTime(), tracked0 ?? Infinity)
      const to = Math.min(dayStart(nextDay(key)).getTime(), t)
      if (tracked0 == null || to <= from) return { key, state: 'none', minutesDown: 0, notes: [] }
      const minutesDown = Math.round(downWithin(ranges, from, to) / MINUTE)
      const notes = incidents
        .filter((i) => i.monitors.includes(m.slug) && overlap(i.start.getTime(), (i.end ?? now).getTime(), from, to) > 0)
        .map((i) => i.title)
      return { key, state: minutesDown === 0 ? 'up' : minutesDown < 30 ? 'minor' : 'major', minutesDown, notes: [...new Set(notes)] }
    })
    const windowFrom = Math.max(dayStart(dayKeys[0]).getTime(), tracked0 ?? Infinity)
    const uptime = tracked0 != null && t > windowFrom ? 100 * (1 - downWithin(ranges, windowFrom, t) / (t - windowFrom)) : null

    const inMaintenance = maintenance.some((w) => w.ongoing && w.monitors.includes(m.slug))
    const openOn = open.filter((i) => i.monitors.includes(m.slug))
    let state = 'up'
    if (!h) state = 'none'
    if (h?.status === 'degraded' || openOn.some((i) => i.kind === 'degraded')) state = 'degraded'
    if (h?.status === 'down' || openOn.some((i) => i.kind === 'down')) state = 'down'
    if (inMaintenance) state = 'maintenance'
    return { slug: m.slug, name: m.name, covered: m.covered, state, days, uptime, startTime: tracked0 }
  })

  // --- months ----------------------------------------------------------------------------------------------------
  const firstTracked = Math.min(...shown.map((m) => m.startTime ?? Infinity))
  const months = []
  if (Number.isFinite(firstTracked)) {
    let key = monthKey(now)
    const firstKey = monthKey(new Date(firstTracked))
    while (months.length < MONTHS && key >= firstKey) {
      const m0 = monthStart(key).getTime()
      const m1 = Math.min(monthStart(nextMonth(key)).getTime(), t)
      const cells = shown.map((m) => {
        const from = Math.max(m0, m.startTime ?? Infinity)
        if (m.startTime == null || m1 <= from) return { slug: m.slug, percent: null }
        return { slug: m.slug, percent: 100 * (1 - downWithin(downRanges[m.slug], from, m1) / (m1 - from)) }
      })
      months.push({ key, cells, partial: m1 < monthStart(nextMonth(key)).getTime() })
      key = previousMonth(key)
    }
  }

  // --- the overall state -----------------------------------------------------------------------------------------
  const down = shown.filter((m) => m.state === 'down')
  const degraded = shown.filter((m) => m.state === 'degraded')
  let overall
  if (shown.every((m) => m.state === 'none')) overall = { state: 'none', eyebrow: 'Starting', headline: 'Checks are starting' }
  else if (down.some((m) => m.slug === 'platform') || down.length >= 2) overall = { state: 'major', eyebrow: 'Major outage', headline: 'Major outage' }
  else if (down.length === 1) overall = { state: 'partial', eyebrow: 'Partial outage', headline: `${down[0].name} is down` }
  else if (degraded.length) overall = { state: 'degraded', eyebrow: 'Degraded', headline: 'Degraded performance' }
  else if (shown.some((m) => m.state === 'maintenance')) overall = { state: 'maintenance', eyebrow: 'Maintenance', headline: 'Maintenance in progress' }
  else overall = { state: 'up', eyebrow: 'Operational', headline: 'All systems operational' }

  const lastUpdated = Math.max(...Object.values(history).map((h) => new Date(h.lastUpdated ?? 0).getTime()), 0)
  return {
    now,
    checkedAt: checkedAt ?? (lastUpdated ? new Date(lastUpdated) : null),
    target,
    repo,
    overall,
    monitors: shown,
    months,
    maintenance,
    open,
    incidents,
  }
}
