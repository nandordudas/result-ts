// Results across a thread boundary (worker_threads; the same applies to postMessage in browsers).
// Class instances do not survive structured clone, so the worker sends `toJSON()` and the
// client validates with `Result.isJSON` before `Result.fromJSON`.
// Shows: Promise.withResolvers for request/response correlation, `await using` for the worker.
import type { Worker } from 'node:worker_threads'

import { err, Result } from '@nandordudas/result-ts'
import type { AsyncResult, ResultJSON } from '@nandordudas/result-ts'
import type { ComputeError } from './worker.thread.ts'

/** Failures of the channel itself, as opposed to the computation. */
export type ClientError =
  | { type: 'Protocol'; received: unknown }
  | { type: 'WorkerFailed'; cause: unknown }
  | { type: 'WorkerClosed' }

/** Settles the promise of one pending call. */
type Reply = (result: Result<number, ComputeError | ClientError>) => void

/** Calls `factorial` in a worker thread and correlates replies by id. Owns the worker: dispose it with `await using`. */
export class FactorialClient implements AsyncDisposable {
  readonly #worker: Worker
  readonly #pending = new Map<number, Reply>()
  #nextId = 0
  /** Why the worker is gone; once set, no reply can arrive any more. */
  #closed: ClientError | undefined

  constructor(worker: Worker) {
    this.#worker = worker
    // #region receive
    worker.on('message', (msg: { id: number; result: unknown }) => {
      const reply = this.#pending.get(msg.id)
      this.#pending.delete(msg.id)
      reply?.(
        Result.isJSON(msg.result)
          ? // Shape checked above; payload types are the worker's contract (same repo, same types).
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion
            Result.fromJSON(msg.result as ResultJSON<number, ComputeError>)
          : err({ type: 'Protocol', received: msg.result }),
      )
    })
    // #endregion receive
    worker.on('error', cause => this.#close({ type: 'WorkerFailed', cause }))
    worker.on('exit', () => this.#close({ type: 'WorkerClosed' })) // also process.exit() in the worker: no 'error' event
  }

  // #region call
  /** Computes `n!` in the worker. Fails at once when the worker is already gone. */
  async factorial(n: number): AsyncResult<number, ComputeError | ClientError> {
    if (this.#closed) return err(this.#closed)
    // withResolvers: the promise is settled later by the "message" listener, not inside an executor.
    const { promise, resolve } = Promise.withResolvers<Result<number, ComputeError | ClientError>>()
    const id = this.#nextId++
    this.#pending.set(id, resolve)
    this.#worker.postMessage({ id, n })
    return promise
  }
  // #endregion call

  // #region close
  /** Fails every pending call. The first reason wins: a crash emits 'error', then 'exit'. */
  #close(reason: ClientError): void {
    this.#closed ??= reason
    for (const reply of this.#pending.values()) reply(err(this.#closed))
    this.#pending.clear()
  }
  // #endregion close

  /** Stops the worker; calls still in flight resolve to `WorkerClosed`. */
  async [Symbol.asyncDispose](): Promise<void> {
    this.#close({ type: 'WorkerClosed' })
    await this.#worker.terminate()
  }
}
