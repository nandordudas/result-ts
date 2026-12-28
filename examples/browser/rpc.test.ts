import { describe, expect, it, vi } from 'vitest'

import { err, ok } from '@nandordudas/result-ts'
import { RpcClient, serve } from './rpc.ts'
import type { Endpoint, MessageLike } from './rpc.ts'

type Req = { a: number; b: number }
type DivError = { type: 'DivisionByZero' }

// MessageChannel has the same message API as a Worker: port2 plays the worker.
function channel() {
  const { port1, port2 } = new MessageChannel()
  return { client: port1 as unknown as Endpoint, worker: port2 as unknown as Endpoint }
}

describe('RpcClient over a MessagePort', () => {
  it('round-trips Ok and tagged Err', async () => {
    const { client, worker } = channel()
    serve<Req, number, DivError>(worker, ({ a, b }) => (b === 0 ? err({ type: 'DivisionByZero' }) : ok(a / b)))
    using rpc = new RpcClient<Req, number, DivError>(client)
    const [six, zero] = await Promise.all([rpc.call({ a: 12, b: 2 }), rpc.call({ a: 1, b: 0 })])
    expect(six.unwrap()).toBe(6)
    expect(zero.unwrapErr()).toStrictEqual({ type: 'DivisionByZero' })
    worker.close?.()
  })

  it('async handlers work', async () => {
    const { client, worker } = channel()
    serve<Req, number, never>(worker, async ({ a, b }) => ok(a + b))
    using rpc = new RpcClient<Req, number, never>(client)
    expect((await rpc.call({ a: 1, b: 2 })).unwrap()).toBe(3)
    worker.close?.()
  })

  it('slow worker → Timeout', async () => {
    const { client, worker } = channel()
    using rpc = new RpcClient<Req, number, never>(client, { timeoutMs: 30 })
    expect((await rpc.call({ a: 1, b: 1 })).unwrapErr()).toStrictEqual({ type: 'Timeout', ms: 30 })
    worker.close?.()
  })

  it('malformed reply → Protocol', async () => {
    const { client, worker } = channel()
    worker.addEventListener('message', (e: MessageLike<{ id: number }>) =>
      worker.postMessage({ id: e.data.id, result: 42 }),
    )
    worker.start?.()
    using rpc = new RpcClient<Req, number, never>(client)
    expect((await rpc.call({ a: 1, b: 1 })).unwrapErr()).toStrictEqual({ type: 'Protocol', received: 42 })
    worker.close?.()
  })

  it('a handler that throws → Crashed for the client, and the defect still surfaces in the worker', async () => {
    const boom = new Error('bug')
    let deliver: (event: MessageLike) => unknown = () => {}
    const postMessage = vi.fn()
    serve({ postMessage, addEventListener: (_, listener) => (deliver = listener), removeEventListener: vi.fn() }, () => {
      throw boom
    })
    await expect(deliver({ data: { id: 7, request: {} } })).rejects.toBe(boom)
    expect(postMessage).toHaveBeenCalledExactlyOnceWith({ id: 7, crashed: true })

    const { client, worker } = channel()
    worker.addEventListener('message', (e: MessageLike<{ id: number }>) =>
      worker.postMessage({ id: e.data.id, crashed: true }),
    )
    worker.start?.()
    using rpc = new RpcClient<Req, number, never>(client)
    expect((await rpc.call({ a: 1, b: 1 })).unwrapErr()).toStrictEqual({ type: 'Crashed' })
    worker.close?.()
  })

  it('dispose fails calls in flight with Closed', async () => {
    const { client, worker } = channel()
    const rpc = new RpcClient<Req, number, never>(client)
    const pending = rpc.call({ a: 1, b: 1 })
    rpc[Symbol.dispose]()
    expect((await pending).unwrapErr()).toStrictEqual({ type: 'Closed' })
    worker.close?.()
  })

  it('a call after dispose fails at once with Closed', async () => {
    const { client, worker } = channel()
    const rpc = new RpcClient<Req, number, never>(client, { timeoutMs: 50 })
    rpc[Symbol.dispose]()
    expect((await rpc.call({ a: 1, b: 1 })).unwrapErr()).toStrictEqual({ type: 'Closed' })
    worker.close?.()
  })

  it('a request that cannot be cloned throws and leaves no timer behind', () => {
    vi.useFakeTimers()
    try {
      const { client, worker } = channel()
      using rpc = new RpcClient<() => void, number, never>(client)
      expect(() => void rpc.call(() => {})).toThrow()
      expect(vi.getTimerCount()).toBe(0)
      worker.close?.()
    } finally {
      vi.useRealTimers()
    }
  })
})
