// React hook: load an AsyncResult for the current inputs. A change of inputs (or unmount)
// aborts the previous request via AbortSignal, so stale responses never overwrite newer state.
import { useEffect, useState } from 'react'

import type { AsyncResult, Result } from '@nandordudas/result-ts'

export type AsyncState<T, E> = { status: 'loading' } | { status: 'done'; result: Result<T, E> }

export function useAsyncResult<T, E>(
  load: (signal: AbortSignal) => AsyncResult<T, E>,
  deps: readonly unknown[],
): AsyncState<T, E> {
  const [state, setState] = useState<AsyncState<T, E>>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading' })
    void load(controller.signal).then(result => {
      if (!controller.signal.aborted) setState({ status: 'done', result })
    })
    return () => controller.abort()
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- deps are the caller's inputs
  }, deps)

  return state
}
