import { err, ok } from '@nandordudas/result-ts'
import type { Result } from '@nandordudas/result-ts'

type ConfigError = { type: 'Missing'; key: string } | { type: 'Invalid'; key: string }

const read = (env: Record<string, string | undefined>, key: string): Result<string, ConfigError> => {
  const value = env[key]
  return value === undefined ? err({ type: 'Missing', key }) : ok(value)
}
const toPort = (raw: string): Result<number, ConfigError> =>
  /^\d+$/.test(raw) ? ok(Number(raw)) : err({ type: 'Invalid', key: 'PORT' })

const env = { PORT: '3000' }

// #region map
const doubled = ok(21)
  .map(n => n * 2) // Ok(42)
const message = err<ConfigError>({ type: 'Missing', key: 'PORT' })
  .mapErr(e => `missing ${e.key}`) // Err('missing PORT')
// #endregion map

// #region andThen
// andThen chains a step that can fail; error types accumulate in the union.
const port = read(env, 'PORT')
  .andThen(toPort) // Result<number, ConfigError>
// #endregion andThen

// #region orElse
// orElse recovers from an Err with another Result (a fallback source, a default…).
const withDefault = read({}, 'PORT')
  .andThen(toPort)
  .orElse(e => (e.type === 'Missing' ? ok(8_080) : err(e))) // Ok(8080)
// #endregion orElse

// #region inspect
const events: string[] = []
const traced = port
  .inspect(p => events.push(`port ${p}`)) // side effect on Ok (logging, metrics); returns the same Result
  .inspectErr(e => events.push(`config error: ${e.type}`)) // side effect on Err
// #endregion inspect

export { doubled, message, port, traced, withDefault }
