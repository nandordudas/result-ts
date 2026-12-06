import { err, isTagged, ok, Result, taggedBy } from '@nandordudas/result-ts'
import type { ErrOf } from '@nandordudas/result-ts'

// #region define
type PaymentError =
  | { type: 'CardDeclined'; reason: string }
  | { type: 'InsufficientFunds'; missing: number }
  | { type: 'ProviderDown'; retryAfter: number }

function charge(amount: number): Result<{ id: string }, PaymentError> {
  if (amount > 100) return err({ type: 'InsufficientFunds', missing: amount - 100 })
  return ok({ id: 'ch_1' })
}
// #endregion define

// #region matchTag
// One handler per variant. Adding a variant to PaymentError makes this a compile error.
function toHttp(e: PaymentError) {
  return Result.matchTag(e, {
    CardDeclined: e => ({ status: 402, body: e.reason }),
    InsufficientFunds: e => ({ status: 402, body: `missing ${e.missing}` }),
    ProviderDown: e => ({ status: 503, retryAfter: e.retryAfter }),
  })
}
// #endregion matchTag

// #region catchTag
// Recover one variant; it disappears from the error type.
const charged = charge(150).catchTag('ProviderDown', () => ok({ id: 'queued' }))
type Remaining = ErrOf<typeof charged> // CardDeclined | InsufficientFunds
// #endregion catchTag

// #region isTagged
const e = { type: 'ProviderDown', retryAfter: 30 } as PaymentError
if (isTagged(e, 'ProviderDown')) {
  e.retryAfter // narrowed to the ProviderDown member
}

// #endregion isTagged

// #region taggedBy
// Effect-style errors use `_tag` instead of `type`.
type FetchError = { _tag: 'Timeout'; ms: number } | { _tag: 'Offline' }
const byTag = taggedBy('_tag')

function describe(e: FetchError) {
  return byTag.matchTag(e, {
    Timeout: e => `timed out after ${e.ms} ms`,
    Offline: () => 'offline',
  })
}
const fetched: Result<string, FetchError> = err({ _tag: 'Offline' })
const cached = byTag.catchTag(fetched, 'Offline', () => ok('cached')) // Result<string, Timeout>
// #endregion taggedBy

export type { Remaining }
export { cached, charged, describe, toHttp }
