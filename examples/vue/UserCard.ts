// A component using the composable. Render functions keep the example free of an SFC build step;
// in a .vue file the template would read the same `state`, `data` and `error`.
import { defineComponent, h, onMounted } from 'vue'

import { err, ok, Result } from '../../src/result.ts'
import type { AsyncResult } from '../../src/result.ts'
import { useAsyncResult } from './useAsyncResult.ts'

export type User = { id: number; name: string }
export type UserError = { type: 'NotFound'; id: number } | { type: 'Network' }

export type FetchUser = (id: number) => AsyncResult<User, UserError>

export const fetchUser: FetchUser = async id =>
  Result.fromAsync(
    async () => {
      const res = await fetch(`/api/users/${id}`)
      if (res.status === 404) return err({ type: 'NotFound' as const, id })
      return ok((await res.json()) as User)
    },
    (): UserError => ({ type: 'Network' }),
  ).then(r => r.andThen(inner => inner))

// #region component
export const UserCard = defineComponent({
  props: {
    id: { type: Number, required: true },
    load: { type: Function as unknown as () => FetchUser, default: fetchUser },
  },
  setup(props) {
    const { state, data, error, run } = useAsyncResult(props.load)
    onMounted(() => run(props.id))

    return () => {
      if (state.value.status !== 'done') return h('p', { class: 'loading' }, 'Loading…')
      if (data.value) return h('p', { class: 'user' }, data.value.name)
      const e = error.value!
      return h(
        'p',
        { class: 'error' },
        Result.matchTag(e, { NotFound: e => `No user #${e.id}`, Network: () => 'Offline — try again' }),
      )
    }
  },
})
// #endregion component
