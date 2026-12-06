# Miért Result?

A TypeScript szinte mindent nyomon követ egy függvényről - kivéve, hogyan hibázik. A `throw` nem látszik a szignatúrában, ezért minden hívónak el kell olvasnia az implementációt (és mindent, amit az meghív), hogy tudja, mi romolhat el.

## A kivételek elrejtik a szerződést

```ts
async function getUser(id: string): Promise<User> {
  const res = await fetch(`/users/${id}`) // can reject: network, abort, DNS
  if (!res.ok) throw new HttpError(res.status) // can throw
  return res.json() // can reject: invalid JSON
}
// The type says: Promise<User>. Nothing else.
```

A `catch (e)` ezután `unknown` értéket kap. Hogy milyen hibák léteznek, melyik próbálható újra, és melyik programhiba, az konvenció kérdése marad.

## A Result értékké teszi

```ts
type GetUserError =
  | { type: 'Network'; cause: unknown }
  | { type: 'HttpStatus'; status: number }
  | { type: 'InvalidJson' }

async function getUser(id: string): AsyncResult<User, GetUserError> {
  /* … */
}
// The type says exactly what can go wrong, and the compiler holds callers to it.
```

A hívás helyén a találgatásból ellenőrzés lesz:

::: code-group

```ts [throw-val]
try {
  render(await getUser(id))
} catch (e) {
  showError(e) // e: unknown - milyen hibák? ki tudja
}
```

```ts [Resulttal]
const result = await getUser(id)
result.match({
  ok: render,
  // minden változatnak saját kezelője; egy új változat itt fordítási hiba
  err: e => Result.matchTag(e, { Network: retryLater, HttpStatus: showStatus, InvalidJson: report }),
})
```

:::

## Várható hibák és programhibák

A result-ts egyetlen határvonalat húz, és minden más ebből következik:

|                        | Várható hiba                                                                            | Programhiba                                                    |
| ---------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Példák                 | hibás bemenet, nem található, ütközés, időtúllépés                                      | `undefined is not a function`, sérült invariáns                |
| Ki kezeli              | a hívó, kifejezetten                                                                    | senki - a kódot kell javítani                                  |
| Eszköz                 | `return err({ type: … })`                                                               | `throw`                                                        |
| A könyvtár viselkedése | típusos, láncolható, kimerítő                                                           | a `gen`, a kombinátorok és a `catchTag` **soha nem kapják el** |
| Stack trace            | nincs: a `type` és a mezők mondják meg, mi történt ([miért](./creating#no-stack-trace)) | van: megmondja, hol a hiba                                     |

::: tip Ökölszabály
Ha a hívó ésszerűen mást tehet miatta, az `Err`. Ha az egyetlen helyes reakció egy hibajelentés, hadd dobódjon.
:::

## Mit ad a result-ts egy sima unionhoz képest

- **Metódusok mindkét változaton** (`map`, `andThen`, `match`, …), amelyek szűkítés előtt is működnek.
- **Do-jelölés** `yield*`-gal egymásba ágyazott callbackek helyett - lásd [Generátorok](./generators).
- **Biztonságos erőforrások**: a korai kilépés felszabadítja a `using` erőforrásokat - lásd [Erőforrások felszabadítása](./resources).
- **Eszközök címkézett hibákhoz**: kimerítő `matchTag`, szűkítő `catchTag`, típussegédek.
- **Határsegédek** dobó kódhoz, JSON-hoz és workerekhez.

## Előzmények

A [typescript-result](https://github.com/everweij/typescript-result), a [neverthrow](https://github.com/supermacro/neverthrow) és az [Effect](https://effect.website) ugyanezt a területet járja be. A result-ts az explicit erőforrás-kezelésre (`using`, `DisposableStack`), a kimerítő címkézett hibákra és a kicsi, csak törölhető TypeScript-szintaxist használó forrásra fókuszál.
