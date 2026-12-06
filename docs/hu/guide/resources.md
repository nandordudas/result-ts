# Erőforrások felszabadítása

Az explicit erőforrás-kezelés (`using`, `await using`, `DisposableStack`) szabványos JavaScript (ES2026), amit a Node ≥ 24 és a TypeScript ≥ 5.2 támogat. Természetesen illeszkedik a `Result.gen`-hez: egy korai `Err` **lezárja** a generátort, ami fordított sorrendben felszabadít minden `using` deklarációt, mielőtt az `Err` visszatér.

## `using` a `Result.gen`-en belül

<<< @/snippets/resources.ts#using{2,3}

Nincs `try` / `finally`, nincs kézi takarítás minden hibaágon - a kapcsolat sikernél, `Err`-nél és kivételnél is bezárul.

## Több erőforrás megszerzése: `DisposableStack`

Ha minden megszerzés hibázhat, a korábbiakat fel kell szabadítani, ha egy későbbi hibázik - sikernél viszont a **hívó** birtokolja őket:

<<< @/snippets/resources.ts#stack{6}

A `stack.move()` mindent kivisz a stackből, így a generátor elhagyása már nem szabadítja fel őket; a visszaadott objektum szabadítja fel őket, amikor a hívó `using` hatóköre véget ér.

## `await using`: visszagörgető tranzakciók

<<< @/snippets/resources.ts#await-using{13,14}

A `Result.genAsync` megvárja a `[Symbol.asyncDispose]`-t, mielőtt a promise-a teljesül, így a visszagörgetés befejeződik, mire a hívó megkapja az `Err`-t.

<ArchifyDiagram name="transaction" title="Transaction with await using: commit or roll back" :height="720" />

A teljes, tesztelt változat az [adatbázis-tranzakció recept](/hu/recipes/transaction).

::: info Futtatókörnyezet
Maga a könyvtár nem használ `using`-ot (fut Node 22-n és ES2022 böngészőkben). A te kódodnak Node ≥ 24 kell, vagy olyan TypeScript- / bundler-cél, amely átírja a `using`-ot.
:::
