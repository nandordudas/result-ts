// The data behind <WrapStory>. Every output shown on the page comes from running
// the real library on the chosen input, so the animation cannot drift from what the code does.
import type { Result } from '@nandordudas/result-ts'
import { err, isResult, ok, Result as R } from '@nandordudas/result-ts'

/** Which story: `Result.try` or `Result.fromAsync`. */
export type Mode = 'sync' | 'async'

/** The value the story loads. */
export interface Config {
  port: number
}
/** The ways loading it can fail. */
export type ConfigError = { type: 'InvalidJson' } | { type: 'Network' }

/** An input the reader can pick. */
export interface Input {
  id: string
  label: string
}

/** One Result method the reader can try. */
export interface Tool {
  id: string
  name: string
  group: 'change' | 'continue' | 'out' | 'look' | 'send'
  says: string
  /** The line(s) the code gains in this step; `{{out}}` is replaced by the live output. */
  code: string
  run: (config: Result<Config, ConfigError>) => string
}

/** One step of the story. */
export interface Step {
  title: string
  text: string
  code: string
  /** Wrapped steps unlock the toolset panel. */
  wrapped: boolean
  tool?: Tool
  run: (input: string) => string | Promise<string>
}

// Display ----------------------------------------------------------------------------------------

/** JS-literal style (`{ port: 8080 }`, `'text'`), which reads better in a code comment than JSON. */
export function show(value: unknown): string {
  if (isResult(value)) return showResult(value)
  if (value instanceof Error) return value.name
  return typeof value === 'object' && value !== null ? showObject(value) : showPrimitive(value)
}

/** Formats an Ok or Err. */
function showResult(value: Result<unknown, unknown>): string {
  return value.ok ? `Ok(${show(value.value)})` : `Err(${show(value.error)})`
}

/** Formats a string with quotes, anything else as is. */
function showPrimitive(value: unknown): string {
  return typeof value === 'string' ? `'${value}'` : String(value)
}

/** Formats an array or plain object. */
function showObject(value: object): string {
  if (Array.isArray(value)) return `[${value.map(show).join(', ')}]`
  const entries = Object.entries(value).map(([k, v]) => `${k}: ${show(v)}`)
  return entries.length === 0 ? '{}' : `{ ${entries.join(', ')} }`
}

/** Classifies an output line for the box next to the code. */
export function kindOf(output: string): 'ok' | 'err' | 'throws' | 'plain' {
  if (output.startsWith('Ok(')) return 'ok'
  if (output.startsWith('Err(')) return 'err'
  if (output.startsWith('throws') || output.startsWith('rejects')) return 'throws'
  return 'plain'
}

// Inputs -----------------------------------------------------------------------------------------

const texts: Record<string, string> = { valid: '{"port": 8080}', broken: '{oops' }

export const inputs: Record<Mode, Input[]> = {
  sync: [
    { id: 'valid', label: 'valid JSON' },
    { id: 'broken', label: 'broken JSON' },
  ],
  async: [
    { id: 'valid', label: 'server OK' },
    { id: 'broken', label: 'broken body' },
    { id: 'offline', label: 'offline' },
  ],
}

/** A stand-in for `fetch('/config.json').then(r => r.json())`, slow enough to see the wait. */
async function loadJson(input: string): Promise<unknown> {
  await new Promise(resolve => setTimeout(resolve, 700))
  if (input === 'offline') throw new TypeError('Failed to fetch')
  return JSON.parse(texts[input] ?? '') as unknown
}

/** The wrapped sync call: a broken body becomes `InvalidJson`, anything else is rethrown. */
function parseConfig(input: string): Result<Config, ConfigError> {
  return R.try(
    () => JSON.parse(texts[input] ?? '') as Config,
    (thrown): ConfigError => {
      if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
      throw thrown
    },
  )
}

/** The wrapped async call. */
async function fetchConfig(input: string): Promise<Result<Config, ConfigError>> {
  return R.fromAsync(
    async () => (await loadJson(input)) as Config,
    (thrown): ConfigError => {
      if (thrown instanceof TypeError) return { type: 'Network' }
      if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
      throw thrown
    },
  )
}

// Tools: what a Result offers that a raw value never did -----------------------------------------

export const tools: Tool[] = [
  {
    id: 'map',
    name: '.map()',
    group: 'change',
    says: 'Change the value inside, only if it worked. A failure passes through untouched.',
    code: 'const port = config.map(c => c.port)\n// → {{out}}',
    run: config => show(config.map(c => c.port)),
  },
  {
    id: 'mapErr',
    name: '.mapErr()',
    group: 'change',
    says: 'Change the error inside, only if it failed. Good for turning it into a message.',
    code: `const why = config.mapErr(e => \`cannot load config: \${e.type}\`)\n// → {{out}}`,
    run: config => show(config.mapErr(e => `cannot load config: ${e.type}`)),
  },
  {
    id: 'andThen',
    name: '.andThen()',
    group: 'continue',
    says: 'Add another step that can fail too. The first failure wins, later steps are skipped.',
    code: "const port = config.andThen(c =>\n  c.port > 0 ? ok(c.port) : err({ type: 'BadPort' }),\n)\n// → {{out}}",
    run: config => show(config.andThen(c => (c.port > 0 ? ok(c.port) : err({ type: 'BadPort' })))),
  },
  {
    id: 'orElse',
    name: '.orElse()',
    group: 'continue',
    says: 'Recover from a failure with a plan B. A success passes through untouched.',
    code: 'const safe = config.orElse(() => ok({ port: 3000 }))\n// → {{out}}',
    run: config => show(config.orElse(() => ok({ port: 3_000 }))),
  },
  {
    id: 'unwrapOr',
    name: '.unwrapOr()',
    group: 'out',
    says: 'Take the value out of the box, with a fallback if there is none.',
    code: 'const port = config.map(c => c.port).unwrapOr(3000)\n// → {{out}}',
    run: config => show(config.map(c => c.port).unwrapOr(3_000)),
  },
  {
    id: 'match',
    name: '.match()',
    group: 'out',
    says: 'Handle both outcomes in one place. TypeScript makes you write both.',
    code: `const message = config.match({\n  ok: c => \`listening on \${c.port}\`,\n  err: e => \`using defaults (\${e.type})\`,\n})\n// → {{out}}`,
    run: config => show(config.match({ ok: c => `listening on ${c.port}`, err: e => `using defaults (${e.type})` })),
  },
  {
    id: 'ok',
    name: '.ok',
    group: 'look',
    says: 'Ask which one it is. Inside the `if`, TypeScript knows `config.value` exists.',
    code: 'if (config.ok) console.log(config.value.port)\n// config.ok → {{out}}',
    run: config => show(config.ok),
  },
  {
    id: 'inspectErr',
    name: '.inspectErr()',
    group: 'look',
    says: 'Peek at a failure (for logging) without changing anything.',
    code: 'const same = config.inspectErr(e => console.warn(e.type))\n// → {{out}}',
    run: config => show(config.inspectErr(() => {})),
  },
  {
    id: 'toJSON',
    name: '.toJSON()',
    group: 'send',
    says: 'Turn it into plain data, to send over HTTP, to a worker or into storage.',
    code: 'const plain = config.toJSON()\n// → {{out}}',
    run: config => show(config.toJSON()),
  },
]

export const groups: Record<Tool['group'], string> = {
  change: 'Change it',
  continue: 'Continue',
  out: 'Take it out',
  look: 'Look at it',
  send: 'Send it',
}

// Steps ------------------------------------------------------------------------------------------

const syncBase = `const config = Result.try(
  () => JSON.parse(text) as Config,
  (thrown): ConfigError => {
    if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
    throw thrown // a bug, not an expected failure
  },
)`

const asyncBase = `const config = await Result.fromAsync(
  () => loadJson('/config.json') as Promise<Config>,
  (thrown): ConfigError => {
    if (thrown instanceof TypeError) return { type: 'Network' }
    if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
    throw thrown // a bug, not an expected failure
  },
)`

/** Loads the config for the chosen input. */
type Load = (input: string) => Promise<Result<Config, ConfigError>>

/** Builds one step per tool on top of the same loaded config. */
function toolSteps(base: string, load: Load): Step[] {
  // Load once per input: stepping through the tools should not wait for the fake network again.
  const cache = new Map<string, ReturnType<Load>>()
  const wrap = (input: string) => {
    const loaded = cache.get(input) ?? load(input)
    cache.set(input, loaded)
    return loaded
  }
  return tools.map(tool => ({
    title: tool.name,
    text: tool.says,
    code: `${base}\n\n${tool.code}`,
    wrapped: true,
    tool,
    run: async input => tool.run(await wrap(input)),
  }))
}

/** Runs the unwrapped sync call and describes a throw. */
function raw(input: string): string {
  try {
    return show(JSON.parse(texts[input] ?? '') as unknown)
  } catch (thrown) {
    return `throws ${show(thrown)}`
  }
}

/** Runs the unwrapped async call and describes a rejection. */
async function rawAsync(input: string): Promise<string> {
  try {
    return show(await loadJson(input))
  } catch (thrown) {
    return `rejects with ${show(thrown)}`
  }
}

export const stories: Record<Mode, Step[]> = {
  sync: [
    {
      title: 'A function that can throw',
      text: '`JSON.parse` hands you a raw value typed `any`. If the text is broken it throws, and the next line never runs. Nothing in the types warns you.',
      code: 'const config = JSON.parse(text)\n// config: any\n// → {{out}}',
      wrapped: false,
      run: raw,
    },
    {
      title: 'The usual fix: try / catch',
      text: 'It works, but you have to remember it at every call, `config` becomes a `let`, and the failure has no type.',
      code: 'let config\ntry {\n  config = JSON.parse(text)\n}\ncatch (error) {\n  config = { port: 3000 }\n}\n// → {{out}}',
      wrapped: false,
      run: input => {
        const out = raw(input)
        return out.startsWith('throws') ? show({ port: 3_000 }) : out
      },
    },
    {
      title: 'Wrap it once: Result.try',
      text: 'Same call, now inside a box. `Result.try` runs it for you: a returned value becomes `Ok(value)`, a throw becomes `Err(error)`. Nothing escapes, and the type says both can happen.',
      code: 'const config = Result.try(() => JSON.parse(text) as Config)\n// config: Result<Config, Error>\n// → {{out}}',
      wrapped: true,
      run: input => show(R.try(() => JSON.parse(texts[input] ?? '') as Config)),
    },
    {
      title: 'Give the failure a name',
      text: 'The second argument turns what was thrown into an error you can recognise. Map only what you expect (a `SyntaxError` here) and rethrow the rest: a bug should still crash loudly.',
      code: `${syncBase}\n// config: Result<Config, ConfigError>\n// → {{out}}`,
      wrapped: true,
      run: input => show(parseConfig(input)),
    },
    ...toolSteps(syncBase, async input => parseConfig(input)),
  ],
  async: [
    {
      title: 'An async function that can reject',
      text: 'Loading JSON over the network can fail in two ways: no connection, or a broken body. Either way the promise rejects and `await` throws.',
      code: "const config = await loadJson('/config.json')\n// config: any\n// → {{out}}",
      wrapped: false,
      run: rawAsync,
    },
    {
      title: 'The usual fix: try / catch',
      text: 'Same problems as before, plus a forgotten `await` inside the `try` lets the rejection escape.',
      code: "let config\ntry {\n  config = await loadJson('/config.json')\n}\ncatch (error) {\n  config = { port: 3000 }\n}\n// → {{out}}",
      wrapped: false,
      run: async input => {
        const out = await rawAsync(input)
        return out.startsWith('rejects') ? show({ port: 3_000 }) : out
      },
    },
    {
      title: 'Wrap it once: Result.fromAsync',
      text: '`Result.fromAsync` waits for the promise and never rejects: you always get back a `Result`. (`Result.try` does not wait, so use `fromAsync` for anything async.)',
      code: "const config = await Result.fromAsync(\n  () => loadJson('/config.json') as Promise<Config>,\n)\n// config: Result<Config, Error>\n// → {{out}}",
      wrapped: true,
      run: async input => show(await R.fromAsync(async () => (await loadJson(input)) as Config)),
    },
    {
      title: 'Give the failures names',
      text: 'Two expected failures, two names. Anything else is rethrown, so the promise rejects for real bugs only.',
      code: `${asyncBase}\n// config: Result<Config, ConfigError>\n// → {{out}}`,
      wrapped: true,
      run: async input => show(await fetchConfig(input)),
    },
    ...toolSteps(asyncBase, fetchConfig),
  ],
}

/** Pre-wrap view of the toolset: what you can do with a raw value. */
export const before: string[] = [
  'use it and hope it is there',
  'remember try / catch at every call',
  'guess the error type (`unknown`)',
]
