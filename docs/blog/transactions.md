---
description: 'A transaction commits when nothing throws. If your failures are values, that is a trap. How await using turns every early exit into a rollback.'
author: Nandor Dudas
date: '2026-12-29'
cover: /blog/transactions.svg
recipe: transaction
---

# The rollback you cannot forget

Here is a money transfer, with failures as values:

```ts
const tx = await db.begin()
const from = await tx.getAccount('alice')
if (from.isErr()) return from // ✗
// … debit, credit
await tx.commit()
```

The marked line is a bug. It returns an `Err`, as it should, and leaves the transaction open. The connection is stuck with its locks until something times out.

With exceptions, you would wrap all of it in `try` / `catch` and roll back in the `catch`. That does not help here, because nothing is thrown. The usual helpers have the same blind spot: Drizzle, Kysely and Prisma roll back when your callback **throws**. A callback that returns an `Err` has, as far as they can tell, succeeded, and they commit.

So once failures are values, the rollback needs another trigger. The best one is: _whatever happens, unless we got to the end_.

## Let the scope do it

JavaScript has a construct for "whatever happens". A variable declared with `await using` is disposed when its block ends, no matter how it ends. The transaction only has to know what that means:

<<< @/../examples/transfer.ts#dispose{6}

There is one question to answer: did somebody commit? If not, roll back. No caller has to remember it, because no caller does it.

<DocsVideo name="transactions" title="The first transfer commits. The second fails halfway, and the debit is rolled back." />

## The transfer

<<< @/../examples/transfer.ts#transfer{4,6,12}

Every `yield*` is a possible exit. An unknown account or a balance that is too low ends the function at that line, `tx` is disposed on the way out, and the caller gets the `Err`. The only way to the commit is through all of them.

<ArchifyDiagram name="transaction" title="Transaction with await using: commit or roll back" :height="720" />

The order of the lines matters in two places:

- **The amount is checked before the transaction opens.** A negative amount needs no database to be wrong.
- **The destination is read after the debit.** Imagine Alice pays 30 to herself. With both balances read at the start, the credit would overwrite the debit, and she would have 30 more than before. Read after the debit, it adds up to zero.

The second one has nothing to do with Results. It is easy to see here only because nothing else is in the way: no nesting, no `catch`, one step per line.

## Not every failure is the end

The transfer fails when the destination does not exist. A payment service may prefer to keep the money aside until the account is there. This decision belongs to the caller:

<<< @/../examples/transfer.ts#park{4-6}

`catchTag` handles one variant and leaves the others alone. The check inside it is worth a look: `AccountNotFound` can also mean that the _sender_ does not exist, and then there is no money to park. The `id` in the error is what makes the two cases different.

## With a real database

The example runs against a small in-memory database, to keep the code short. In production, two things change:

- **Your library probably owns the transaction.** Then you cannot dispose it, and you need the opposite: something that throws inside the callback when the result is an `Err`, and gives the `Err` back outside. That is [`rollbackOnErr`](/reference/api#rollbackonerr). The recipes for [Drizzle](/recipes/drizzle) and [Kysely](/recipes/kysely) use it.
- **Two transfers can run at the same time.** The in-memory version does not isolate them. A real one has to lock the rows, and always in the same order, or two transfers in opposite directions wait for each other.

`await using` needs a recent runtime or a compile step: see [Compatibility](/reference/compatibility).

The complete file is in the [transaction recipe](/recipes/transaction). Its tests check the rollback for each failure.
