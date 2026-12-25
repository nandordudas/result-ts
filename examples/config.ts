// Load and validate a JSON config file.
// `await using` closes the FileHandle (Node's FileHandle implements Symbol.asyncDispose)
// whether parsing succeeds, fails validation, or the read itself fails.
import { open } from 'node:fs/promises'

import { err, ok, Result } from '@nandordudas/result-ts'

export type Config = { name: string; ports: number[] }

export type ConfigError =
  | { type: 'Io'; path: string; cause: unknown }
  | { type: 'Syntax'; path: string; message: string }
  | { type: 'Invalid'; path: string; field: string; reason: string }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const parsePort = (path: string, raw: unknown, i: number): Result<number, ConfigError> =>
  typeof raw === 'number' && Number.isInteger(raw) && raw > 0 && raw < 65_536
    ? ok(raw)
    : err({ type: 'Invalid', path, field: `ports[${i}]`, reason: `not a TCP port: ${JSON.stringify(raw)}` })

// #region validate
export function validate(path: string, json: unknown): Result<Config, ConfigError> {
  return Result.gen(function* () {
    if (!isRecord(json)) return err({ type: 'Invalid', path, field: '$', reason: 'expected an object' })
    if (typeof json.name !== 'string' || json.name === '')
      return err({ type: 'Invalid', path, field: 'name', reason: 'expected a non-empty string' })

    if (!Array.isArray(json.ports)) return err({ type: 'Invalid', path, field: 'ports', reason: 'expected an array' })

    // Iterator helpers (ES2025) + Result.all: first bad port wins.
    const ports = yield* Result.all(json.ports.values().map((p, i) => parsePort(path, p, i)))
    return ok({ name: json.name, ports })
  })
}
// #endregion validate

// #region load
export function loadConfig(path: string) {
  return Result.genAsync(async function* () {
    await using file = yield* await Result.fromAsync(
      () => open(path, 'r'),
      (cause): ConfigError => ({ type: 'Io', path, cause }),
    )
    const text = yield* await Result.fromAsync(
      () => file.readFile('utf8'),
      (cause): ConfigError => ({ type: 'Io', path, cause }),
    )
    const json = yield* Result.try(
      () => JSON.parse(text) as unknown,
      (e): ConfigError => ({ type: 'Syntax', path, message: String(e) }),
    )
    return validate(path, json)
  })
}
// #endregion load
