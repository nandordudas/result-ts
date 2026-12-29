// React hook: load an AsyncResult for the current inputs. A change of inputs (or unmount)
// aborts the previous request via AbortSignal, so stale responses never overwrite newer state.
import { useEffect, useState } from 'react'

import type { AsyncResult, Result } from '@nandordudas/result-ts'

/** What the hook returns: loading, or done with a Result. */
export type AsyncState<T, E> = { status: 'loading' } | { status: 'done'; result: Result<T, E> }

/** Runs `load` when `deps` change and aborts the previous run, also on unmount. */
export function useAsyncResult<T, E>(
  load: (signal: AbortSignal) => AsyncResult<T, E>,
  deps: readonly unknown[],
): AsyncState<T, E> {
  const [state, setState] = useState<AsyncState<T, E>>({ status: 'loading' })

  // #region effect
  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    /** Updates the state, unless a newer run or an unmount has aborted this one. */
    const update: typeof setState = next => {
      if (!controller.signal.aborted) setState(next)
    }
    load(controller.signal).then(
      result => update({ status: 'done', result }),
      // A rejection is a defect. An updater that throws does so while rendering: the nearest error boundary shows it.
      (defect: unknown) =>
        update(() => {
          throw defect
        }),
    )
    return () => controller.abort()
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- deps are the caller's inputs
  }, deps)
  // #endregion effect

  return state
}
