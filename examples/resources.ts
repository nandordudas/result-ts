// Acquire several resources where each acquisition can fail.
// DisposableStack + Result.gen: if a later acquisition fails, the earlier ones are released;
// on success, `stack.move()` hands ownership to the caller, who releases them with `using`.
import { err, ok, Result } from '@nandordudas/result-ts'

/** A service that could not be reached. */
export type ConnectError = { type: 'ConnectFailed'; target: string }

/** A fake connection that logs when it opens and closes. */
export class Connection implements Disposable {
  readonly target: string
  readonly #log: string[]

  constructor(target: string, log: string[]) {
    this.target = target
    this.#log = log
    log.push(`open ${target}`)
  }

  /** Closes the connection. */
  [Symbol.dispose](): void {
    this.#log.push(`close ${this.target}`)
  }
}

/** Opens a connection, or fails when `target` is listed in `down`. */
export const connect = (target: string, log: string[], down: ReadonlySet<string>): Result<Connection, ConnectError> =>
  down.has(target) ? err({ type: 'ConnectFailed', target }) : ok(new Connection(target, log))

/** All connections, owned by one disposable. */
export type Services = Disposable & { db: Connection; cache: Connection; queue: Connection }

/** Opens every service, or closes the ones already open and returns the first failure. */
export function openServices(log: string[], down: ReadonlySet<string> = new Set()): Result<Services, ConnectError> {
  return Result.gen(function* () {
    using stack = new DisposableStack()
    const db = stack.use(yield* connect('db', log, down))
    const cache = stack.use(yield* connect('cache', log, down))
    const queue = stack.use(yield* connect('queue', log, down))

    // Success: take everything off `stack` so leaving this scope does not close it.
    const owned = stack.move()
    return ok({ db, cache, queue, [Symbol.dispose]: () => owned.dispose() })
  })
}

/**
 * Sync `using` for scoped side effects: a timing span that always ends, even on early Err.
 */
export class Span implements Disposable {
  readonly #name: string
  readonly #log: string[]
  readonly #start = performance.now()

  constructor(name: string, log: string[]) {
    this.#name = name
    this.#log = log
    log.push(`span start ${name}`)
  }

  /** Ends the span and logs its duration. */
  [Symbol.dispose](): void {
    this.#log.push(`span end ${this.#name} (${(performance.now() - this.#start).toFixed(0)}ms)`)
  }
}

/** Uses the services inside a span; both are released on every path. */
export function handleRequest(log: string[], down: ReadonlySet<string> = new Set()) {
  return Result.gen(function* () {
    using _span = new Span('handleRequest', log)
    using services = yield* openServices(log, down)
    log.push(`query ${services.db.target}`)
    return ok('200 OK')
  })
}
