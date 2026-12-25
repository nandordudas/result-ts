import { Result } from '@nandordudas/result-ts'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { fromValibot, fromZod, validate } from './validation.ts'

const ZodUser = z.object({ email: z.email(), age: z.int().min(18), tags: z.array(z.string()).default([]) })
const ValibotUser = v.object({
  email: v.pipe(v.string(), v.email()),
  age: v.pipe(v.number(), v.integer(), v.minValue(18)),
})

const good = { email: 'ada@example.com', age: 36 }
const bad = { email: 'nope', age: 12 }

describe('Standard Schema adapter', () => {
  it.each([
    ['zod', ZodUser],
    ['valibot', ValibotUser],
  ] as const)('%s: valid input → Ok with the parsed output', async (_, schema) => {
    expect((await validate(schema, good)).unwrap()).toMatchObject(good)
  })

  it.each([
    ['zod', ZodUser],
    ['valibot', ValibotUser],
  ] as const)('%s: invalid input → SchemaError with a path per issue', async (_, schema) => {
    const e = (await validate(schema, bad)).unwrapErr()
    expect(e.type).toBe('SchemaError')
    expect(e.issues.map(i => i.path).toSorted()).toStrictEqual(['age', 'email'])
  })

  it('composes inside Result.genAsync', async () => {
    const r = await Result.genAsync(async function* () {
      const user = yield* await validate(ZodUser, good)
      return Result.ok(user.tags.length)
    })
    expect(r.unwrap()).toBe(0) // zod default applied
  })
})

describe('sync helpers', () => {
  it('fromZod', () => {
    expect(fromZod(ZodUser, good).unwrap().tags).toStrictEqual([])
    expect(fromZod(ZodUser, { ...good, age: 12 }).unwrapErr().issues[0]?.path).toBe('age')
  })

  it('fromValibot', () => {
    expect(fromValibot(ValibotUser, good).unwrap()).toStrictEqual(good)
    expect(fromValibot(ValibotUser, { ...good, email: 1 }).unwrapErr().issues[0]?.path).toBe('email')
  })

  it('nested paths are dotted', () => {
    const Order = z.object({ items: z.array(z.object({ qty: z.int().positive() })) })
    expect(fromZod(Order, { items: [{ qty: 1 }, { qty: 0 }] }).unwrapErr().issues[0]?.path).toBe('items.1.qty')
  })
})
