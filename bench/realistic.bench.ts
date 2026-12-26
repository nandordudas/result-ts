import * as lib from '@nandordudas/result-ts'
import type { Result as R } from '@nandordudas/result-ts'
// Realistic workload: a request handler that parses a JSON body, validates three fields and
// computes a response. 100 requests per iteration, at 0%, 10% and 50% invalid input.
// Compares the usual throwing style with Result in three styles (andThen, Result.gen, manual).
import { test } from 'vitest'

const { Result, err, ok } = lib
/** Shorthand for the library type. */
type Result<T, E> = R<T, E>

/** A validated order. */
type Order = { sku: string; quantity: number; unitPrice: number }
/** Every way an order can be rejected. */
type OrderError = { type: 'InvalidJson' } | { type: 'Invalid'; field: keyof Order }

const valid = JSON.stringify({ sku: 'A-1', quantity: 3, unitPrice: 9.5 })
const invalidField = JSON.stringify({ sku: 'A-1', quantity: -1, unitPrice: 9.5 })
const invalidJson = '{"sku": "A-1", "quantity": 3,'

/** 100 bodies with the given share of failures (half bad JSON, half bad field). */
function batch(failureRate: number): string[] {
  return Array.from({ length: 100 }, (_, i) => {
    if (i >= failureRate * 100) return valid
    return i % 2 === 0 ? invalidJson : invalidField
  })
}

// ---------- throwing style ----------

/** The error the throwing variant uses. */
class ValidationError extends Error {
  field: string
  constructor(field: string) {
    super(`invalid ${field}`)
    this.field = field
  }
}

/** The handler written with exceptions. */
// oxlint-disable-next-line complexity -- the three style variants must run the same checks to compare fairly
function handleThrowing(body: string): number {
  const data = JSON.parse(body) as Record<string, unknown>
  if (typeof data.sku !== 'string') throw new ValidationError('sku')
  if (typeof data.quantity !== 'number' || data.quantity < 1) throw new ValidationError('quantity')
  if (typeof data.unitPrice !== 'number' || data.unitPrice < 0) throw new ValidationError('unitPrice')
  return data.quantity * data.unitPrice
}

/** Counts the failures of the throwing handler. */
function runThrowing(bodies: string[]): number {
  let failures = 0
  for (const body of bodies) {
    try {
      handleThrowing(body)
    } catch {
      failures++
    }
  }
  return failures
}

// ---------- Result style ----------

/** Parses the body. */
const parse = (body: string): Result<Record<string, unknown>, OrderError> =>
  Result.try(
    () => JSON.parse(body) as Record<string, unknown>,
    (): OrderError => ({ type: 'InvalidJson' }),
  )

/** Checks the three fields. */
// oxlint-disable-next-line complexity -- same checks as handleThrowing, see above
function validate(data: Record<string, unknown>): Result<Order, OrderError> {
  if (typeof data.sku !== 'string') return err({ type: 'Invalid', field: 'sku' })
  if (typeof data.quantity !== 'number' || data.quantity < 1) return err({ type: 'Invalid', field: 'quantity' })
  if (typeof data.unitPrice !== 'number' || data.unitPrice < 0) return err({ type: 'Invalid', field: 'unitPrice' })
  return ok({ sku: data.sku, quantity: data.quantity, unitPrice: data.unitPrice })
}

/** The handler as an `andThen` chain. */
const handleAndThen = (body: string) =>
  parse(body)
    .andThen(validate)
    .map(o => o.quantity * o.unitPrice)

/** The handler with `Result.gen`. */
const handleGen = (body: string) =>
  Result.gen(function* () {
    const data = yield* parse(body)
    const order = yield* validate(data)
    return ok(order.quantity * order.unitPrice)
  })

/** The handler with early returns. */
function handleManual(body: string): Result<number, OrderError> {
  const data = parse(body)
  if (!data.ok) return err(data.error)
  const order = validate(data.value)
  if (!order.ok) return err(order.error)
  return ok(order.value.quantity * order.value.unitPrice)
}

/** Counts the failures of a Result handler. */
function runResult(bodies: string[], handle: (body: string) => Result<number, OrderError>): number {
  let failures = 0
  for (const body of bodies) if (!handle(body).ok) failures++
  return failures
}

const options = { time: 400 }

for (const rate of [0, 0.1, 0.5]) {
  test(`order handler, ${rate * 100}% invalid requests (100 per iteration)`, async ({ bench }) => {
    const bodies = batch(rate)
    await bench.compare(
      bench('throw / catch', () => runThrowing(bodies)),
      bench('Result: andThen', () => runResult(bodies, handleAndThen)),
      bench('Result: manual if (!r.ok) return err(…)', () => runResult(bodies, handleManual)),
      bench('Result: Result.gen', () => runResult(bodies, handleGen)),
      options,
    )
  })
}
