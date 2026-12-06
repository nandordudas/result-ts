import { err, ok, Result } from '@nandordudas/result-ts'

// #region send
const reply = ok({ total: 42 })
  .toJSON() // { ok: true, value: { total: 42 } }
const failure = err({ type: 'Forbidden' })
  .toJSON() // { ok: false, error: { type: 'Forbidden' } }
// postMessage(reply) / res.json(failure) / structuredClone(reply)
// #endregion send

// #region receive
function receive(message: unknown) {
  if (!Result.isJSON(message)) return err({ type: 'Protocol' as const, message })
  return Result.fromJSON(message) // a real Ok / Err again, with all methods
}

const roundTrip = receive(JSON.parse(JSON.stringify(reply)))
// #endregion receive

// #region public
type SignupError = { type: 'Database'; cause: unknown } | { type: 'EmailTaken'; email: string }

// The internal error keeps `cause` for your logs; the client only gets what it may see.
const toPublic = (e: SignupError) =>
  Result.matchTag(e, {
    Database: () => ({ type: 'Unavailable' as const }),
    EmailTaken: e => e,
  })

const response = err<SignupError>({ type: 'Database', cause: new Error('duplicate key users_email_key') })
  .mapErr(toPublic)
  .toJSON() // { ok: false, error: { type: 'Unavailable' } }
// #endregion public

export { failure, response, roundTrip }
