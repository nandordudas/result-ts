import { err, ok, Result } from '@nandordudas/result-ts'

// #region send
const reply = ok({ total: 42 }).toJSON() // { ok: true, value: { total: 42 } }
const failure = err({ type: 'Forbidden' }).toJSON() // { ok: false, error: { type: 'Forbidden' } }
// postMessage(reply) / res.json(failure) / structuredClone(reply)
// #endregion send

// #region receive
function receive(message: unknown) {
  if (!Result.isJSON(message)) return err({ type: 'Protocol' as const, message })
  return Result.fromJSON(message) // a real Ok / Err again, with all methods
}

const roundTrip = receive(JSON.parse(JSON.stringify(reply)))
// #endregion receive

export { failure, roundTrip }
