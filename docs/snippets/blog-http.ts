import { Result } from '@nandordudas/result-ts'

import { getUser, isTransient, withRetry } from '../../examples/http.ts'

// #region greet
export async function greet(baseUrl: string, id: number, signal: AbortSignal): Promise<string> {
  const user = await withRetry(() => getUser(baseUrl, id, { signal }), {
    retries: 3,
    baseDelayMs: 200,
    signal,
    isRetryable: isTransient,
  })
  return user.match({
    ok: u => `Hi ${u.name}`,
    err: e =>
      Result.matchTag(e, {
        Network: () => 'Are you offline?',
        Timeout: () => 'The server is slow. Try again later.',
        Aborted: () => '', // the visitor has left: nothing to say
        HttpStatus: ({ status }) => (status === 404 ? 'No such user' : 'The server has a problem'),
        InvalidJson: () => 'We cannot read the answer',
        Decode: ({ path }) => `We cannot read the answer (${path})`,
      }),
  })
}
// #endregion greet
