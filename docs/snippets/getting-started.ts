// #region parse
import { err, ok } from '@nandordudas/result-ts'
import type { Result } from '@nandordudas/result-ts'

type ParseError = { type: 'InvalidPort'; raw: string }

export function parsePort(raw: string): Result<number, ParseError> {
  const port = Number(raw)
  return /^\d+$/.test(raw) && port <= 65_535 ? ok(port) : err({ type: 'InvalidPort', raw })
}
// #endregion parse

// #region use
const result = parsePort('8080')

if (result.ok) result.value // number
else result.error // ParseError

export const message = parsePort('http')
  .match({
    ok: port => `listening on ${port}`,
    err: e => `not a port: ${e.raw}`,
  }) // 'not a port: http'
// #endregion use

export { result }
