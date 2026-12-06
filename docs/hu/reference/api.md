# API

```ts
import { err, gen, ok, Result, ResultPromise, taggedBy } from '@nandordudas/result-ts'
import type { AsyncResult, ByTag, ErrOf, OkOf, ResultJSON, TagOf } from '@nandordudas/result-ts'
```

A `Result` névtér minden tagja önálló exportként is elérhető (`Result.gen` = `gen`, `Result.try` = `tryCatch`). A két forma ugyanazokat a függvényeket jelenti; az önálló importokkal a bundler elhagyhatja, amit nem használsz.

## Konstruktorok

| Szignatúra                                 | Leírás                              |
| ------------------------------------------ | ----------------------------------- |
| `ok(): Result<void, never>`                | siker érték nélkül                  |
| `ok<T>(value: T): Result<T, never>`        | siker                               |
| `err<const E>(error: E): Result<never, E>` | hiba; a literál típusok megmaradnak |

## Metódusok (az `Ok`-n és az `Err`-en)

| Metódus                        | Visszatérési érték                               | Leírás                                          |
| ------------------------------ | ------------------------------------------------ | ----------------------------------------------- |
| `ok`                           | `true` / `false`                                 | diszkrimináns; az `if (r.ok)` szűkít            |
| `isOk()` / `isErr()`           | típusőr                                          | `Ok`-ra / `Err`-re szűkít                       |
| `map(f)`                       | `Result<U, E>`                                   | az érték átalakítása                            |
| `mapErr(f)`                    | `Result<T, F>`                                   | a hiba átalakítása                              |
| `andThen(f)`                   | `Result<U, E \| F>`                              | hibázható lépés láncolása                       |
| `orElse(f)`                    | `Result<T \| U, F>`                              | helyreállás egy `Err`-ből                       |
| `catchTag(tag, f)`             | `Result<T \| U, Exclude<E, { type: tag }> \| F>` | egy címkézett változat kezelése                 |
| `inspect(f)` / `inspectErr(f)` | ugyanaz a példány                                | mellékhatás az értéken / hibán                  |
| `match({ ok, err })`           | `A \| B`                                         | mindkét eset kezelése                           |
| `unwrapOr(fallback)`           | `T \| U`                                         | érték vagy tartalék                             |
| `unwrapOrElse(f)`              | `T \| U`                                         | érték vagy kiszámolt tartalék                   |
| `unwrap()`                     | `T`                                              | érték, vagy `UnwrapError`-t dob                 |
| `expect(message)`              | `T`                                              | érték, vagy `UnwrapError(message)`-t dob        |
| `unwrapErr()`                  | `E`                                              | hiba, vagy `UnwrapError`-t dob                  |
| `toJSON()`                     | `ResultJSON<T, E>`                               | egyszerű objektum forma                         |
| `[Symbol.iterator]()`          | generátor                                        | lehetővé teszi a `yield*`-ot a `Result.gen`-ben |

Tulajdonságok: `Ok#value`, `Err#error` (szűkítés után).

## A `Result` névtér

| Névtér                                    | Önálló         | Leírás                                               |
| ----------------------------------------- | -------------- | ---------------------------------------------------- |
| `Result.ok` / `Result.err`                | `ok` / `err`   | a konstruktorok                                      |
| `Result.gen(function* () {…})`            | `gen`          | do-jelölés; lásd [Generátorok](/hu/guide/generators) |
| `Result.genAsync(async function* () {…})` | `genAsync`     | aszinkron do-jelölés                                 |
| `Result.all(tuple \| iterable \| record)` | `all`          | az első `Err`, vagy minden érték a bemenet alakjában |
| `Result.try(f, onThrow?)`                 | `tryCatch`     | dobó függvény futtatása                              |
| `Result.fromAsync(f, onReject?)`          | `fromAsync`    | aszinkron függvény futtatása; soha nem utasít el     |
| `Result.wrap(fn, onThrow?)`               | `wrap`         | dobó függvény átalakítása                            |
| `Result.wrapAsync(fn, onReject?)`         | `wrapAsync`    | aszinkron függvény átalakítása                       |
| `Result.matchTag(error, handlers)`        | `matchTag`     | kimerítő illesztés egy címkézett unionon             |
| `Result.isTagged(value, tag)`             | `isTagged`     | típusőr egy címkére                                  |
| `Result.is(value)`                        | `isResult`     | a `value` `Ok` vagy `Err` (márka alapján)            |
| `Result.isJSON(value)`                    | `isResultJSON` | a `value` `ResultJSON` alakú                         |
| `Result.fromJSON(json)`                   | `fromJSON`     | `Result` újraépítése; hibás alaknál `TypeError`      |

## `ResultPromise`

`class ResultPromise<T, E> extends Promise<Result<T, E>>`: a Result metódusai egy promise-on. Lásd [Aszinkron láncolás](/hu/guide/async).

| Tag                                             | Visszatérési érték                                    |
| ----------------------------------------------- | ----------------------------------------------------- |
| `ResultPromise.from(resultOrPromise)`           | `ResultPromise<T, E>`                                 |
| `map(f)` / `mapErr(f)`                          | `ResultPromise`; az `f` lehet aszinkron               |
| `andThen(f)` / `orElse(f)` / `catchTag(tag, f)` | `ResultPromise`; az `f` adhat `Promise<Result>`-ot is |
| `inspect(f)` / `inspectErr(f)`                  | `ResultPromise<T, E>`                                 |
| `match({ ok, err })`                            | `Promise<A \| B>`                                     |
| `unwrap()` / `unwrapOr(x)` / `unwrapOrElse(f)`  | `Promise<T>` / `Promise<T \| U>`                      |

## `taggedBy(key)`

`{ isTagged, matchTag, catchTag }`-ot ad vissza, amelyek a `type` helyett a `key` mezőt olvassák; a `catchTag(result, tag, f)` itt függvény. Lásd [Címkézett hibák](/hu/guide/tagged-errors#taggedby).

## Egyéb önálló exportok

| Export                                             | Leírás                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `assertOk(r, message?)` / `assertErr(r, message?)` | asszerciófüggvények; `UnwrapError`-t dobnak, utána szűkítenek                 |
| `UnwrapError`                                      | az `unwrap`, `expect`, `unwrapErr`, `assert*` dobja; a tartalom a `cause`-ban |
| `Ok`, `Err`                                        | az osztályok (az `instanceof` csomagpéldányok között is működik)              |

## Típusok

| Típus                                  | Leírás                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------- |
| `Result<T, E = Error>`                 | `Ok<T, E> \| Err<T, E>`                                                   |
| `AsyncResult<T, E = Error>`            | `Promise<Result<T, E>>`                                                   |
| `ResultJSON<T, E>`                     | `{ ok: true; value: T } \| { ok: false; error: E }`                       |
| `OkOf<X>` / `ErrOf<X>`                 | egy result, promise vagy függvény érték- / hibatípusa                     |
| `TagOf<E, Key?>` / `ByTag<E, K, Key?>` | egy union címkeliteráljai / tag címke szerint (`Key` alapértéke `'type'`) |

Példák: [Típussegédek](./types).
