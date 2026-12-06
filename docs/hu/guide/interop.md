# Dobó kód becsomagolása

A legtöbb API dob vagy elutasít. Alakítsd át őket **egyszer, a szélen**, és a dobott ismeretlen értéket képezd le egy címkézett hibára.

## `Result.try` - szinkron

<<< @/snippets/interop.ts#try{5}

Leképező nélkül a hibatípus `Error`: az `Error` példányok megmaradnak (más realmből is, az `Error.isError` segítségével, ha elérhető); minden más dobott érték egy `Error`-ba csomagolódik, az eredetivel a `cause`-ban.

## `Result.fromAsync` - promise-ok

<<< @/snippets/interop.ts#fromAsync

A visszaadott promise **soha nem utasít el**. A függvényben az első `await` előtti szinkron dobást is elkapja. Ha további aszinkron lépéseket láncolnál rá lépésenkénti `await` nélkül, csomagold be a [`ResultPromise.from`](./async)-mal.

## `Result.wrap` / `wrapAsync` - egy függvény egyszeri átalakítása

<<< @/snippets/interop.ts#wrap{2}

A becsomagolt függvény megtartja a paraméterlistáját, így közvetlenül lecserélheti az eredetit.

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
