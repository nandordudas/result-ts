// Experimental: the data behind <WrapStory>. Every output shown on the page comes from running
// the real library on the chosen input, so the animation cannot drift from what the code does.
import type { Result } from '@nandordudas/result-ts'
import { err, isResult, ok, Result as R } from '@nandordudas/result-ts'

export type Lang = 'en' | 'hu'
export type Text = Record<Lang, string>
export type Mode = 'sync' | 'async'

export interface Config {
  port: number
}
export type ConfigError = { type: 'InvalidJson' } | { type: 'Network' }

export interface Input {
  id: string
  label: Text
}

export interface Tool {
  id: string
  name: string
  group: 'change' | 'continue' | 'out' | 'look' | 'send'
  says: Text
  /** The line(s) the code gains in this step; `{{out}}` is replaced by the live output. */
  code: string
  run: (config: Result<Config, ConfigError>) => string
}

export interface Step {
  title: Text
  text: Text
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

function showResult(value: Result<unknown, unknown>): string {
  return value.ok ? `Ok(${show(value.value)})` : `Err(${show(value.error)})`
}

function showPrimitive(value: unknown): string {
  return typeof value === 'string' ? `'${value}'` : String(value)
}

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
    { id: 'valid', label: { en: 'valid JSON', hu: 'érvényes JSON' } },
    { id: 'broken', label: { en: 'broken JSON', hu: 'hibás JSON' } },
  ],
  async: [
    { id: 'valid', label: { en: 'server OK', hu: 'a szerver válaszol' } },
    { id: 'broken', label: { en: 'broken body', hu: 'hibás válasz' } },
    { id: 'offline', label: { en: 'offline', hu: 'nincs hálózat' } },
  ],
}

/** A stand-in for `fetch('/config.json').then(r => r.json())`, slow enough to see the wait. */
async function loadJson(input: string): Promise<unknown> {
  await new Promise(resolve => setTimeout(resolve, 700))
  if (input === 'offline') throw new TypeError('Failed to fetch')
  return JSON.parse(texts[input] ?? '') as unknown
}

function parseConfig(input: string): Result<Config, ConfigError> {
  return R.try(
    () => JSON.parse(texts[input] ?? '') as Config,
    (thrown): ConfigError => {
      if (thrown instanceof SyntaxError) return { type: 'InvalidJson' }
      throw thrown
    },
  )
}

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
    says: {
      en: 'Change the value inside, only if it worked. A failure passes through untouched.',
      hu: 'Átalakítja a benne lévő értéket, de csak ha sikerült. A hiba érintetlenül halad tovább.',
    },
    code: 'const port = config.map(c => c.port)\n// → {{out}}',
    run: config => show(config.map(c => c.port)),
  },
  {
    id: 'mapErr',
    name: '.mapErr()',
    group: 'change',
    says: {
      en: 'Change the error inside, only if it failed. Good for turning it into a message.',
      hu: 'Átalakítja a benne lévő hibát, de csak ha nem sikerült. Jó például üzenetté alakításra.',
    },
    code: `const why = config.mapErr(e => \`cannot load config: \${e.type}\`)\n// → {{out}}`,
    run: config => show(config.mapErr(e => `cannot load config: ${e.type}`)),
  },
  {
    id: 'andThen',
    name: '.andThen()',
    group: 'continue',
    says: {
      en: 'Add another step that can fail too. The first failure wins, later steps are skipped.',
      hu: 'Hozzáfűz egy újabb lépést, ami szintén elbukhat. Az első hiba nyer, a többi lépés kimarad.',
    },
    code: "const port = config.andThen(c =>\n  c.port > 0 ? ok(c.port) : err({ type: 'BadPort' }),\n)\n// → {{out}}",
    run: config => show(config.andThen(c => (c.port > 0 ? ok(c.port) : err({ type: 'BadPort' })))),
  },
  {
    id: 'orElse',
    name: '.orElse()',
    group: 'continue',
    says: {
      en: 'Recover from a failure with a plan B. A success passes through untouched.',
      hu: 'B-terv hiba esetére. A siker érintetlenül halad tovább.',
    },
    code: 'const safe = config.orElse(() => ok({ port: 3000 }))\n// → {{out}}',
    run: config => show(config.orElse(() => ok({ port: 3_000 }))),
  },
  {
    id: 'unwrapOr',
    name: '.unwrapOr()',
    group: 'out',
    says: {
      en: 'Take the value out of the box, with a fallback if there is none.',
      hu: 'Kiveszi az értéket a dobozból, és tartalékot ad, ha nincs mit kivenni.',
    },
    code: 'const port = config.map(c => c.port).unwrapOr(3000)\n// → {{out}}',
    run: config => show(config.map(c => c.port).unwrapOr(3_000)),
  },
  {
    id: 'match',
    name: '.match()',
    group: 'out',
    says: {
      en: 'Handle both outcomes in one place. TypeScript makes you write both.',
      hu: 'Mindkét kimenetet egy helyen kezeli. A TypeScript mindkettőt megköveteli.',
    },
    code: `const message = config.match({\n  ok: c => \`listening on \${c.port}\`,\n  err: e => \`using defaults (\${e.type})\`,\n})\n// → {{out}}`,
    run: config => show(config.match({ ok: c => `listening on ${c.port}`, err: e => `using defaults (${e.type})` })),
  },
  {
    id: 'ok',
    name: '.ok',
    group: 'look',
    says: {
      en: 'Ask which one it is. Inside the `if`, TypeScript knows `config.value` exists.',
      hu: 'Megkérdezi, melyik eset áll fenn. Az `if`-en belül a TypeScript tudja, hogy van `config.value`.',
    },
    code: 'if (config.ok) console.log(config.value.port)\n// config.ok → {{out}}',
    run: config => show(config.ok),
  },
  {
    id: 'inspectErr',
    name: '.inspectErr()',
    group: 'look',
    says: {
      en: 'Peek at a failure (for logging) without changing anything.',
      hu: 'Belenéz a hibába (például naplózáshoz), de semmit nem változtat.',
    },
    code: 'const same = config.inspectErr(e => console.warn(e.type))\n// → {{out}}',
    run: config => show(config.inspectErr(() => {})),
  },
  {
    id: 'toJSON',
    name: '.toJSON()',
    group: 'send',
    says: {
      en: 'Turn it into plain data, to send over HTTP, to a worker or into storage.',
      hu: 'Sima adattá alakítja, hogy HTTP-n, workernek vagy tárolóba küldhesd.',
    },
    code: 'const plain = config.toJSON()\n// → {{out}}',
    run: config => show(config.toJSON()),
  },
]

export const groups: Record<Tool['group'], Text> = {
  change: { en: 'Change it', hu: 'Átalakítás' },
  continue: { en: 'Continue', hu: 'Folytatás' },
  out: { en: 'Take it out', hu: 'Kivétel' },
  look: { en: 'Look at it', hu: 'Megnézés' },
  send: { en: 'Send it', hu: 'Továbbküldés' },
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

type Load = (input: string) => Promise<Result<Config, ConfigError>>

function toolSteps(base: string, load: Load): Step[] {
  // Load once per input: stepping through the tools should not wait for the fake network again.
  const cache = new Map<string, ReturnType<Load>>()
  const wrap = (input: string) => {
    const loaded = cache.get(input) ?? load(input)
    cache.set(input, loaded)
    return loaded
  }
  return tools.map(tool => ({
    title: { en: `${tool.name}`, hu: `${tool.name}` },
    text: tool.says,
    code: `${base}\n\n${tool.code}`,
    wrapped: true,
    tool,
    run: async input => tool.run(await wrap(input)),
  }))
}

function raw(input: string): string {
  try {
    return show(JSON.parse(texts[input] ?? '') as unknown)
  } catch (thrown) {
    return `throws ${show(thrown)}`
  }
}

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
      title: { en: 'A function that can throw', hu: 'Egy függvény, ami dobhat' },
      text: {
        en: '`JSON.parse` hands you a raw value typed `any`. If the text is broken it throws, and the next line never runs. Nothing in the types warns you.',
        hu: 'A `JSON.parse` nyers, `any` típusú értéket ad. Ha a szöveg hibás, kivételt dob, és a következő sor már nem fut le. A típusok semmire nem figyelmeztetnek.',
      },
      code: 'const config = JSON.parse(text)\n// config: any\n// → {{out}}',
      wrapped: false,
      run: raw,
    },
    {
      title: { en: 'The usual fix: try / catch', hu: 'A szokásos megoldás: try / catch' },
      text: {
        en: 'It works, but you have to remember it at every call, `config` becomes a `let`, and the failure has no type.',
        hu: 'Működik, de minden hívásnál észben kell tartani, a `config` `let` lesz, és a hibának nincs típusa.',
      },
      code: 'let config\ntry {\n  config = JSON.parse(text)\n}\ncatch (error) {\n  config = { port: 3000 }\n}\n// → {{out}}',
      wrapped: false,
      run: input => {
        const out = raw(input)
        return out.startsWith('throws') ? show({ port: 3_000 }) : out
      },
    },
    {
      title: { en: 'Wrap it once: Result.try', hu: 'Csomagold be egyszer: Result.try' },
      text: {
        en: 'Same call, now inside a box. `Result.try` runs it for you: a returned value becomes `Ok(value)`, a throw becomes `Err(error)`. Nothing escapes, and the type says both can happen.',
        hu: 'Ugyanaz a hívás, most egy dobozban. A `Result.try` lefuttatja helyetted: a visszaadott értékből `Ok(value)`, a kivételből `Err(error)` lesz. Semmi nem szökik ki, és a típus jelzi, hogy mindkettő megtörténhet.',
      },
      code: 'const config = Result.try(() => JSON.parse(text) as Config)\n// config: Result<Config, Error>\n// → {{out}}',
      wrapped: true,
      run: input => show(R.try(() => JSON.parse(texts[input] ?? '') as Config)),
    },
    {
      title: { en: 'Give the failure a name', hu: 'Adj nevet a hibának' },
      text: {
        en: 'The second argument turns what was thrown into an error you can recognise. Map only what you expect (a `SyntaxError` here) and rethrow the rest: a bug should still crash loudly.',
        hu: 'A második argumentum a dobott értéket felismerhető hibává alakítja. Csak azt alakítsd át, amire számítasz (itt a `SyntaxError`-t), a többit dobd tovább: egy bugnak továbbra is hangosan kell elhasalnia.',
      },
      code: `${syncBase}\n// config: Result<Config, ConfigError>\n// → {{out}}`,
      wrapped: true,
      run: input => show(parseConfig(input)),
    },
    ...toolSteps(syncBase, async input => parseConfig(input)),
  ],
  async: [
    {
      title: { en: 'An async function that can reject', hu: 'Egy aszinkron függvény, ami elutasíthat' },
      text: {
        en: 'Loading JSON over the network can fail in two ways: no connection, or a broken body. Either way the promise rejects and `await` throws.',
        hu: 'A JSON hálózatról töltése kétféleképpen bukhat el: nincs kapcsolat, vagy hibás a válasz. A promise mindkét esetben elutasít, és az `await` kivételt dob.',
      },
      code: "const config = await loadJson('/config.json')\n// config: any\n// → {{out}}",
      wrapped: false,
      run: rawAsync,
    },
    {
      title: { en: 'The usual fix: try / catch', hu: 'A szokásos megoldás: try / catch' },
      text: {
        en: 'Same problems as before, plus a forgotten `await` inside the `try` lets the rejection escape.',
        hu: 'Ugyanazok a gondok, ráadásul ha a `try`-on belül lemarad egy `await`, az elutasítás kiszökik.',
      },
      code: "let config\ntry {\n  config = await loadJson('/config.json')\n}\ncatch (error) {\n  config = { port: 3000 }\n}\n// → {{out}}",
      wrapped: false,
      run: async input => {
        const out = await rawAsync(input)
        return out.startsWith('rejects') ? show({ port: 3_000 }) : out
      },
    },
    {
      title: { en: 'Wrap it once: Result.fromAsync', hu: 'Csomagold be egyszer: Result.fromAsync' },
      text: {
        en: '`Result.fromAsync` waits for the promise and never rejects: you always get back a `Result`. (`Result.try` does not wait, so use `fromAsync` for anything async.)',
        hu: 'A `Result.fromAsync` megvárja a promise-t, és sosem utasít el: mindig `Result`-ot kapsz vissza. (A `Result.try` nem vár, ezért aszinkron kódhoz a `fromAsync` kell.)',
      },
      code: "const config = await Result.fromAsync(\n  () => loadJson('/config.json') as Promise<Config>,\n)\n// config: Result<Config, Error>\n// → {{out}}",
      wrapped: true,
      run: async input => show(await R.fromAsync(async () => (await loadJson(input)) as Config)),
    },
    {
      title: { en: 'Give the failures names', hu: 'Adj nevet a hibáknak' },
      text: {
        en: 'Two expected failures, two names. Anything else is rethrown, so the promise rejects for real bugs only.',
        hu: 'Két várt hiba, két név. Minden mást továbbdobunk, így a promise csak valódi bugok esetén utasít el.',
      },
      code: `${asyncBase}\n// config: Result<Config, ConfigError>\n// → {{out}}`,
      wrapped: true,
      run: async input => show(await fetchConfig(input)),
    },
    ...toolSteps(asyncBase, fetchConfig),
  ],
}

/** Pre-wrap view of the toolset: what you can do with a raw value. */
export const before: Text[] = [
  { en: 'use it and hope it is there', hu: 'használod, és reméled, hogy ott van' },
  { en: 'remember try / catch at every call', hu: 'minden hívásnál észben tartod a try / catch-et' },
  { en: 'guess the error type (`unknown`)', hu: 'kitalálod a hiba típusát (`unknown`)' },
]
