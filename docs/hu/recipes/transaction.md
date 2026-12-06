# Adatbázis-tranzakció

Pénzátutalás egy tranzakción belül. Az `await using` és a `Result.genAsync` együtt azt jelenti, hogy **bármely** `Err` automatikusan visszagörget; csak a sikeres ág jut el a `commit()`-ig.

<ArchifyDiagram name="transaction" title="Transaction with await using: commit or roll back" :height="720" />

## Kiemelések

- A validálás **a tranzakció megnyitása előtt** fut - egy érvénytelen összeg hozzá sem ér az adatbázishoz.
- A `Tx` megvalósítja az `AsyncDisposable`-t: a `[Symbol.asyncDispose]` visszagörget, hacsak nem futott le a `commit()`.
- A célszámlát a terhelés **után** olvassa be, így az ugyanarra a számlára küldött átutalás nullára jön ki, nem teremt pénzt.
- A hibák címkézett uniót alkotnak, amit egy kimerítő `matchTag` jelenít meg (`describeError`).
- A `transferOrPark` egy változatot kezel `catchTag`-gel; az `ErrOf<typeof transferOrPark>` bizonyítja, hogy `AccountNotFound` már nem fordulhat elő.

## Forrás

Tesztelve az [`examples/examples.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/examples.test.ts) fájlban:

<<< @/../examples/transfer.ts{68-82}
