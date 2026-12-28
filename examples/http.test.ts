import { once } from 'node:events'
import { createServer } from 'node:http'
import type { RequestListener } from 'node:http'
import type { AddressInfo } from 'node:net'

import { describe, expect, it } from 'vitest'

import { getJson, getUser, isTransient, withRetry } from './http.ts'

/** Local HTTP server; `await using` shuts it down, dropping in-flight requests (e.g. the slow one). */
async function serve(handler: RequestListener) {
  const server = createServer(handler)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    async [Symbol.asyncDispose]() {
      server.closeAllConnections()
      server.close()
      await once(server, 'close')
    },
  }
}

const json =
  (status: number, body: string): RequestListener =>
  (_req, res) => {
    res.writeHead(status, { 'content-type': 'application/json' }).end(body)
  }

describe('getJson', () => {
  it('parses a 200 body', async () => {
    await using server = await serve(json(200, '{"ok":1}'))
    expect((await getJson(server.url)).unwrap()).toStrictEqual({ ok: 1 })
  })

  it('non-2xx → HttpStatus', async () => {
    await using server = await serve(json(404, '{}'))
    expect((await getJson(server.url)).unwrapErr()).toStrictEqual({ type: 'HttpStatus', url: server.url, status: 404 })
  })

  it('malformed body → InvalidJson', async () => {
    await using server = await serve(json(200, '{oops'))
    expect((await getJson(server.url)).unwrapErr().type).toBe('InvalidJson')
  })

  it('slow server → Timeout', async () => {
    await using server = await serve(() => {}) // never responds
    expect((await getJson(server.url, { timeoutMs: 50 })).unwrapErr()).toStrictEqual({
      type: 'Timeout',
      url: server.url,
      ms: 50,
    })
  })

  it('caller abort → Aborted, not Timeout or Network', async () => {
    await using server = await serve(() => {})
    const controller = new AbortController()
    const pending = getJson(server.url, { signal: controller.signal })
    controller.abort()
    expect((await pending).unwrapErr()).toStrictEqual({ type: 'Aborted', url: server.url })
  })

  it('a caller abort is not retried', async () => {
    await using server = await serve(() => {})
    let attempts = 0
    const r = await withRetry(
      () => {
        attempts++
        return getUser(server.url, 1, { signal: AbortSignal.abort() })
      },
      { retries: 3, baseDelayMs: 1, isRetryable: isTransient },
    )
    expect(r.unwrapErr().type).toBe('Aborted')
    expect(attempts).toBe(1)
  })

  it('refused connection → Network', async () => {
    let url: string
    {
      await using server = await serve(json(200, '{}'))
      url = server.url
    } // closed: port now refuses
    expect((await getJson(url)).unwrapErr().type).toBe('Network')
  })
})

describe('getUser (fetch + decode)', () => {
  it('decodes a valid user', async () => {
    await using server = await serve(json(200, '{"id":1,"name":"Ada","email":"ada@example.com"}'))
    expect((await getUser(server.url, 1)).unwrap()).toStrictEqual({ id: 1, name: 'Ada', email: 'ada@example.com' })
  })

  it('reports the first bad field', async () => {
    await using server = await serve(json(200, '{"id":"1","name":"Ada"}'))
    expect((await getUser(server.url, 1)).unwrapErr()).toStrictEqual({
      type: 'Decode',
      path: '$.id',
      expected: 'number',
    })
  })

  it('non-object payload', async () => {
    await using server = await serve(json(200, 'null'))
    expect((await getUser(server.url, 1)).unwrapErr()).toStrictEqual({ type: 'Decode', path: '$', expected: 'object' })
  })
})

describe('withRetry', () => {
  it('retries transient errors until success', async () => {
    let calls = 0
    await using server = await serve((_req, res) => {
      calls++
      if (calls < 3) res.writeHead(503).end()
      else res.writeHead(200).end('{"id":7,"name":"Lin","email":"lin@example.com"}')
    })
    const r = await withRetry(() => getUser(server.url, 7), { retries: 3, baseDelayMs: 1, isRetryable: isTransient })
    expect(r.unwrap().name).toBe('Lin')
    expect(calls).toBe(3)
  })

  it('returns final errors immediately', async () => {
    let calls = 0
    await using server = await serve((_req, res) => {
      calls++
      res.writeHead(404).end()
    })
    const r = await withRetry(() => getUser(server.url, 1), { retries: 3, baseDelayMs: 1, isRetryable: isTransient })
    expect(r.unwrapErr().type).toBe('HttpStatus')
    expect(calls).toBe(1)
  })

  it('an abort ends the wait and returns the last error', async () => {
    await using server = await serve(json(503, ''))
    const controller = new AbortController()
    let attempts = 0
    const r = await withRetry(
      () => {
        attempts++
        setImmediate(() => controller.abort()) // the server has not answered yet, or the wait has begun
        return getJson(server.url)
      },
      { retries: 3, baseDelayMs: 60_000, maxDelayMs: 60_000, isRetryable: isTransient, signal: controller.signal },
    )
    expect(r.unwrapErr()).toStrictEqual({ type: 'HttpStatus', url: server.url, status: 503 })
    expect(attempts).toBe(1)
  })

  it('no wait is longer than `maxDelayMs`', async () => {
    let calls = 0
    await using server = await serve((_req, res) => {
      calls++
      res.writeHead(503).end()
    })
    // Without the limit, this test would time out.
    await withRetry(() => getJson(server.url), {
      retries: 2,
      baseDelayMs: 60_000,
      maxDelayMs: 1,
      isRetryable: isTransient,
    })
    expect(calls).toBe(3)
  })

  it('gives up after `retries` extra attempts', async () => {
    let calls = 0
    await using server = await serve((_req, res) => {
      calls++
      res.writeHead(429).end()
    })
    const r = await withRetry(() => getJson(server.url), { retries: 2, baseDelayMs: 1, isRetryable: isTransient })
    expect(r.unwrapErr()).toStrictEqual({ type: 'HttpStatus', url: server.url, status: 429 })
    expect(calls).toBe(3)
  })
})
