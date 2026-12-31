// Laws that hold for every input, checked on generated values: algebra, agreement with a model written
// without the library, round trips, and independence from the order in which async work settles.
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import * as mini from './mini.ts'
import type { Result } from './result.ts'
import {
  all,
  err,
  Err,
  fromAsync,
  fromJSON,
  gen,
  genAsync,
  isResult,
  isResultJSON,
  isTagged,
  matchTag,
  ok,
  Ok,
  ResultPromise,
  taggedBy,
  tryCatch,
  UnwrapError,
  wrap,
  wrapAsync,
} from './result.ts'

// CI tries more inputs. On a slow machine it stops early, before Vitest's timeout, and that is no failure.
if (process.env.CI) fc.configureGlobal({ numRuns: 1_000, interruptAfterTimeLimit: 2_000 })

// ---------- generators ----------

interface Plain {
  readonly ok: boolean
  readonly value: unknown
}
type Tagged = Result<unknown, { type: string }>

/** Few tags, so that they often match; two of them are names on Object.prototype. */
const tag = fc.constantFrom('A', 'toString', '__proto__')
/** Any value, kept small: fc.func prints its arguments, which is most of the run time. */
const anyValue = fc.anything({ size: 'xsmall', maxDepth: 1 })
/** Falsy values and tagged objects come up often: shortcuts go wrong on the first, tag helpers need the second. */
const payload = fc.oneof(anyValue, fc.constantFrom(undefined, null, false, 0, ''), {
  weight: 3,
  arbitrary: fc.record({ type: tag }, { noNullPrototype: true }),
})
const plain = fc.record({ ok: fc.boolean(), value: payload })
const build = ({ ok: isOk, value }: Plain): Tagged => (isOk ? ok(value) : err(value)) as Tagged
const result = plain.map(build)
/** Mostly Ok, so that a list often gets past its first items. */
const results = fc.array(
  fc.oneof({ weight: 4, arbitrary: payload.map(v => ok(v)) }, { weight: 1, arbitrary: payload.map(e => err(e)) }),
)
/** A pure function returning a Result. */
const step = fc.func(result)
const transform = fc.func(payload)

const operation = fc.record({
  name: fc.constantFrom('map', 'mapErr', 'andThen', 'orElse', 'catchTag', 'inspect', 'inspectErr'),
  tag,
  transform,
  next: fc.func(plain),
  isAsync: fc.boolean(),
})
type Operation = typeof operation extends fc.Arbitrary<infer T> ? T : never
const operations = fc.array(operation, { maxLength: 6, size: 'max' })

// ---------- the model: what each operation does, without the library ----------

/** `on` is the side an operation acts on; the others pass through. */
const model: Record<Operation['name'], { on: boolean; run: (o: Operation, r: Plain) => Plain }> = {
  map: { on: true, run: (o, r) => ({ ok: true, value: o.transform(r.value) }) },
  mapErr: { on: false, run: (o, r) => ({ ok: false, value: o.transform(r.value) }) },
  andThen: { on: true, run: (o, r) => o.next(r.value) },
  orElse: { on: false, run: (o, r) => o.next(r.value) },
  catchTag: { on: false, run: (o, r) => o.next(r.value) },
  inspect: { on: true, run: (_, r) => r },
  inspectErr: { on: false, run: (_, r) => r },
}

const hasType = (value: unknown, type: string): boolean =>
  typeof value === 'object' && value !== null && (value as { type?: unknown }).type === type

const skips = (o: Operation, r: Plain): boolean =>
  r.ok !== model[o.name].on || (o.name === 'catchTag' && !hasType(r.value, o.tag))

/** The outcome of a chain, and which callbacks it calls with what. */
function reference(start: Plain, chain: Operation[]) {
  const calls: unknown[] = []
  let r = start
  for (const [i, o] of chain.entries()) {
    if (skips(o, r)) continue
    calls.push([i, r.value])
    r = model[o.name].run(o, r)
  }
  return { outcome: build(r), calls }
}

// ---------- the same operations on the library ----------

/** Turns the pure callback of the i-th operation into the one handed to the library. */
type Wrap = (o: Operation, i: number, f: (x: unknown) => unknown) => (x: unknown) => any

const library: Record<Operation['name'], (r: Tagged, o: Operation, call: (f: (x: any) => unknown) => any) => Tagged> = {
  map: (r, o, call) => r.map(call(o.transform)),
  mapErr: (r, o, call) => r.mapErr(call(o.transform)) as Tagged,
  andThen: (r, o, call) => r.andThen(call(x => build(o.next(x)))) as Tagged,
  orElse: (r, o, call) => r.orElse(call(x => build(o.next(x)))),
  catchTag: (r, o, call) =>
    r.catchTag(
      o.tag,
      call(x => build(o.next(x))),
    ) as Tagged,
  inspect: (r, o, call) => r.inspect(call(o.transform)),
  inspectErr: (r, o, call) => r.inspectErr(call(o.transform)),
}

const run = (start: Tagged, chain: Operation[], wrapped: Wrap): Tagged =>
  chain.reduce((r, o, i) => library[o.name](r, o, f => wrapped(o, i, f)), start)

/** A ResultPromise has the methods of a Result, so the same code can drive it. */
const lift = (source: Promise<Tagged>): Tagged => ResultPromise.from(source) as unknown as Tagged

const runAsync = (source: Tagged, chain: Operation[], wrapped: Wrap): Promise<Tagged> =>
  run(source, chain, wrapped) as unknown as Promise<Tagged>

// ---------- laws ----------

describe('andThen and orElse obey the monad laws', () => {
  const sides = [
    { side: 'andThen', unit: ok, bind: (r: Tagged, f: (x: unknown) => Tagged) => r.andThen(f) as Tagged },
    { side: 'orElse', unit: err, bind: (r: Tagged, f: (x: unknown) => Tagged) => r.orElse(f) },
  ]

  it.for(sides)('$side: left identity', ({ unit, bind }) => {
    fc.assert(
      fc.property(payload, step, (x, f) => {
        expect(bind(unit(x) as Tagged, f)).toStrictEqual(f(x))
      }),
    )
  })

  it.for(sides)('$side: right identity', ({ unit, bind }) => {
    fc.assert(
      fc.property(result, r => {
        expect(bind(r, x => unit(x) as Tagged)).toStrictEqual(r)
      }),
    )
  })

  it.for(sides)('$side: associativity', ({ bind }) => {
    fc.assert(
      fc.property(result, step, step, (r, f, g) => {
        expect(bind(bind(r, f), g)).toStrictEqual(bind(r, x => bind(f(x), g)))
      }),
    )
  })
})

describe('map and mapErr obey the functor laws', () => {
  const sides = [
    { side: 'map', over: (r: Tagged, f: (x: unknown) => unknown) => r.map(f) as Tagged },
    { side: 'mapErr', over: (r: Tagged, f: (x: unknown) => unknown) => r.mapErr(f) as Tagged },
  ]

  it.for(sides)('$side: identity', ({ over }) => {
    fc.assert(
      fc.property(result, r => {
        expect(over(r, x => x)).toStrictEqual(r)
      }),
    )
  })

  it.for(sides)('$side: composition', ({ over }) => {
    fc.assert(
      fc.property(result, transform, transform, (r, f, g) => {
        expect(over(over(r, f), g)).toStrictEqual(over(r, x => g(f(x))))
      }),
    )
  })
})

describe('any chain of methods', () => {
  it('on a Result, gives the outcome and the callback calls of the model', () => {
    fc.assert(
      fc.property(plain, operations, (start, chain) => {
        const expected = reference(start, chain)
        const calls: unknown[] = []
        const actual = run(build(start), chain, (_, i, f) => x => {
          calls.push([i, x])
          return f(x)
        })

        expect(actual).toStrictEqual(expected.outcome)
        expect(calls).toStrictEqual(expected.calls)
      }),
    )
  })

  it('on a ResultPromise, with sync and async callbacks mixed, gives the same', async () => {
    await fc.assert(
      fc.asyncProperty(plain, operations, async (start, chain) => {
        const expected = reference(start, chain)
        const calls: unknown[] = []
        const actual = await runAsync(lift(Promise.resolve(build(start))), chain, (o, i, f) => {
          const call = (x: unknown) => {
            calls.push([i, x])
            return f(x)
          }
          return o.isAsync ? async x => call(await x) : call
        })

        expect(actual).toStrictEqual(expected.outcome)
        expect(calls).toStrictEqual(expected.calls)
      }),
    )
  })

  it('runs its steps in order, whatever order async work settles in, without affecting other chains', async () => {
    const branches = fc.array(operations, { minLength: 2, maxLength: 3 })

    await fc.assert(
      fc.asyncProperty(fc.scheduler(), plain, branches, async (s, start, chains) => {
        const source = lift(s.schedule(Promise.resolve(build(start))))
        const logs = chains.map((): unknown[] => [])
        const outcomes = chains.map(async (chain, branch) =>
          runAsync(source, chain, (_, i, f) => async x => {
            logs[branch]!.push(['start', i, x])
            await s.schedule(Promise.resolve())
            logs[branch]!.push(['end', i, x])
            return f(x)
          }),
        )
        const actual = await s.waitFor(Promise.all(outcomes))
        const expected = chains.map(chain => reference(start, chain))

        expect(actual).toStrictEqual(expected.map(e => e.outcome))
        expect(logs).toStrictEqual(
          expected.map(e =>
            (e.calls as [number, unknown][]).flatMap(([i, x]) => [
              ['start', i, x],
              ['end', i, x],
            ]),
          ),
        )
      }),
    )
  })

  it('ends in match and the unwraps with the outcome and the callback calls of the model', async () => {
    type Ending = (r: any, f: (x: unknown) => unknown) => unknown
    /** `throwsOn` is the `ok` of the Results the method throws on, with the payload as the cause. */
    const endings: { run: Ending; model: (r: Plain, f: (x: unknown) => unknown) => unknown; throwsOn?: boolean }[] = [
      {
        run: (r, f) => r.match({ ok: f, err: (e: unknown) => [f(e)] }),
        model: (r, f) => (r.ok ? f(r.value) : [f(r.value)]),
      },
      { run: (r, f) => r.unwrapOr(f(null)), model: (r, f) => (r.ok ? (f(null), r.value) : f(null)) },
      { run: (r, f) => r.unwrapOrElse(f), model: (r, f) => (r.ok ? r.value : f(r.value)) },
      { run: r => r.unwrap(), model: r => r.value, throwsOn: false },
    ]
    const outcomeOf = async (ending: (f: (x: unknown) => unknown) => unknown, f: (x: unknown) => unknown) => {
      const calls: unknown[] = []
      const logged = (x: unknown) => {
        calls.push(x)
        return f(x)
      }
      try {
        return { returned: await ending(logged), calls }
      } catch (thrown) {
        return { cause: (thrown as UnwrapError).cause, unwrapError: thrown instanceof UnwrapError, calls }
      }
    }

    await fc.assert(
      fc.asyncProperty(plain, transform, fc.constantFrom(...endings), async (start, f, { run, model, throwsOn }) => {
        const expected =
          start.ok === throwsOn
            ? { cause: start.value, unwrapError: true, calls: [] }
            : await outcomeOf(logged => model(start, logged), f)

        await expect(outcomeOf(logged => run(build(start), logged), f)).resolves.toStrictEqual(expected)
        await expect(outcomeOf(logged => run(lift(Promise.resolve(build(start))), logged), f)).resolves.toStrictEqual(
          expected,
        )
      }),
    )
  })
})

describe('the functions of /mini', () => {
  it('give the plain form of what the main entry gives, for plain and for full results', () => {
    fc.assert(
      fc.property(fc.record({ full: result, list: results, f: transform, next: step, fallback: payload }), input => {
        const { full, list, f, next, fallback } = input
        const plainStep = (value: unknown) => next(value).toJSON()
        for (const r of [full, full.toJSON()]) {
          expect({ ...mini.map(r, f) }).toStrictEqual({ ...full.map(f).toJSON() })
          expect({ ...mini.mapErr(r, f) }).toStrictEqual({ ...full.mapErr(f).toJSON() })
          expect({ ...mini.andThen(r, plainStep) }).toStrictEqual({ ...full.andThen(next).toJSON() })
          expect(mini.unwrapOr(r, fallback)).toBe(full.unwrapOr(fallback))
        }
        expect(mini.all(list.map(r => r.toJSON()))).toStrictEqual(all(list).toJSON())
        const viaGen = mini.gen(function* () {
          const values: unknown[] = []
          for (const r of list) values.push(yield* mini.use(r.toJSON()))
          return mini.ok(values)
        })
        expect(viaGen).toStrictEqual(all(list).toJSON())
      }),
    )
  })
})

describe('gen and genAsync', () => {
  /** The fold that do-notation stands for: visit each Result, then return `last`. */
  function fold(items: Result<unknown, unknown>[], last: Result<unknown, unknown>) {
    const log: unknown[] = []
    const outcome = items
      .reduce(
        (acc, item, i) =>
          acc.andThen(() => {
            log.push(['before', i])
            return item.inspect(value => log.push(['got', value]))
          }),
        ok<unknown>(null),
      )
      .andThen(() => last)
    return { outcome, log: [...log, 'closed'] }
  }

  it('gen equals a fold with andThen, stops at the same step and closes the body', () => {
    fc.assert(
      fc.property(results, result, (items, last) => {
        const log: unknown[] = []
        const outcome = gen(function* () {
          try {
            for (const [i, item] of items.entries()) {
              log.push(['before', i])
              log.push(['got', yield* item])
            }
            return last
          } finally {
            log.push('closed')
          }
        })

        expect({ outcome, log }).toStrictEqual(fold(items, last))
      }),
    )
  })

  it('genAsync equals the same fold', async () => {
    await fc.assert(
      fc.asyncProperty(results, result, async (items, last) => {
        const log: unknown[] = []
        const outcome = await genAsync(async function* () {
          try {
            for (const [i, item] of items.entries()) {
              log.push(['before', i])
              log.push(['got', yield* await Promise.resolve(item)])
            }
            return last
          } finally {
            log.push('closed')
          }
        })

        expect({ outcome, log }).toStrictEqual(fold(items, last))
      }),
    )
  })
})

describe('all', () => {
  const collect = (items: Result<unknown, unknown>[]) =>
    items.reduce<Result<unknown[], unknown>>(
      (acc, item) => acc.andThen(values => item.map(value => [...values, value])),
      ok([]),
    )

  it('collects an array like a fold: every value in order, or the first Err', () => {
    fc.assert(
      fc.property(results, items => {
        expect(all(items)).toStrictEqual(collect(items))
      }),
    )
  })

  it('reads any other iterable up to the first Err and no further, then closes it', () => {
    fc.assert(
      fc.property(results, items => {
        const read: unknown[] = []
        let closed = false
        const outcome = all(
          (function* () {
            try {
              for (const item of items) {
                read.push(item)
                yield item
              }
            } finally {
              closed = true
            }
          })(),
        )
        const firstErr = items.findIndex(item => !item.ok)

        expect(outcome).toStrictEqual(collect(items))
        expect(read).toStrictEqual(firstErr < 0 ? items : items.slice(0, firstErr + 1))
        expect(closed).toBe(true)
      }),
    )
  })

  it('collects a record with any keys like a fold over its entries', () => {
    const key = fc.oneof(fc.string(), fc.constantFrom('__proto__', 'constructor', 'toString'))
    const entries = fc.uniqueArray(fc.tuple(key, fc.oneof({ weight: 4, arbitrary: payload.map(v => ok(v)) }, result)), {
      selector: entry => entry[0],
    })

    fc.assert(
      fc.property(entries, generated => {
        const record = Object.fromEntries(generated)
        const keys = Object.keys(record)
        const expected = collect(Object.values(record)).map(values =>
          Object.fromEntries(values.map((value, i) => [keys[i]!, value])),
        )

        expect(all(record)).toStrictEqual(expected)
      }),
    )
  })
})

describe('wrap, wrapAsync, fromAsync and tryCatch', () => {
  const thrown = fc.oneof(
    fc.anything({ withNullPrototype: true }),
    fc.constantFrom(undefined, null),
    fc.string().map(message => new Error(message)),
  )
  const behavior = fc.func(fc.record({ throws: fc.boolean(), outcome: thrown }))

  it('agree on any function that returns, throws, resolves or rejects, with or without a mapper', async () => {
    const args = fc.array(fc.anything(), { maxLength: 3 })
    const mapper = fc.option(transform, { nil: undefined })

    await fc.assert(
      fc.asyncProperty(behavior, args, mapper, async (decide, input, onThrow) => {
        const { throws, outcome } = decide(...input)
        const receiver = {}
        let calls = 0
        const f = function (this: unknown, ...received: unknown[]) {
          expect(this).toBe(receiver)
          expect(received).toStrictEqual(input)
          calls += 1
          if (throws) throw outcome
          return outcome
        }
        const rejecting = async function (this: unknown, ...received: unknown[]) {
          return f.apply(this, received)
        }
        const expected = tryCatch(() => f.apply(receiver, input), onThrow!)

        // Agreement alone would not notice all of them ignoring the outcome or the mapper.
        if (!throws) expect(expected).toStrictEqual(ok(outcome))
        else if (onThrow) expect(expected).toStrictEqual(err(onThrow(outcome)))

        expect(wrap(f, onThrow!).apply(receiver, input)).toStrictEqual(expected)
        await expect(fromAsync(() => f.apply(receiver, input), onThrow!)).resolves.toStrictEqual(expected)
        await expect(fromAsync(() => rejecting.apply(receiver, input), onThrow!)).resolves.toStrictEqual(expected)
        await expect(wrapAsync(f, onThrow!).apply(receiver, input)).resolves.toStrictEqual(expected)
        await expect(wrapAsync(rejecting, onThrow!).apply(receiver, input)).resolves.toStrictEqual(expected)
        // Once for the expectation and once for each of the five.
        expect(calls).toBe(6)
      }),
    )
  })

  it('keep a thrown Error as the error and wrap anything else with it as the cause', () => {
    fc.assert(
      fc.property(thrown, value => {
        const error = tryCatch(() => {
          throw value
        }).unwrapErr()

        expect(error).toBeInstanceOf(Error)
        expect(value instanceof Error ? error : error.cause).toBe(value)
      }),
    )
  })
})

describe('plain form', () => {
  const json = fc.option(
    fc.json().map((text): unknown => JSON.parse(text)),
    { nil: undefined },
  )

  it.for([
    { via: 'memory', values: payload, copy: (r: Tagged) => r.toJSON() },
    { via: 'structuredClone', values: payload, copy: (r: Tagged) => structuredClone(r.toJSON()) },
    { via: 'JSON text', values: json, copy: (r: Tagged) => JSON.parse(JSON.stringify(r)) },
  ])('round-trips through $via', ({ values, copy }) => {
    fc.assert(
      fc.property(fc.boolean(), values, (isOk, value) => {
        const r = build({ ok: isOk, value })

        expect(fromJSON(copy(r))).toStrictEqual(r)
      }),
    )
  })

  it('accepts exactly a boolean ok with its payload, or ok alone, and fromJSON agrees', () => {
    const anything = fc.anything({ withNullPrototype: true })
    const nearly = fc.record(
      {
        ok: fc.oneof({ weight: 4, arbitrary: fc.boolean() }, anything),
        value: anything,
        error: anything,
        extra: anything,
      },
      { requiredKeys: [], noNullPrototype: false },
    )
    const hasPayload = (x: any): boolean => Object.hasOwn(x, x.ok ? 'value' : 'error') || Object.keys(x).length === 1
    const isShape = (x: any): boolean =>
      typeof x === 'object' && x !== null && Object.hasOwn(x, 'ok') && typeof x.ok === 'boolean' && hasPayload(x)

    fc.assert(
      fc.property(fc.oneof(anything, { weight: 4, arbitrary: nearly }), (x: any) => {
        expect(isResultJSON(x)).toBe(isShape(x))
        if (isShape(x)) expect(fromJSON(x)).toStrictEqual(build({ ok: x.ok, value: x.ok ? x.value : x.error }))
        else expect(() => fromJSON(x)).toThrow(TypeError)
      }),
    )
  })
})

describe('tag helpers', () => {
  const name = fc.oneof(fc.constantFrom('A', 'constructor', 'toString', '__proto__'), fc.string())
  const key = fc.oneof(name, fc.constantFrom('type', '_tag'), fc.nat())
  /** The tag asked for is often the one the error has. */
  const tags = fc.oneof(
    name.map(t => [t, t] as const),
    fc.tuple(name, name),
  )

  it('agree for any key and tag: isTagged, catchTag and matchTag of taggedBy', () => {
    fc.assert(
      fc.property(key, tags, step, (field, [actual, asked], f) => {
        const helpers = taggedBy(field) as any
        const error = Object.fromEntries([[field, actual]])
        const handlers = Object.fromEntries([[asked, f]])
        const matches = actual === asked

        expect(helpers.isTagged(error, asked)).toBe(matches)
        expect(helpers.catchTag(err(error), asked, f)).toStrictEqual(matches ? f(error) : err(error))
        if (matches) expect(helpers.matchTag(error, handlers)).toStrictEqual(f(error))
        else expect(() => helpers.matchTag(error, handlers)).toThrow(TypeError)
      }),
    )
  })

  it('find no tag on anything but an object, even where the property would match', () => {
    const primitive = fc.oneof(fc.constantFrom(null, undefined), fc.string(), fc.integer(), fc.boolean())

    fc.assert(
      fc.property(primitive, fc.constantFrom('length', 'constructor'), (value: any, field) => {
        expect(taggedBy(field).isTagged(value, value?.[field] as never)).toBe(false)
      }),
    )
  })

  it('read `type` when not made by taggedBy, and answer as taggedBy("type") does', () => {
    const byType = taggedBy('type') as any
    const errorAndTag = fc.oneof(
      tags.map(([type, asked]) => [{ type }, asked] as const),
      fc.tuple(fc.anything(), name),
    )

    fc.assert(
      fc.property(errorAndTag, step, ([e, asked]: readonly [any, string], f) => {
        const expected = byType.catchTag(err(e), asked, f)

        expect(isTagged(e, asked as never)).toBe(byType.isTagged(e, asked))
        expect((err(e) as Tagged).catchTag(asked, f)).toStrictEqual(expected)
      }),
    )
    fc.assert(
      fc.property(name, transform, (type, f) => {
        const handlers = Object.fromEntries([[type, f]])

        expect(matchTag({ type }, handlers as any)).toStrictEqual(byType.matchTag({ type }, handlers))
      }),
    )
  })
})

describe('isResult and instanceof', () => {
  it('recognize every result, from a constructor or a chain, on its own side, as isOk and isErr do', () => {
    fc.assert(
      fc.property(plain, operations, (start, chain) => {
        const r = run(build(start), chain, (_, _i, f) => f)

        expect([isResult(r), r instanceof Ok, r instanceof Err, r.isOk(), r.isErr()]).toStrictEqual([
          true,
          r.ok,
          !r.ok,
          r.ok,
          !r.ok,
        ])
      }),
    )
  })

  it('recognize no other value, not even the plain form of a result', () => {
    const other = fc.oneof(
      fc.constantFrom(null, undefined),
      fc.anything({ withNullPrototype: true }),
      plain,
      result.map(r => r.toJSON()),
    )

    fc.assert(
      fc.property(other, x => {
        expect([isResult(x), x instanceof Ok, x instanceof Err]).toStrictEqual([false, false, false])
      }),
    )
  })
})
