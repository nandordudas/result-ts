# Aszinkron láncolás

Egy `AsyncResult<T, E>`-t visszaadó függvény `Promise<Result<T, E>>`-t ad. Kettő láncolásához lépésenként kell egy `await`:

<<< @/snippets/async.ts#before

## `ResultPromise`

A `ResultPromise.from(promise)` a Result metódusait magára a promise-ra teszi, így a lépések közvetlenül láncolhatók:

<<< @/snippets/async.ts#chain{2,3}

- A callbackek értéket vagy promise-t is visszaadhatnak: az `andThen` `Result`-ot vagy `Promise<Result>`-ot visszaadó lépést fogad, a `map` lehet `async`.
- A hibatípusok pontosan úgy adódnak össze, mint a [szinkron metódusoknál](./transforming).
- A `match`, az `unwrap`, az `unwrapOr` és az `unwrapOrElse` az érték sima `Promise`-át adja vissza. Az `expect`, az `unwrapErr`, a `toJSON` és az `ok` / `isOk()` ellenőrzés nincs a `ResultPromise`-on: előbb `await`-eld.
- Semmit nem kap el: egy dobó callback elutasítja a promise-t, mint egy `throw` a [`Result.gen`](./generators)-ben.

## Valódi Promise

<<< @/snippets/async.ts#boundary

A `ResultPromise` a `Promise<Result<T, E>>` leszármazottja, így minden `AsyncResult` annotációba belefér, és működik `await`-tel, `Promise.all`-lal és `yield* await`-tel a `Result.genAsync`-ben. A `then`, a `catch` és a `finally` sima promise-t ad vissza.

## Lánc vagy generátor?

| Használd                                                | Mikor                                                         |
| ------------------------------------------------------- | ------------------------------------------------------------- |
| `ResultPromise` lánc                                    | 2–4 lépéses pipeline, minden lépés az előző értékét használja |
| [`Result.genAsync`](./generators#async-result-genasync) | több érték együtt, feltételek, `await using`                  |
| `await` + `if (!r.ok)`                                  | forró utak: nincs extra promise lépésenként                   |

Minden láncolt lépés egy promise-t (néhány mikrotaszk-ütemet) ad hozzá, ami elhanyagolható ahhoz az I/O-hoz képest, amire vár.

::: tip Csomagméret
A `ResultPromise` külön export, kb. 0,2 kB gzip. A bundlerek elhagyják, ha nem importálod.
:::
