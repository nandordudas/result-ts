// Scans every page of the built site with axe-core, in light and dark mode: `pnpm docs:build && pnpm docs:a11y [filter]`.
// Needs Chrome; set CHROME to its path if it is not in the usual place. Not part of CI.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const SITE = 'http://localhost:4397'
const DEBUG = 'http://localhost:9397'
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const TABS = 6

/** Known and accepted: the consent banner comes before the skip link, and VitePress's own page footer and 404 page. */
const ACCEPTED = ['region', 'landmark-no-duplicate-contentinfo', 'landmark-unique', 'label-content-name-mismatch']

type Job = { page: string; mode: 'light' | 'dark' }
type Violation = { id: string; nodes: { target: string[] }[] }

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const sitemap = readFileSync(new URL('../docs/.vitepress/dist/sitemap.xml', import.meta.url), 'utf8')
const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url = '']) => new URL(url).pathname)
const jobs: Job[] = [...pages, '/no-such-page']
  .filter(page => page.includes(process.argv[2] ?? ''))
  .flatMap(page => [{ page, mode: 'light' } as const, { page, mode: 'dark' } as const])

/** Waits until a server answers. */
async function ready(url: string): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (await fetch(url).catch(() => false)) return
    await sleep(250)
  }
  throw new Error(`No answer from ${url}`)
}

/** Opens a tab and returns a function that sends it commands of the DevTools protocol. */
async function openTab() {
  const response = await fetch(`${DEBUG}/json/new?about:blank`, { method: 'PUT' })
  const { webSocketDebuggerUrl } = (await response.json()) as { webSocketDebuggerUrl: string }
  const socket = new WebSocket(webSocketDebuggerUrl)
  await once(socket, 'open')
  const waiting = new Map<number, (result: any) => void>()
  socket.addEventListener('message', ({ data }) => {
    const { id, result } = JSON.parse(String(data)) as { id: number; result: unknown }
    waiting.get(id)?.(result)
  })
  let last = 0
  return (method: string, params: object = {}) =>
    new Promise<any>(resolve => {
      waiting.set(++last, resolve)
      socket.send(JSON.stringify({ id: last, method, params }))
    })
}

type Send = Awaited<ReturnType<typeof openTab>>

async function evaluate(send: Send, expression: string): Promise<any> {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  })
  if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails))
  return result.value
}

async function scan(send: Send, { page, mode }: Job): Promise<Violation[]> {
  const features = [
    { name: 'prefers-reduced-motion', value: 'reduce' },
    { name: 'prefers-color-scheme', value: mode },
  ]
  await send('Emulation.setEmulatedMedia', { features })
  await send('Page.navigate', { url: SITE + page })
  await sleep(1_100)
  // The walkthrough loads when it comes into view.
  if (await evaluate(send, `[...document.querySelectorAll('.wrap-story')].map(e => e.scrollIntoView()).length`))
    await sleep(2_500)
  await evaluate(send, `${axe};0`)
  const isDark = await evaluate(send, `document.documentElement.classList.contains('dark')`)
  if (isDark !== (mode === 'dark')) throw new Error(`${page} is not in ${mode} mode`)
  return evaluate(
    send,
    `axe.run(document, { iframes: false, resultTypes: ['violations'] })
      .then(r => r.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ target: n.target })) })))`,
  )
}

/** Scans until no job is left; returns how many elements have a problem. */
async function work(): Promise<number> {
  const send = await openTab()
  let count = 0
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const violations = await scan(send, job)
    for (const { id, nodes } of violations.filter(violation => !ACCEPTED.includes(violation.id))) {
      count += nodes.length
      console.error(`✗ ${job.page} (${job.mode}) ${id}:\n${nodes.map(n => `    ${n.target.join(' ')}`).join('\n')}`)
    }
  }
  return count
}

async function main(): Promise<void> {
  const total = jobs.length
  const profile = mkdtempSync(join(tmpdir(), 'result-ts-a11y-'))
  const server = spawn('pnpm', ['exec', 'vitepress', 'preview', 'docs', '--port', '4397'], { detached: true })
  // Nothing but the site: the scan must not depend on other hosts, or send them anything.
  const chrome = spawn(CHROME, [
    '--headless=new',
    '--remote-debugging-port=9397',
    `--user-data-dir=${profile}`,
    '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost',
    'about:blank',
  ])
  try {
    await Promise.all([ready(SITE), ready(`${DEBUG}/json`)])
    const counts = await Promise.all(Array.from({ length: TABS }, work))
    const failures = counts.reduce((sum, count) => sum + count, 0)
    console.log(`${total} scans, ${failures} new problems`)
    process.exitCode = failures > 0 ? 1 : 0
  } finally {
    process.kill(-server.pid!) // the group: pnpm and the server it has started
    chrome.kill()
    await once(chrome, 'exit')
    removeProfile(profile)
  }
}

/** Chrome's child processes may still write there. A folder left behind says nothing about the pages. */
function removeProfile(profile: string): void {
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
  } catch (error) {
    console.warn(`Could not delete ${profile}:`, error)
  }
}

void main().then(() => process.exit())
