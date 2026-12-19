#!/usr/bin/env node
/**
 * Builds status.instama.co into a folder of static files. Runs in the status repository's page workflow (Node, no
 * dependencies) and in the monorepo's tests and preview.
 *
 *   node page/build.mjs --repo . --out site [--data issues.json] [--dump issues.json] [--checked-at ISO] [--now ISO]
 *
 * --repo        the status repository's checkout (history/, page/monitors.json)
 * --out         where the site is written (emptied first)
 * --data        issues and comments from a file instead of GitHub's API ({ issues, comments })
 * --dump        also write what was fetched to this file
 * --checked-at  when the checks last ran (the page workflow reads it from the last Uptime run)
 * --now         build as of this instant (tests)
 *
 * Without --data it reads GitHub's API with GITHUB_TOKEN for the repository named in page/monitors.json.
 */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { atomFeed, statusJson } from './lib/feeds.mjs'
import { buildModel } from './lib/model.mjs'
import { fetchIssues, readHistory } from './lib/read.mjs'
import { renderHome, renderIncident, renderIncidents, renderNotFound } from './lib/render.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))

function args(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) out[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true
  }
  return out
}

/** Writes the site; returns the model it was drawn from. */
export async function build({ repo: repoDir, out, data, dump, checkedAt, now }) {
  const config = JSON.parse(readFileSync(join(repoDir, 'page', 'monitors.json'), 'utf8'))
  const history = readHistory(repoDir, config.monitors)
  let fetched
  if (data) fetched = JSON.parse(readFileSync(data, 'utf8'))
  else {
    const token = process.env.GITHUB_TOKEN
    if (!token) throw new Error('GITHUB_TOKEN is not set (or pass --data)')
    fetched = await fetchIssues(config.repo, token)
  }
  if (dump) writeFileSync(dump, `${JSON.stringify(fetched, null, 2)}\n`)

  const model = buildModel({
    monitors: config.monitors,
    target: config.target,
    repo: config.repo,
    responders: config.responders ?? [],
    history,
    issues: fetched.issues,
    comments: fetched.comments,
    now: now ? new Date(now) : new Date(),
    checkedAt: checkedAt ? new Date(checkedAt) : null,
  })

  rmSync(out, { recursive: true, force: true })
  const write = (path, text) => {
    mkdirSync(dirname(join(out, path)), { recursive: true })
    writeFileSync(join(out, path), text)
  }
  // the website's header and footer, as the monorepo wrote them beside the builder
  const site = JSON.parse(readFileSync(join(HERE, 'site.json'), 'utf8'))
  write('index.html', renderHome(model, site))
  write('incidents/index.html', renderIncidents(model, site))
  for (const incident of model.incidents) write(`incidents/${incident.number}/index.html`, renderIncident(model, site, incident))
  write('404.html', renderNotFound(model, site))
  write('status.json', statusJson(model))
  write('feed.atom', atomFeed(model))
  write('.nojekyll', '')
  cpSync(join(HERE, 'assets'), join(out, 'assets'), { recursive: true })
  return model
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = args(process.argv.slice(2))
  if (!a.repo || !a.out) {
    console.error('usage: node page/build.mjs --repo <dir> --out <dir> [--data file] [--dump file] [--checked-at ISO] [--now ISO]')
    process.exit(1)
  }
  build({ repo: a.repo, out: a.out, data: a.data, dump: a.dump, checkedAt: a['checked-at'], now: a.now })
    .then((model) => console.log(`status page: ${model.overall.headline}; ${model.monitors.length} monitors, ${model.incidents.length} incidents → ${a.out}`))
    .catch((err) => {
      console.error(err)
      process.exit(1)
    })
}
