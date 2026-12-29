import { all, err, fromAsync, ok, ResultPromise, tryCatch } from '@nandordudas/result-ts'
import type { AsyncResult, Result } from '@nandordudas/result-ts'

// #region query
// ?page=3 → 3, missing → 1, ?page=abc → Err
function pageParam(params: URLSearchParams): Result<number, { type: 'BadPage'; raw: string }> {
  const raw = params.get('page') ?? '1'
  const page = Number(raw)
  return Number.isInteger(page) && page > 0 ? ok(page) : err({ type: 'BadPage', raw })
}

const page = pageParam(new URLSearchParams('page=3'))
  .unwrapOr(1) // 3
// #endregion query

// #region find
type User = { id: string; name: string }

function findUser(users: User[], id: string): Result<User, { type: 'UserNotFound'; id: string }> {
  const user = users.find(u => u.id === id)
  return user ? ok(user) : err({ type: 'UserNotFound', id })
}

const greeting = findUser([{ id: 'u1', name: 'Ada' }], 'u2')
  .match({ ok: u => `Hi ${u.name}`, err: e => `No user ${e.id}` }) // 'No user u2'
// #endregion find

// #region storage
// `text` is what localStorage.getItem(key) returned: null when nothing was saved.
function readSaved<T>(text: string | null, isValid: (value: unknown) => value is T, fallback: T): T {
  if (text === null) return fallback
  const value = tryCatch((): unknown => JSON.parse(text)) // corrupted JSON must not break the page
    .unwrapOr(undefined)
  return isValid(value) ? value : fallback // nor must valid JSON of another shape
}

type Theme = { dark: boolean }
const isTheme = (value: unknown): value is Theme =>
  typeof value === 'object' && value !== null && 'dark' in value && typeof value.dark === 'boolean'

const theme = readSaved('{"dark":tru', isTheme, { dark: false }) // truncated write → { dark: false }
// #endregion storage

// #region env
// The first missing or invalid variable is the Err: fail at startup, not at the first request.
const required = (env: Record<string, string | undefined>, name: string) =>
  env[name] ? ok(env[name]) : err({ type: 'MissingEnv', name })
const toPort = (raw: string) =>
  /^\d+$/.test(raw) && +raw > 0 && +raw < 65_536 ? ok(Number(raw)) : err({ type: 'InvalidEnv', name: 'PORT', raw })

const env = { DATABASE_URL: 'postgres://localhost/app', PORT: '8080' }
const config = all({
  databaseUrl: required(env, 'DATABASE_URL'),
  port: required(env, 'PORT')
    .andThen(toPort), // PORT=abc → Err, not Ok(NaN)
}) // Ok({ databaseUrl: 'postgres://…', port: 8080 })
// #endregion env

// #region date
function parseDate(text: string): Result<Date, { type: 'InvalidDate'; text: string }> {
  const date = new Date(text)
  const isDay = /^\d{4}-\d\d-\d\d$/.test(text) && !Number.isNaN(date.getTime())
  // 2026-02-30 would become 2 March: the text must come back unchanged
  return isDay && date.toISOString().startsWith(text) ? ok(date) : err({ type: 'InvalidDate', text })
}

const due = parseDate('2026-12-24')
  .map(d => d.toUTCString()) // Ok('Thu, 24 Dec 2026 00:00:00 GMT')
// #endregion date

// #region fetch
type FetchError = { type: 'Network' } | { type: 'Status'; status: number } | { type: 'BadJson' }

function getJson(url: string): AsyncResult<unknown, FetchError> {
  return ResultPromise.from(fromAsync(() => fetch(url), (): FetchError => ({ type: 'Network' })))
    .andThen(res => (res.ok ? ok(res) : err<FetchError>({ type: 'Status', status: res.status })))
    .andThen(res => fromAsync(() => res.json() as Promise<unknown>, (): FetchError => ({ type: 'BadJson' })))
}
// #endregion fetch

export { config, due, getJson, greeting, isTheme, page, parseDate, readSaved, theme, toPort }
