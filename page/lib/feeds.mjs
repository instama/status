/** What machines read: `status.json` (the state now) and `feed.atom` (every incident, its latest update first). */
import { esc } from './markdown.mjs'
import { SITE } from './render.mjs'

export function statusJson(model) {
  return `${JSON.stringify(
    {
      page: SITE,
      updated: model.now.toISOString(),
      checked: model.checkedAt?.toISOString() ?? null,
      status: model.overall.state,
      description: model.overall.headline,
      monitors: model.monitors.map((m) => ({ id: m.slug, name: m.name, status: m.state, uptime_90_days: m.uptime == null ? null : Number(m.uptime.toFixed(3)) })),
      incidents: model.open.map((i) => ({ id: i.number, title: i.title, status: i.state, impact: i.kind, monitors: i.monitors, started: i.start.toISOString(), url: `${SITE}${i.path}` })),
      maintenance: model.maintenance.map((w) => ({ id: w.number, title: w.title, status: w.done ? 'completed' : w.ongoing ? 'in_progress' : 'scheduled', start: w.start.toISOString(), end: w.end.toISOString(), monitors: w.monitors })),
    },
    null,
    2,
  )}\n`
}

export function atomFeed(model) {
  const entries = model.incidents.slice(0, 50)
  const updated = entries.reduce((max, i) => Math.max(max, i.updates[0].at.getTime()), model.incidents.length ? 0 : model.now.getTime())
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Instama status</title>
<id>${SITE}/</id>
<link href="${SITE}/"/>
<link rel="self" href="${SITE}/feed.atom"/>
<updated>${new Date(updated || model.now).toISOString()}</updated>
<author><name>Instama</name></author>
${entries
  .map(
    (i) => `<entry>
<title>${esc(`${i.title} (${i.state})`)}</title>
<id>${SITE}${i.path}</id>
<link href="${SITE}${i.path}"/>
<published>${i.start.toISOString()}</published>
<updated>${i.updates[0].at.toISOString()}</updated>
<content type="html">${esc(i.updates.map((u) => `<p><strong>${esc(u.state)}</strong> ${u.html}</p>`).join(''))}</content>
</entry>`,
  )
  .join('\n')}
</feed>
`
}
