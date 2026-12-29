import { Result } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'
import { useAsyncResult } from './useAsyncResult.ts'

/** The loaded user. */
export type User = { id: number; name: string }
/** Every way loading a user can fail. */
export type UserError = { type: 'NotFound'; id: number } | { type: 'Network'; cause: unknown }
/** Loads a user; must stop when `signal` aborts. */
export type FetchUser = (id: number, signal: AbortSignal) => AsyncResult<User, UserError>

// #region component
/** Shows a user, a loading state, or a message per error variant. Pass a stable `load`: a new function reloads. */
export function UserCard({ id, load }: { id: number; load: FetchUser }) {
  const state = useAsyncResult(signal => load(id, signal), [id, load])

  if (state.status === 'loading') return <p className="loading">Loading…</p>

  return state.result.match({
    ok: user => <p className="user">{user.name}</p>,
    err: e => (
      <p className="error" role="alert">
        {Result.matchTag(e, {
          NotFound: e => `No user #${e.id}`,
          Network: () => 'Offline - try again',
        })}
      </p>
    ),
  })
}
// #endregion component
