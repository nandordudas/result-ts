# API

```ts
import {
  assertErr,
  assertOk,
  Err,
  err,
  gen,
  Ok,
  ok,
  Result,
  ResultPromise,
  taggedBy,
  UnwrapError,
} from '@nandordudas/result-ts'
import type { AsyncResult, ByTag, ErrOf, OkOf, ResultJSON, TagOf } from '@nandordudas/result-ts'
```

A `Result` névtér minden tagja önálló exportként is elérhető (`Result.gen` = `gen`, `Result.try` = `tryCatch`). A két forma ugyanazokat a függvényeket jelenti; az önálló importokkal a bundler elhagyhatja, amit nem használsz.

## Konstruktorok

| Szignatúra                                        | Leírás                              |
| ------------------------------------------------- | ----------------------------------- |
| `ok<E = never>(): Result<void, E>`                | siker érték nélkül                  |
| `ok<T, E = never>(value: T): Result<T, E>`        | siker                               |
| `err<const E, T = never>(error: E): Result<T, E>` | hiba; a literál típusok megmaradnak |

A második típusparaméterre ritkán van szükség: a `never` bármilyen annotált visszatérési típushoz rendelhető. Csak egy annotálatlan, később újra értéket kapó változónál írd ki, pl. `let r = ok<number, ParseError>(0)`.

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

Tulajdonságok: `Ok#value`, `Err#error` (szűkítés után). A resultok megváltoztathatatlanok: semmi sem módosul, és az a metódus, amely változatlanul továbbad egy resultot (`map` egy `Err`-en, `mapErr` egy `Ok`-n, `inspect`, …), ugyanazt a példányt adja vissza másolat helyett. Egyik metódus sem kap el kivételt: a dobó callback kivétele továbbterjed.

## A `Result` névtér

| Névtér                                    | Önálló         | Leírás                                                                            |
| ----------------------------------------- | -------------- | --------------------------------------------------------------------------------- |
| `Result.ok` / `Result.err`                | `ok` / `err`   | a konstruktorok                                                                   |
| `Result.gen(function* () {…})`            | `gen`          | do-jelölés; lásd [Generátorok](/hu/guide/generators)                              |
| `Result.genAsync(async function* () {…})` | `genAsync`     | aszinkron do-jelölés                                                              |
| `Result.all(tuple \| iterable \| record)` | `all`          | az első `Err`, vagy minden érték a bemenet alakjában                              |
| `Result.try(f, onThrow?)`                 | `tryCatch`     | dobó függvény futtatása                                                           |
| `Result.fromAsync(f, onReject?)`          | `fromAsync`    | aszinkron függvény futtatása; soha nem utasít el                                  |
| `Result.wrap(fn, onThrow?)`               | `wrap`         | dobó függvény átalakítása; a paraméterek és a `this` megmaradnak                  |
| `Result.wrapAsync(fn, onReject?)`         | `wrapAsync`    | aszinkron függvény átalakítása                                                    |
| `Result.matchTag(error, handlers)`        | `matchTag`     | kimerítő illesztés; futásidőben `TypeError`, ha egy címkének nincs saját kezelője |
| `Result.isTagged(value, tag)`             | `isTagged`     | típusőr egy címkére                                                               |
| `Result.is(value)`                        | `isResult`     | a `value` `Ok` vagy `Err` (márka alapján; azonosít, nem hitelesít)                |
| `Result.isJSON(value)`                    | `isResultJSON` | a `value` `ResultJSON` alakú                                                      |
| `Result.fromJSON(json)`                   | `fromJSON`     | `Result` újraépítése; hibás alaknál `TypeError`                                   |

A `gen` / `genAsync` két hibás használatnál `Error`-t dob (nem `Err`-t): ha a törzs bezáráskor egy `finally` blokkban `yield*`-ol, vagy ha egy generátort egy `Err` kiadása után folytatnak. Mindkettő a hívó kód hibája.

## `ResultPromise`

`class ResultPromise<T, E> extends Promise<Result<T, E>>`: a Result metódusai egy promise-on. Lásd [Aszinkron láncolás](/hu/guide/async).

| Tag                                             | Visszatérési érték                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| `ResultPromise.from(resultOrPromise)`           | `ResultPromise<T, E>`; ha már az, változatlanul visszaadja          |
| `map(f)` / `mapErr(f)`                          | `ResultPromise`; az `f` lehet aszinkron                             |
| `andThen(f)` / `orElse(f)` / `catchTag(tag, f)` | `ResultPromise`; az `f` adhat `Result`-ot vagy `Promise<Result>`-ot |
| `inspect(f)` / `inspectErr(f)`                  | `ResultPromise<T, E>`                                               |
| `match({ ok, err })`                            | `Promise<A \| B>`                                                   |
| `unwrap()`                                      | `Promise<T>`; `Err` esetén `UnwrapError`-ral utasít el              |
| `unwrapOr(x)` / `unwrapOrElse(f)`               | `Promise<T \| U>`                                                   |
| `then` / `catch` / `finally`                    | sima `Promise` (a callbackek bármit visszaadhatnak)                 |

Nincs a `ResultPromise`-on: `ok`, `isOk` / `isErr`, `expect`, `unwrapErr`, `toJSON` és `yield*`. Előbb `await`-eld; az eredmény egy normál `Result`.

## `taggedBy(key)`

A címkesegédeket adja vissza olyan unionokhoz, amelyeket a `type` helyett a `key` mező különböztet meg. Lásd [Címkézett hibák](/hu/guide/tagged-errors#taggedby).

| Tag                         | Megfelelője                                                    |
| --------------------------- | -------------------------------------------------------------- |
| `isTagged(value, tag)`      | `Result.isTagged`, a `value[key]` mezőt olvassa                |
| `matchTag(error, handlers)` | `Result.matchTag`, kimerítő az `error[key]` szerint            |
| `catchTag(result, tag, f)`  | a `catchTag` metódus függvényként: `Result<T \| U, Rest \| F>` |

A `taggedBy`-t kulcsonként egyszer, modulszinten hívd meg, és használd újra a visszaadott objektumot.

## Egyéb önálló exportok

| Export                                             | Leírás                                                                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `assertOk(r, message?)` / `assertErr(r, message?)` | asszerciófüggvények; `UnwrapError`-t dobnak, utána szűkítenek                                                  |
| `UnwrapError`                                      | az `unwrap`, `expect`, `unwrapErr`, `assert*` dobja; a tartalom a `cause`-ban, a `name` értéke `'UnwrapError'` |
| `Ok`, `Err`                                        | az osztályok (az `instanceof` csomagpéldányok között is működik); a `new` helyett az `ok()` / `err()` ajánlott |

## Típusok

| Típus                                  | Leírás                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------- |
| `Result<T, E = Error>`                 | `Ok<T, E> \| Err<T, E>`                                                   |
| `AsyncResult<T, E = Error>`            | `Promise<Result<T, E>>`                                                   |
| `ResultJSON<T, E>`                     | `{ ok: true; value: T } \| { ok: false; error: E }`                       |
| `OkOf<X>` / `ErrOf<X>`                 | egy result, promise vagy függvény érték- / hibatípusa                     |
| `TagOf<E, Key?>` / `ByTag<E, K, Key?>` | egy union címkeliteráljai / tag címke szerint (`Key` alapértéke `'type'`) |

Példák: [Típussegédek](./types).
