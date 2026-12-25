// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { err, ok } from '@nandordudas/result-ts'
import { UserCard } from './UserCard.tsx'
import type { FetchUser } from './UserCard.tsx'

afterEach(() => {
  cleanup()
})

describe('React', () => {
  it('renders loading, then the user', async () => {
    render(<UserCard id={1} load={async () => ok({ id: 1, name: 'Ada' })} />)
    expect(screen.getByText('Loading…')).toBeTruthy()
    expect((await screen.findByText('Ada')).className).toBe('user')
  })

  it('renders tagged errors', async () => {
    render(<UserCard id={9} load={async id => err({ type: 'NotFound', id })} />)
    expect((await screen.findByRole('alert')).textContent).toBe('No user #9')
  })

  it('aborts the previous request when the id changes', async () => {
    const signals: AbortSignal[] = []
    const load: FetchUser = vi.fn(async (id: number, signal: AbortSignal) => {
      signals.push(signal)
      return ok({ id, name: `user ${id}` })
    })
    const { rerender } = render(<UserCard id={1} load={load} />)
    rerender(<UserCard id={2} load={load} />)
    expect(await screen.findByText('user 2')).toBeTruthy()
    expect(signals[0]?.aborted).toBe(true)
  })
})
