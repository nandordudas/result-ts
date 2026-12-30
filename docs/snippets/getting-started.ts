// #region parse
import { err, ok, Result } from '@nandordudas/result-ts'

type ParseError = { type: 'InvalidPort'; raw: string }

export function parsePort(raw: string): Result<number, ParseError> {
  const port = Number(raw)
  if (!/^\d+$/.test(raw) || port > 65_535) return err({ type: 'InvalidPort', raw })
  return ok(port)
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

// #region wrap
type UrlError = { type: 'InvalidUrl'; raw: string }

export function parseUrl(raw: string): Result<URL, UrlError> {
  return Result.try(
    () => new URL(raw), // throws on bad input
    () => ({ type: 'InvalidUrl', raw }),
  )
}

// Without a wrapper: `URL.parse` returns null instead of throwing (Node 22.1, Chrome and Firefox 126, Safari 18).
//   const url = URL.parse(raw)
//   return url ? ok(url) : err({ type: 'InvalidUrl', raw })
// #endregion wrap

// #region combine
type PortError = UrlError | ParseError

export function portOf(raw: string): Result<number, PortError> {
  return Result.gen(function* () {
    const url = yield* parseUrl(raw)
    const port = yield* parsePort(url.port)
    return ok(port)
  })
}
// #endregion combine

// #region tags
export function describePort(raw: string): string {
  return portOf(raw)
    .match({
      ok: port => `port ${port}`,
      err: e =>
        Result.matchTag(e, {
          InvalidUrl: ({ raw }) => `not a URL: ${raw}`,
          InvalidPort: () => 'no port, or the default one',
        }),
    })
}
// #endregion tags

export { result }
