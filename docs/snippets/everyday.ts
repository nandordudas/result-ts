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
// Works with localStorage, sessionStorage or anything with getItem.
function readSaved<T>(storage: Pick<Storage, 'getItem'>, key: string, fallback: T): T {
  const text = storage.getItem(key)
  if (text === null) return fallback
  return tryCatch(() => JSON.parse(text) as T) // corrupted JSON must not break the page
    .unwrapOr(fallback)
}

const saved = new Map([['theme', '{"dark":tru']]) // truncated write
const theme = readSaved({ getItem: k => saved.get(k) ?? null }, 'theme', { dark: false }) // { dark: false }
// #endregion storage

// #region env
// The first missing variable is the Err: fail at startup, not at the first request.
const required = (env: Record<string, string | undefined>, name: string) =>
  env[name] ? ok(env[name]) : err({ type: 'MissingEnv', name })

const env = { DATABASE_URL: 'postgres://localhost/app', PORT: '8080' }
const config = all({
  databaseUrl: required(env, 'DATABASE_URL'),
  port: required(env, 'PORT')
    .map(Number),
}) // Ok({ databaseUrl: 'postgres://…', port: 8080 })
// #endregion env

// #region date
function parseDate(text: string): Result<Date, { type: 'InvalidDate'; text: string }> {
  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? err({ type: 'InvalidDate', text }) : ok(date)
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

export { config, due, getJson, greeting, page, theme }
