// The decorators of decorators.ts in use, and the same method without them.
// The `@` syntax needs a compiler: neither Node nor browsers run it as it is.
import { err, ok, Result, ResultPromise } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'

import { catching, catchingAsync, retrying, tapErr } from './decorators.ts'
import { withRetry } from './http.ts'

/** A team as the database returns it. */
export type Team = { id: string; name: string }
/** No team has this id. */
export type NotFound = { type: 'NotFound'; id: string }
/** The database did not answer. Worth another try. */
export type Unavailable = { type: 'Unavailable' }
/** The text is not JSON. */
export type InvalidJson = { type: 'InvalidJson' }

/** What the database client throws when the connection is lost. */
export class ConnectionError extends Error {}

/** A client that knows nothing about Results: `undefined` for no team, an exception for no connection. */
export type Db = { find: (id: string) => Promise<Team | undefined> }

// #region mappers
// Both name the one failure they expect. Everything else is a bug and is thrown again.
const invalidJson = (thrown: unknown): InvalidJson => {
  if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
  throw thrown
}
const unavailable = (thrown: unknown): Unavailable => {
  if (thrown instanceof ConnectionError) return { type: 'Unavailable' }
  throw thrown
}
// #endregion mappers

const isTransient = (e: NotFound | Unavailable): boolean => e.type === 'Unavailable'
const warn = (error: unknown, method: string): void => console.warn(`${method} failed`, error)

// #region decorated
/** Teams from a database, with decorators. */
export class Teams {
  readonly #db: Db

  constructor(db: Db) {
    this.#db = db
  }

  @catching(invalidJson)
  parse(text: string): Result<unknown, InvalidJson> {
    return ok(JSON.parse(text))
  }

  // Applied from the bottom up: catch, then retry, then log what is left.
  @tapErr(warn)
  @retrying({ retries: 2, baseDelayMs: 10, isRetryable: isTransient })
  @catchingAsync(unavailable)
  async load(id: string): AsyncResult<Team, NotFound | Unavailable> {
    const team = await this.#db.find(id)
    return team ? ok(team) : err({ type: 'NotFound', id })
  }
}
// #endregion decorated

// #region plain
/** The same without decorators. `signal` ends the retries of one call: a decorator cannot take it. */
export class PlainTeams {
  readonly #db: Db

  constructor(db: Db) {
    this.#db = db
  }

  load(id: string, signal?: AbortSignal): AsyncResult<Team, NotFound | Unavailable> {
    const attempt = () =>
      ResultPromise.from(Result.fromAsync(() => this.#db.find(id), unavailable))
        .andThen(team => (team ? ok(team) : err({ type: 'NotFound', id })))
    const options = { retries: 2, baseDelayMs: 10, isRetryable: isTransient, ...(signal && { signal }) }
    return ResultPromise.from(withRetry(attempt, options))
      .inspectErr(e => warn(e, 'load'))
  }
}
// #endregion plain
