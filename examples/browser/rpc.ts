// Typed request/response over Web Workers (or any MessagePort: iframes, BroadcastChannel ports).
// The worker side answers with result.toJSON(); the client validates and rebuilds the Result,
// times out slow calls, and fails pending calls when disposed - no promise is left hanging.
//
// Browser usage:
//   const worker = new Worker(new URL('./image.worker.ts', import.meta.url), { type: 'module' })
//   using images = new RpcClient<ResizeRequest, Blob, ResizeError>(worker)
//   const thumb = await images.call({ file, width: 320 })
//
//   // image.worker.ts
//   serve(globalThis, request => resize(request))
import { err, Result } from '@nandordudas/result-ts'
import type { AsyncResult, ResultJSON } from '@nandordudas/result-ts'

/** The part of MessageEvent used here (works for Worker, MessagePort and the worker global scope). */
export type MessageLike<T = unknown> = { data: T }

/** The subset of Worker / MessagePort / DedicatedWorkerGlobalScope used here. */
export interface Endpoint {
  postMessage: (message: unknown) => void
  addEventListener: (type: 'message', listener: (event: MessageLike<any>) => void) => void
  removeEventListener: (type: 'message', listener: (event: MessageLike<any>) => void) => void
  start?: () => void // MessagePort needs start() when using addEventListener
  terminate?: () => void // Worker
  close?: () => void // MessagePort
}

/** Failures of the channel itself, added to the handler's own errors. */
export type RpcError = { type: 'Timeout'; ms: number } | { type: 'Protocol'; received: unknown } | { type: 'Closed' }

/** What the worker posts back: the request id and the plain form of the Result. */
type Envelope = { id: number; result: unknown }

/** Worker side: run the handler and send back the plain form of its Result. */
export function serve<Req, T, E>(endpoint: Endpoint, handler: (request: Req) => Result<T, E> | AsyncResult<T, E>) {
  const listener = async (event: MessageLike<{ id: number; request: Req }>) => {
    const result = await handler(event.data.request)
    endpoint.postMessage({ id: event.data.id, result: result.toJSON() } satisfies Envelope)
  }
  endpoint.addEventListener('message', listener)
  endpoint.start?.()
  return () => endpoint.removeEventListener('message', listener)
}

/** Client side: `call` posts a request and resolves with the matching reply. Owns the endpoint: dispose it with `using`. */
export class RpcClient<Req, T, E> implements Disposable {
  readonly #endpoint: Endpoint
  readonly #timeoutMs: number
  readonly #pending = new Map<number, (result: Result<T, E | RpcError>) => void>()
  #nextId = 0
  #closed = false

  constructor(endpoint: Endpoint, { timeoutMs = 10_000 }: { timeoutMs?: number } = {}) {
    this.#endpoint = endpoint
    this.#timeoutMs = timeoutMs
    endpoint.addEventListener('message', this.#onMessage)
    endpoint.start?.()
  }

  readonly #onMessage = (event: MessageLike<Envelope>) => {
    const { id, result } = event.data
    const settle = this.#pending.get(id)
    this.#pending.delete(id)
    // Shape checked here; the payload types are the worker's contract.
    settle?.(
      Result.isJSON(result) ? Result.fromJSON(result as ResultJSON<T, E>) : err({ type: 'Protocol', received: result }),
    )
  }

  /** Sends one request. Resolves to the handler's Result, or to an RpcError on timeout, bad reply or dispose. */
  call(request: Req): AsyncResult<T, E | RpcError> {
    if (this.#closed) return Promise.resolve(err({ type: 'Closed' }))
    const id = this.#nextId++
    this.#endpoint.postMessage({ id, request }) // first: if it throws (not cloneable), no timer or entry is left behind
    const { promise, resolve } = Promise.withResolvers<Result<T, E | RpcError>>()
    const timer = setTimeout(() => {
      this.#pending.delete(id)
      resolve(err({ type: 'Timeout', ms: this.#timeoutMs }))
    }, this.#timeoutMs)
    this.#pending.set(id, result => {
      clearTimeout(timer)
      resolve(result)
    })
    return promise
  }

  /** Closes the endpoint; calls still in flight resolve to `Closed`. */
  [Symbol.dispose](): void {
    this.#closed = true
    this.#endpoint.removeEventListener('message', this.#onMessage)
    this.#endpoint.terminate?.()
    this.#endpoint.close?.()
    for (const settle of this.#pending.values()) settle(err({ type: 'Closed' }))
    this.#pending.clear()
  }
}
