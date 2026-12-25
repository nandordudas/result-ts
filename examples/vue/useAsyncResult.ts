// Vue 3 composable: run a function that returns an AsyncResult and expose its state reactively.
// Responses from superseded runs are dropped, so fast typing never shows stale data.
import { computed, readonly, shallowRef } from 'vue'

import type { AsyncResult, Result } from '@nandordudas/result-ts'

export type AsyncState<T, E> = { status: 'idle' } | { status: 'loading' } | { status: 'done'; result: Result<T, E> }

export function useAsyncResult<A extends unknown[], T, E>(fn: (...args: A) => AsyncResult<T, E>) {
  const state = shallowRef<AsyncState<T, E>>({ status: 'idle' })
  let latest = 0

  async function run(...args: A): Promise<void> {
    const id = ++latest
    state.value = { status: 'loading' }
    const result = await fn(...args)
    if (id === latest) state.value = { status: 'done', result } // ignore superseded runs
  }

  const data = computed(() =>
    state.value.status === 'done' && state.value.result.ok ? state.value.result.value : undefined,
  )
  const error = computed(() =>
    state.value.status === 'done' && !state.value.result.ok ? state.value.result.error : undefined,
  )

  return { state: readonly(state), data, error, run }
}
