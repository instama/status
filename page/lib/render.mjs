/**
 * The page's HTML: the design of docs/plans/status-page.md §5 (the mockup in its header), as plain templates. Every
 * value is escaped here (`esc`) or was made HTML by `markdown`, which escapes first.
 */
import { esc } from './markdown.mjs'
import { formatPercent } from './model.mjs'
import { formatDate, formatDateTime, formatDayKey, formatDuration, formatMonth, formatShortDate, formatTime, formatWindow, monthKey } from './time.mjs'

export const SITE = 'https://status.instama.co'
const TRUST = 'https://www.instama.co/trust'
const SERVICE_LEVELS = 'https://www.instama.co/trust/service-levels'

const time = (date, format, text) => `<time datetime="${date.toISOString()}" data-f="${format}">${esc(text)}</time>`
const at = (date) => time(date, 'datetime', formatDateTime(date))
const clock = (date) => time(date, 'time', formatTime(date))
/** A target is said as written: "99.5 %". */
const targetText = (value) => `${value} %`

const STATE = {
  up: { label: 'Operational', tone: 'up' },
  degraded: { label: 'Degraded performance', tone: 'minor' },
  down: { label: 'Down', tone: 'major' },
  maintenance: { label: 'Maintenance', tone: 'info' },
  none: { label: 'No data yet', tone: 'none' },
}
const OVERALL_TONE = { up: 'up', degraded: 'minor', partial: 'major', major: 'major', maintenance: 'info', none: 'none' }

function layout({ title, description, body, model, path = '/' }) {
  const repo = `https://github.com/${model.repo}`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="/assets/favicon.ico" sizes="32x32">
<link rel="icon" href="/assets/icon.png" type="image/png">
<link rel="apple-touch-icon" href="/assets/apple-icon.png">
<link rel="alternate" type="application/atom+xml" title="Instama status" href="/feed.atom">
<link rel="preload" href="/assets/fonts/InstamaDisplay-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/Geist-Variable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/style.css">
<script src="/assets/time.js" defer></script>
</head>
<body>
<header class="wrap top">
<a class="brand" href="/"><span class="brand-name">Instama</span><span class="brand-sub">Status</span></a>
<nav aria-label="Instama" class="top-nav">
<a class="nav" href="${TRUST}">Trust center</a>
<a class="nav" href="${SERVICE_LEVELS}">Service levels</a>
<a class="button" href="#subscribe">Subscribe</a>
</nav>
</header>
<main class="wrap main">
${body}
</main>
<footer id="subscribe" class="foot">
<div class="wrap foot-in">
<span>Measured from outside Instama's hosting, every five minutes. Every check is kept in public.</span>
<nav aria-label="More" class="foot-nav">
<a class="nav" href="/feed.atom">Atom feed</a>
<a class="nav" href="/status.json">status.json</a>
<a class="nav" href="${repo}">History on GitHub</a>
<a class="nav" href="${TRUST}">Trust center</a>
</nav>
</div>
</footer>
</body>
</html>
`
}

const dot = (tone, ring = false) => `<span class="dot dot--${tone}${ring ? ' dot--ring' : ''}" aria-hidden="true"></span>`

function eyebrow(tone, text) {
  return `<div class="eyebrow-row">${dot(tone, true)}<span class="eyebrow">${esc(text)}</span></div>`
}

function updatesList(updates) {
  return `<div class="updates">${updates
    .map(
      (u) => `<div class="upd">
<div class="upd-head"><span class="upd-state">${esc(u.state)}</span><span class="upd-time">${clock(u.at)}</span></div>
<div class="upd-body">${u.html || '<p class="muted">—</p>'}</div>
</div>`,
    )
    .join('\n')}</div>`
}

function openIncident(incident) {
  const tone = incident.kind === 'down' ? 'major' : 'minor'
  const kind = incident.kind === 'down' ? 'Outage' : 'Degraded performance'
  const affects = incident.monitorNames.length ? ` · Affects ${esc(incident.monitorNames.join(', '))}` : ''
  return `<article class="card card--${tone} open-incident">
<div class="stack-14">
${eyebrow(tone, `${kind} · ${incident.state}`)}
<h2 class="h1-sm"><a href="${incident.path}">${esc(incident.title)}</a></h2>
<p class="meta">Started ${at(incident.start)}${affects}</p>
</div>
${updatesList(incident.updates)}
</article>`
}

function maintenanceCard(w) {
  const affects = w.monitorNames.length ? ` · ${esc(w.monitorNames.join(', '))}` : ''
  return `<div class="card notice">
<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#898b8f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16" rx="2.5"></rect><path d="M3 9.5h18M8 2.5v4M16 2.5v4"></path></svg>
<div class="notice-text">
<span class="eyebrow">${w.ongoing ? 'Maintenance in progress' : 'Scheduled maintenance'}</span>
<span class="notice-title">${esc(w.title)}</span>
<span class="meta-sm">${time(w.start, 'window', formatWindow(w.start, w.end))}${affects}</span>
${w.html ? `<div class="notice-body">${w.html}</div>` : ''}
</div>
</div>`
}

function dayLabel(day) {
  if (day.state === 'none') return 'No data'
  if (day.minutesDown === 0) return 'No downtime'
  return `${formatDuration(day.minutesDown * 60_000)} down`
}

function bars(monitor) {
  const n = monitor.days.length
  return `<div class="bars">${monitor.days
    .map((day, i) => {
      const label = dayLabel(day)
      const side = i < 14 ? 'left' : i > n - 15 ? 'right' : 'mid'
      const notes = day.notes.map((note) => `<span class="tip-note">${esc(note)}</span>`).join('')
      return `<button type="button" class="day day--${day.state}" aria-label="${esc(`${formatDayKey(day.key)}, ${label}`)}"><span class="tip tip--${side}"><span class="tip-date">${esc(formatDayKey(day.key))}</span><span class="tip-state">${esc(label)}</span>${notes}</span></button>`
    })
    .join('')}</div>`
}

function monitorRow(m) {
  const state = STATE[m.state]
  return `<div class="mon">
<div class="mon-head"><span class="mon-name">${esc(m.name)}</span><span class="mon-state mon-state--${state.tone}">${dot(state.tone)}${esc(state.label)}</span></div>
${bars(m)}
<div class="mon-foot"><span>90 days ago</span><span class="mon-uptime">${m.uptime == null ? 'No data yet' : `${formatPercent(m.uptime)} uptime`}</span><span>Today</span></div>
</div>`
}

function monthsTable(model) {
  if (!model.months.length) return ''
  const target = targetText(model.target)
  const head = model.monitors.map((m) => `<th scope="col">${esc(m.name)}</th>`).join('')
  const rows = model.months
    .map((month) => {
      const cells = month.cells
        .map((c, i) => {
          if (c.percent == null) return '<td class="muted">No data</td>'
          const miss = model.monitors[i].covered && c.percent < model.target
          return `<td${miss ? ' class="miss"' : ''}>${formatPercent(c.percent)}</td>`
        })
        .join('')
      return `<tr><th scope="row">${esc(formatMonth(month.key))}${month.partial ? ' <span class="muted">so far</span>' : ''}</th>${cells}</tr>`
    })
    .join('\n')
  const targets = model.monitors.map((m) => `<td>${m.covered ? target : 'Not covered'}</td>`).join('')
  return `<section class="stack-16">
<div class="section-head"><h2 class="h2">Availability per month</h2><a class="nav nav-sm" href="${SERVICE_LEVELS}">Target ${target} a month</a></div>
<div class="card scroll-x"><table class="t">
<thead><tr><th scope="col">Month</th>${head}</tr></thead>
<tbody>
${rows}
</tbody>
<tfoot><tr><th scope="row">Target</th>${targets}</tr></tfoot>
</table></div>
</section>`
}

function incidentRow(i) {
  const duration = i.end ? `Resolved after ${formatDuration(i.end - i.start)}` : `Ongoing · ${i.state}`
  const parts = [duration, i.monitorNames.join(', '), i.postmortem ? 'Postmortem' : ''].filter(Boolean)
  return `<a class="row" href="${i.path}">
<span class="row-text"><span class="row-title">${esc(i.title)}</span><span class="meta-sm">${esc(parts.join(' · '))}</span></span>
<span class="row-date">${esc(formatShortDate(i.start))}</span>
</a>`
}

function incidentsByMonth(incidents) {
  const groups = new Map()
  for (const i of incidents) {
    const key = monthKey(i.start)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(i)
  }
  return [...groups]
    .map(([key, list]) => `<div class="stack-8"><span class="group">${esc(formatMonth(key))}</span><div class="card rows">${list.map(incidentRow).join('\n')}</div></div>`)
    .join('\n')
}

export function renderHome(model) {
  const tone = OVERALL_TONE[model.overall.state]
  const checked = model.checkedAt ? `Last checked ${at(model.checkedAt)}. ` : ''
  const since = model.now.getTime() - 90 * 86_400_000
  const recent = model.incidents.filter((i) => i.end && i.start.getTime() >= since)
  const body = `
<section class="hero">
${eyebrow(tone, model.overall.eyebrow)}
<h1 class="h1">${esc(model.overall.headline)}</h1>
<p class="lede">${checked}Checked every five minutes.</p>
</section>
${model.open.map(openIncident).join('\n')}
${model.maintenance.map(maintenanceCard).join('\n')}
<section class="stack-16">
<div class="section-head"><h2 class="h2">Systems</h2><span class="meta-sm">Last 90 days</span></div>
<div class="card">${model.monitors.map(monitorRow).join('\n')}</div>
</section>
${monthsTable(model)}
<section class="stack-16">
<div class="section-head"><h2 class="h2">Past incidents</h2><a class="nav nav-sm" href="/incidents/">All incidents</a></div>
${recent.length ? `<div class="stack-24">${incidentsByMonth(recent)}</div>` : '<div class="card empty">No incidents in the last 90 days.</div>'}
</section>`
  return layout({ title: 'Instama status', description: `${model.overall.headline}. Whether Instama works, measured from outside every five minutes.`, body, model })
}

export function renderIncidents(model) {
  const closed = model.incidents
  const body = `
<section class="hero">
<a class="nav back" href="/">${backIcon}Status</a>
<h1 class="h1">Incidents</h1>
<p class="lede">Every incident since the checks began, newest first.</p>
</section>
${closed.length ? `<div class="stack-24">${incidentsByMonth(closed)}</div>` : '<div class="card empty">No incidents yet.</div>'}`
  return layout({ title: 'Incidents · Instama status', description: 'Every Instama incident, with its updates and postmortem.', body, model, path: '/incidents/' })
}

const backIcon =
  '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"></path></svg>'

export function renderIncident(model, incident) {
  const tone = incident.end ? 'up' : incident.kind === 'down' ? 'major' : 'minor'
  const window = incident.end
    ? `${time(incident.start, 'date', formatDate(incident.start))}, ${time(incident.start, 'hm', formatTime(incident.start).replace(/ \S+$/, ''))}–${clock(incident.end)} · ${incident.kind === 'down' ? 'Down' : 'Degraded'} for ${esc(formatDuration(incident.end - incident.start))}`
    : `Started ${at(incident.start)}`
  const affects = incident.monitorNames.length ? ` · ${esc(incident.monitorNames.join(', '))}` : ''
  const pm = incident.postmortem
  const postmortem = pm
    ? `<section class="card pad stack-24">
<div class="section-head"><h2 class="h2">Postmortem</h2><span class="meta-sm">Published ${time(pm.at, 'date', formatDate(pm.at))}</span></div>
${pm.intro ? `<div class="prose">${pm.intro}</div>` : ''}
${pm.sections.length ? `<div class="pm-grid">${pm.sections.map((s) => `<div class="stack-6"><h3 class="h3">${esc(s.title)}</h3><div class="prose muted-prose">${s.html}</div></div>`).join('\n')}</div>` : ''}
</section>`
    : ''
  const body = `
<section class="hero hero--tight">
<a class="nav back" href="/incidents/">${backIcon}All incidents</a>
${eyebrow(tone, incident.end ? 'Resolved' : incident.state)}
<h1 class="h1-sm">${esc(incident.title)}</h1>
<p class="meta">${window}${affects}</p>
</section>
<section class="card pad stack-8">
<h2 class="h2">Updates</h2>
${updatesList(incident.updates)}
</section>
${postmortem}
<p class="meta-sm"><a class="nav nav-sm" href="${esc(incident.url)}">This incident on GitHub</a></p>`
  return layout({
    title: `${incident.title} · Instama status`,
    description: incident.summary || incident.title,
    body,
    model,
    path: incident.path,
  })
}

export function renderNotFound(model) {
  const body = `<section class="hero"><h1 class="h1">Not found</h1><p class="lede"><a href="/">Instama status</a></p></section>`
  return layout({ title: 'Not found · Instama status', description: 'Not found.', body, model, path: '/404.html' })
}
