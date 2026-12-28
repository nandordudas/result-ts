// A component using the composable. Render functions keep the example free of an SFC build step;
// in a .vue file the template would read the same `state`, `data` and `error`.
import { defineComponent, h, onMounted, watch } from 'vue'

import { err, ok, Result } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'
import { useAsyncResult } from './useAsyncResult.ts'

/** The loaded user. */
export type User = { id: number; name: string }
/** Every way loading a user can fail. */
export type UserError = { type: 'NotFound'; id: number } | { type: 'HttpStatus'; status: number } | { type: 'Network' }

/** Loads a user by id. */
export type FetchUser = (id: number) => AsyncResult<User, UserError>

/** Mapper for a failed request or an unreadable body. */
const network = (): UserError => ({ type: 'Network' })

/** Loads a user over HTTP. */
export const fetchUser: FetchUser = id =>
  Result.genAsync(async function* () {
    const res = yield* await Result.fromAsync(() => fetch(`/api/users/${id}`), network)
    if (res.status === 404) return err({ type: 'NotFound', id })
    if (!res.ok) return err({ type: 'HttpStatus', status: res.status })
    const user = yield* await Result.fromAsync(() => res.json() as Promise<User>, network)
    return ok(user)
  })

// #region component
/** Shows a user, a loading state, or a message per error variant; reloads when `id` changes. */
export const UserCard = defineComponent({
  props: {
    id: { type: Number, required: true },
    load: { type: Function as unknown as () => FetchUser, default: fetchUser },
  },
  setup(props) {
    const { state, data, error, run } = useAsyncResult(props.load)
    onMounted(() => run(props.id))
    watch(
      () => props.id,
      id => run(id),
    )

    return () => {
      if (state.value.status === 'crashed') return h('p', { class: 'error' }, 'Something went wrong')
      if (state.value.status !== 'done') return h('p', { class: 'loading' }, 'Loading…')
      if (data.value) return h('p', { class: 'user' }, data.value.name)
      const e = error.value!
      return h(
        'p',
        { class: 'error' },
        Result.matchTag(e, {
          NotFound: e => `No user #${e.id}`,
          HttpStatus: e => `Server error (${e.status})`,
          Network: () => 'Offline - try again',
        }),
      )
    }
  },
})
// #endregion component
