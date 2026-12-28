// Vue 3 composable: run a function that returns an AsyncResult and expose its state reactively.
// Responses from superseded runs are dropped, so fast typing never shows stale data.
import { computed, readonly, shallowRef } from 'vue'

import type { AsyncResult, Result } from '@nandordudas/result-ts'

/** The lifecycle of one run. */
export type AsyncState<T, E> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; result: Result<T, E> }
  | { status: 'crashed' } // `fn` rejected: a defect, not an Err

/** Exposes the state of `fn` reactively; `run` starts it, and only the latest run counts. */
export function useAsyncResult<A extends unknown[], T, E>(fn: (...args: A) => AsyncResult<T, E>) {
  const state = shallowRef<AsyncState<T, E>>({ status: 'idle' })
  let latest = 0

  /** Starts a run and supersedes the previous one. */
  async function run(...args: A): Promise<void> {
    const id = ++latest
    /** Updates the state, unless a newer run has superseded this one. */
    const update = (next: AsyncState<T, E>) => {
      if (id === latest) state.value = next
    }
    update({ status: 'loading' })
    try {
      update({ status: 'done', result: await fn(...args) })
    } catch (defect) {
      update({ status: 'crashed' })
      throw defect // Vue passes it to `app.config.errorHandler`
    }
  }

  const data = computed(() =>
    state.value.status === 'done' && state.value.result.ok ? state.value.result.value : undefined,
  )
  const error = computed(() =>
    state.value.status === 'done' && !state.value.result.ok ? state.value.result.error : undefined,
  )

  return { state: readonly(state), data, error, run }
}
