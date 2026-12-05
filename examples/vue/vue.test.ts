import { describe, expect, it } from 'vitest'
// @vitest-environment happy-dom
import { createApp, nextTick } from 'vue'

import { err, ok } from '../../src/result.ts'
import { useAsyncResult } from './useAsyncResult.ts'
import { UserCard } from './UserCard.ts'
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
    const offline = mount(async () => err({ type: 'Network' }))
    await flush()
    expect(notFound.querySelector('.error')?.textContent).toBe('No user #9')
    expect(offline.querySelector('.error')?.textContent).toBe('Offline — try again')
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
})
