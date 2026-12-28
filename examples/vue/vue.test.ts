import { afterEach, describe, expect, it, vi } from 'vitest'
// @vitest-environment happy-dom
import { createApp, h, nextTick, ref } from 'vue'

import { err, ok } from '@nandordudas/result-ts'
import { useAsyncResult } from './useAsyncResult.ts'
import { fetchUser, UserCard } from './UserCard.ts'
import type { FetchUser } from './UserCard.ts'

const flush = async () => {
  await new Promise(resolve => setTimeout(resolve, 0))
  await nextTick()
}

function mount(load: FetchUser, id = 1) {
  const el = document.createElement('div')
  createApp(UserCard, { id, load }).mount(el)
  return el
}

describe('Vue', () => {
  it('UserCard renders loading, then the user', async () => {
    const el = mount(async () => ok({ id: 1, name: 'Ada' }))
    expect(el.textContent).toBe('Loading…')
    await flush()
    expect(el.querySelector('.user')?.textContent).toBe('Ada')
  })

  it('UserCard renders each tagged error', async () => {
    const notFound = mount(async id => err({ type: 'NotFound', id }), 9)
    const server = mount(async () => err({ type: 'HttpStatus', status: 500 }))
    const offline = mount(async () => err({ type: 'Network' }))
    await flush()
    expect(notFound.querySelector('.error')?.textContent).toBe('No user #9')
    expect(server.querySelector('.error')?.textContent).toBe('Server error (500)')
    expect(offline.querySelector('.error')?.textContent).toBe('Offline - try again')
  })

  it('a load that rejects is shown and reaches the error handler of the app', async () => {
    const boom = new Error('bug')
    const el = document.createElement('div')
    const app = createApp(UserCard, { id: 1, load: () => Promise.reject(boom) })
    const errorHandler = vi.fn()
    app.config.errorHandler = errorHandler
    app.mount(el)
    await flush()
    expect(el.textContent).toBe('Something went wrong')
    expect(errorHandler.mock.calls.map(([error]) => error)).toStrictEqual([boom])
  })

  it('UserCard loads again when the id changes', async () => {
    const id = ref(1)
    const load: FetchUser = async n => ok({ id: n, name: `User ${n}` })
    const el = document.createElement('div')
    createApp(() => h(UserCard, { id: id.value, load })).mount(el)
    await flush()
    id.value = 2
    await flush()
    expect(el.querySelector('.user')?.textContent).toBe('User 2')
  })

  it('useAsyncResult drops responses from superseded runs', async () => {
    const resolvers: Array<(v: number) => void> = []
    const { data, run } = useAsyncResult(
      (_n: number) =>
        new Promise<ReturnType<typeof ok<number>>>(resolve => {
          resolvers.push(v => resolve(ok(v)))
        }),
    )
    const first = run(1)
    const second = run(2)
    resolvers[1]?.(2) // newer run finishes first
    resolvers[0]?.(1) // stale response arrives later
    await Promise.all([first, second])
    expect(data.value).toBe(2)
  })

  describe('fetchUser', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })
    const respond = (status: number, body = '{}') => vi.stubGlobal('fetch', async () => new Response(body, { status }))

    it('2xx → Ok(user)', async () => {
      respond(200, '{"id":1,"name":"Ada"}')
      expect((await fetchUser(1)).unwrap()).toStrictEqual({ id: 1, name: 'Ada' })
    })

    it('404 → NotFound, other statuses → HttpStatus', async () => {
      respond(404)
      expect((await fetchUser(7)).unwrapErr()).toStrictEqual({ type: 'NotFound', id: 7 })
      respond(500)
      expect((await fetchUser(7)).unwrapErr()).toStrictEqual({ type: 'HttpStatus', status: 500 })
    })

    it('a rejected fetch → Network', async () => {
      vi.stubGlobal('fetch', async () => {
        throw new TypeError('Failed to fetch')
      })
      expect((await fetchUser(1)).unwrapErr()).toStrictEqual({ type: 'Network' })
    })
  })
})
