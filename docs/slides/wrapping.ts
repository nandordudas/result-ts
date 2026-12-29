// The code on the slides of wrapping.md: `tsc` checks it and test/slides.test.ts runs it.
// It is not in docs/snippets, because Slidev imports only from the folder of the deck.
import { err, ok, Result } from '@nandordudas/result-ts'

type Config = { port: number }
type ConfigError = { type: 'InvalidJson' } | { type: 'Network' }

/** What the code before the wrap does: returns the value or throws. */
export function raw(text: string): unknown {
  // #region raw
  const config = JSON.parse(text)
  // config: any
  // #endregion raw
  return config
}

export function broken(): unknown {
  // #region broken
  const config = JSON.parse('{oops')
  // 💥 SyntaxError: nothing below this line runs
  // #endregion broken
  return config
}

export function fallback(text: string): Config {
  // #region fallback
  let config: Config
  try {
    config = JSON.parse(text)
  } catch {
    config = { port: 3000 }
  }
  // …and again at the next call
  // #endregion fallback
  return config
}

export function wrapped(text: string): Result<Config, Error> {
  // #region wrapped
  const config = Result.try(() => JSON.parse(text) as Config)
  // config: Result<Config, Error>
  // #endregion wrapped
  return config
}

export function named(text: string): Result<Config, ConfigError> {
  // #region named
  const config = Result.try(
    () => JSON.parse(text) as Config,
    (thrown): ConfigError => {
      if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
      throw thrown // a bug stays an exception
    },
  )
  // config: Result<Config, ConfigError>
  // #endregion named
  return config
}

export function map(config: Result<Config, ConfigError>): unknown {
  // #region map
  const port = config.map(c => c.port)
  // ✓ Ok(8080)
  // ✗ Err({ type: 'InvalidJson' })
  // #endregion map
  return port
}

export function unwrapOr(config: Result<Config, ConfigError>): number {
  // #region unwrapOr
  const port = config.map(c => c.port).unwrapOr(3000)
  // ✓ 8080
  // ✗ 3000
  // #endregion unwrapOr
  return port
}

export function match(config: Result<Config, ConfigError>): string {
  // #region match
  const message = config.match({
    ok: c => `listening on ${c.port}`,
    err: e => `using defaults (${e.type})`,
  })
  // ✓ 'listening on 8080'
  // ✗ 'using defaults (InvalidJson)'
  // #endregion match
  return message
}

const checkPort = (port: number): Result<number, { type: 'BadPort' }> => (port > 0 ? ok(port) : err({ type: 'BadPort' }))

export function chained(text: string): Result<string, ConfigError | { type: 'BadPort' }> {
  const parse = named
  // #region chained
  const url = parse(text)
    .andThen(config =>
      checkPort(config.port)
        .map(port => `http://localhost:${port}`),
    )
  // Result<string, ConfigError | { type: 'BadPort' }>
  // #endregion chained
  return url
}

export function generated(text: string): Result<string, ConfigError | { type: 'BadPort' }> {
  const parse = named
  // #region generated
  const url = Result.gen(function* () {
    const config = yield* parse(text)
    const port = yield* checkPort(config.port)
    return ok(`http://localhost:${port}`)
  })
  // Result<string, ConfigError | { type: 'BadPort' }>
  // #endregion generated
  return url
}

/** Like `fetch(…).then(r => r.json())`: `any`, or a rejection. */
type LoadJson = (url: string) => Promise<any>

export async function rawAsync(loadJson: LoadJson): Promise<unknown> {
  // #region rawAsync
  const config = await loadJson('/config.json')
  // 💥 rejects when offline, or when the body is broken
  // #endregion rawAsync
  return config
}

export async function wrappedAsync(loadJson: LoadJson): Promise<Result<Config, Error>> {
  // #region wrappedAsync
  const config = await Result.fromAsync(
    () => loadJson('/config.json') as Promise<Config>,
  )
  // config: Result<Config, Error>
  // #endregion wrappedAsync
  return config
}

export async function namedAsync(loadJson: LoadJson): Promise<Result<Config, ConfigError>> {
  // #region namedAsync
  const config = await Result.fromAsync(
    () => loadJson('/config.json') as Promise<Config>,
    (thrown): ConfigError => {
      if (thrown instanceof TypeError) return { type: 'Network' }
      if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
      throw thrown // a bug: the promise rejects
    },
  )
  // config: Result<Config, ConfigError>
  // #endregion namedAsync
  return config
}

export function pitfall(loadJson: LoadJson) {
  // #region pitfall
  const config = Result.try(() => loadJson('/config.json'))
  // Ok(Promise): a rejection escapes the Result
  // #endregion pitfall
  return config
}

export async function remedy(loadJson: LoadJson) {
  // #region remedy
  const config = await Result.fromAsync(() => loadJson('/config.json'))
  // Ok(…) or Err(…): the promise is settled
  // #endregion remedy
  return config
}
