// Typed request/response over Web Workers (or any MessagePort, such as one to an iframe). One client per channel:
// on a BroadcastChannel, every client would also receive the replies to the others.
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
export type RpcError = { type: 'Timeout'; ms: number } | { type: 'Protocol'; received: unknown } | { type: 'Closed' } | { type: 'Crashed' }

/** What the worker posts back: the request id and the plain form of the Result, or `crashed` after a defect. */
type Envelope = { id: number; result?: unknown; crashed?: true }

/** Worker side: run the handler and send back the plain form of its Result. */
export function serve<Req, T, E>(endpoint: Endpoint, handler: (request: Req) => Result<T, E> | AsyncResult<T, E>) {
  const listener = async (event: MessageLike<{ id: number; request: Req }>) => {
    const { id, request } = event.data
    try {
      const result = await handler(request)
      endpoint.postMessage({ id, result: result.toJSON() } satisfies Envelope)
    } catch (defect) {
      endpoint.postMessage({ id, crashed: true } satisfies Envelope) // no details: the client only needs to stop waiting
      throw defect // still a bug: let the worker report it
    }
  }
  endpoint.addEventListener('message', listener)
  endpoint.start?.()
  return () => endpoint.removeEventListener('message', listener)
}

/** Reads a reply. Only the shape is checked; the payload types are the worker's contract. */
function readReply<T, E>({ result, crashed }: Envelope): Result<T, E | RpcError> {
  if (crashed) return err({ type: 'Crashed' })
  return Result.isJSON(result)
    ? Result.fromJSON(result as ResultJSON<T, E>)
    : err({ type: 'Protocol', received: result })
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
    const { id } = event.data
    const settle = this.#pending.get(id)
    this.#pending.delete(id)
    settle?.(readReply(event.data))
  }

  /** Sends one request. Resolves to the handler's Result, or to an RpcError on timeout, crash, bad reply or dispose. */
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
