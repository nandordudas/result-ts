---
description: 'A money transfer that rolls back on any Err, with await using and Result.genAsync.'
---

# Database transaction

A money transfer inside a transaction. `await using` plus `Result.genAsync` means **any** `Err` rolls back automatically; only the happy path reaches `commit()`.

<ArchifyDiagram name="transaction" title="Transaction with await using: commit or roll back" :height="720" />

## Highlights

- Validation runs **before** the transaction opens - an invalid amount never touches the database.
- `Tx` implements `AsyncDisposable`: `[Symbol.asyncDispose]` rolls back unless `commit()` ran.
- The destination is read **after** the debit, so a transfer to the same account nets to zero instead of creating money.
- Errors are a tagged union, rendered by an exhaustive `matchTag` (`describeError`).
- `transferOrPark` recovers one variant with `catchTag`; `ErrOf<typeof transferOrPark>` proves `AccountNotFound` can no longer happen.

## Source

Tested in [`examples/examples.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/examples.test.ts):

<<< @/../examples/transfer.ts{82-96}
