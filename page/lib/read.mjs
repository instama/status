/** What the page is built from: the status repository's files, and its issues and comments from GitHub's API. */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Upptime's `history/<slug>.yml`: flat `key: value` lines. */
export function readHistoryFile(text) {
  const out = {}
  for (const line of text.split('\n')) {
    const m = /^([A-Za-z]+):\s*(.*)$/.exec(line)
    if (m) out[m[1]] = m[2].trim()
  }
  if (out.responseTime) out.responseTime = Number(out.responseTime)
  if (out.code) out.code = Number(out.code)
  return out
}

export function readHistory(repoDir, monitors) {
  const out = {}
  for (const m of monitors) {
    const file = join(repoDir, 'history', `${m.slug}.yml`)
    if (existsSync(file)) out[m.slug] = readHistoryFile(readFileSync(file, 'utf8'))
  }
  return out
}

async function fetchAll(url, token) {
  const items = []
  let next = url
  while (next) {
    const res = await fetch(next, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
      signal: AbortSignal.timeout(30_000),
    })
    if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${next}`)
    items.push(...(await res.json()))
    next = /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') ?? '')?.[1] ?? null
  }
  return items
}

const issueNumber = (url) => Number(/\/issues\/(\d+)$/.exec(url ?? '')?.[1])

/** Every issue (not pull requests) and every issue comment of the repository, only the fields the page reads. */
export async function fetchIssues(repo, token) {
  const base = `https://api.github.com/repos/${repo}`
  const [issues, comments] = await Promise.all([
    fetchAll(`${base}/issues?state=all&per_page=100`, token),
    fetchAll(`${base}/issues/comments?per_page=100`, token),
  ])
  return {
    issues: issues
      .filter((i) => !i.pull_request)
      .map((i) => ({
        number: i.number,
        title: i.title,
        body: i.body ?? '',
        state: i.state,
        labels: i.labels.map((l) => (typeof l === 'string' ? l : l.name)),
        created_at: i.created_at,
        closed_at: i.closed_at,
        author_association: i.author_association,
        user: { login: i.user?.login },
        html_url: i.html_url,
      })),
    comments: comments.map((c) => ({
      issue_number: issueNumber(c.issue_url),
      body: c.body ?? '',
      created_at: c.created_at,
      author_association: c.author_association,
      user: { login: c.user?.login },
    })),
  }
}
