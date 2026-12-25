// Money transfer inside a DB transaction.
// `await using` + Result.genAsync: any Err rolls back automatically; only the happy path commits.
import { err, ok, Result } from '@nandordudas/result-ts'
import type { AsyncResult, ErrOf, OkOf } from '@nandordudas/result-ts'

export type Account = { id: string; balance: number }

export type TransferError =
  | { type: 'AccountNotFound'; id: string }
  | { type: 'InsufficientFunds'; id: string; balance: number; amount: number }
  | { type: 'InvalidAmount'; amount: number }

/** Minimal in-memory DB; `log` records what happened so tests can assert on it. */
export class Db {
  readonly accounts: Map<string, number>
  readonly log: string[] = []

  constructor(accounts: Record<string, number>) {
    this.accounts = new Map(Object.entries(accounts))
  }

  async begin(): Promise<Tx> {
    this.log.push('begin')
    return new Tx(this)
  }
}

export class Tx implements AsyncDisposable {
  readonly #db: Db
  readonly #pending = new Map<string, number>()
  #committed = false

  constructor(db: Db) {
    this.#db = db
  }

  async getAccount(id: string): AsyncResult<Account, TransferError> {
    const balance = this.#pending.get(id) ?? this.#db.accounts.get(id)
    return balance === undefined ? err({ type: 'AccountNotFound', id }) : ok({ id, balance })
  }

  async setBalance(id: string, balance: number): Promise<void> {
    this.#pending.set(id, balance)
  }

  async commit(): Promise<void> {
    for (const [id, balance] of this.#pending) this.#db.accounts.set(id, balance)
    this.#committed = true
    this.#db.log.push('commit')
  }

  // Runs on every exit path of the `await using` scope: success, early Err, or thrown defect.
  async [Symbol.asyncDispose](): Promise<void> {
    if (!this.#committed) this.#db.log.push('rollback')
  }
}

const validateAmount = (amount: number): Result<number, TransferError> =>
  Number.isFinite(amount) && amount > 0 ? ok(amount) : err({ type: 'InvalidAmount', amount })

const debit = (account: Account, amount: number): Result<number, TransferError> =>
  account.balance >= amount
    ? ok(account.balance - amount)
    : err({ type: 'InsufficientFunds', id: account.id, balance: account.balance, amount })

export type TransferRequest = { from: string; to: string; amount: number }

export function transfer(db: Db, { from, to, amount }: TransferRequest) {
  return Result.genAsync(async function* () {
    const valid = yield* validateAmount(amount) // sync step: no transaction opened if invalid
    await using tx = await db.begin()

    const src = yield* await tx.getAccount(from)
    const remaining = yield* debit(src, valid)
    await tx.setBalance(src.id, remaining)
    // Read the destination after the debit, so a self-transfer (from === to) nets to zero.
    const dst = yield* await tx.getAccount(to)
    await tx.setBalance(dst.id, dst.balance + valid)
    await tx.commit()
    return ok({ from: src.id, to: dst.id, amount: valid })
  })
}

/** Exhaustive: adding a TransferError variant without handling it here is a compile error. */
export const describeError = (e: TransferError): string =>
  Result.matchTag(e, {
    AccountNotFound: e => `account ${e.id} does not exist`,
    InsufficientFunds: e => `account ${e.id} has ${e.balance}, needs ${e.amount}`,
    InvalidAmount: e => `invalid amount: ${e.amount}`,
  })

/** Caller-side recovery: a missing destination becomes a parked payment; other errors stay. */
export async function transferOrPark(db: Db, request: TransferRequest) {
  const r = await transfer(db, request)
  return r.catchTag('AccountNotFound', e => ok({ parked: true as const, missing: e.id, amount: request.amount }))
}
// Types derived from the implementation instead of written twice:
export type Receipt = OkOf<typeof transfer>
export type TransferFailure = ErrOf<typeof transferOrPark> // AccountNotFound no longer possible

// Compile-time proof that catchTag narrowed the union.
type Expect<T extends true> = T
export type _Check = Expect<[Extract<TransferFailure, { type: 'AccountNotFound' }>] extends [never] ? true : false>
