# Dobó kód becsomagolása

A legtöbb API dob vagy elutasít. Alakítsd át őket **egyszer, a szélen**, és a dobott ismeretlen értéket képezd le egy címkézett hibára.

::: tip Lépésről lépésre
A [vizuális bemutató](./walkthrough) animálva mutatja be a `Result.try`-t és a `Result.fromAsync`-et a `JSON.parse`-on, a könyvtárat a választott bemenetekkel futtatva.
:::

## `Result.try` - szinkron

<<< @/snippets/interop.ts#try{5}

Leképező nélkül a hibatípus `Error`: az `Error` példányok megmaradnak (más realmből is, az `Error.isError` segítségével, ha elérhető); minden más dobott érték egy `Error`-ba csomagolódik, az eredetivel a `cause`-ban (az üzenet `String(value)`, vagy `'Non-Error value thrown'`, ha nem alakítható szöveggé, így maga az alapértelmezett leképező soha nem dob).

## `Result.fromAsync` - promise-ok

<<< @/snippets/interop.ts#fromAsync

A visszaadott promise **soha nem utasít el** (kivéve, ha maga a leképező dob, lásd lent). A függvényben az első `await` előtti szinkron dobást is elkapja. Ha további aszinkron lépéseket láncolnál rá lépésenkénti `await` nélkül, csomagold be a [`ResultPromise.from`](./async)-mal.

::: warning A `Result.try` nem vár
A `Result.try` szinkron. Aszinkron függvényre `Ok(promise)`-t ad vissza, és egy későbbi elutasítás típus nélkül szökik ki:

<<< @/snippets/interop.ts#async-pitfall

Mindenre, ami promise-t ad vissza, a `fromAsync` / `wrapAsync` való.
:::

## Csak azt képezd le, amire számítasz

Az a leképező, amely **minden** dobott értéket egyetlen `Err`-ré alakít, a programhibákat is „várható” hibává teszi. Képezd le a felismert okokat, a többit dobd tovább:

<<< @/snippets/interop.ts#rethrow{16,17}

Ha a leképező dob, a `Result.try` dob, a `fromAsync` pedig elutasít, így a programhibák továbbra is kivételként jelennek meg, pont mint a csomagoló nélkül.

## `Result.wrap` / `wrapAsync` - egy függvény egyszeri átalakítása

<<< @/snippets/interop.ts#wrap{2}

A becsomagolt függvény megtartja a paraméterlistáját és továbbadja a `this`-t, így közvetlenül lecserélheti az eredetit, metódusoknál is: a `client.safeQuery = Result.wrapAsync(client.query)` továbbra is `this === client`-tel hívja a `query`-t.

::: warning Túlterhelt és generikus függvények
A `JSON.parse` közvetlen becsomagolása az utolsó túlterhelést veszi. Egy típusos arrow függvény becsomagolásával (`(text: string): unknown => JSON.parse(text)`) te szabod meg a szignatúrát.
:::

## Hol alakíts át

```ts
// ✅ at the boundary, with a precise tagged error
const readConfig = Result.wrapAsync(
  (path: string) => readFile(path, 'utf8'),
  cause => ({ type: 'ConfigUnreadable' as const, cause }),
)

// ❌ in domain code: return err(...) directly instead of throwing and catching
```
