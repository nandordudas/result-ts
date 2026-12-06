# HTTP-kliens

Egy `fetch`-csomagoló, amelyben minden hibamód címkézett hiba a szignatúrában: hálózat, időtúllépés, HTTP-státusz, hibás JSON és dekódolás. Egy generikus `withRetry` csak az átmeneti hibákat próbálja újra.

<ArchifyDiagram name="http" title="HTTP client: every failure is a tagged Err" :height="640" />

## Kiemelések

- Egyetlen `AbortSignal.timeout` határidő fedi a fejléceket **és** a törzset; az `AbortSignal.any` hozzákapcsolja a hívó jelét. Az elutasítás-leképező a `deadline.aborted` alapján különbözteti meg a `Timeout`-ot a `Network`-től.
- Egy nem 2xx válasz eldobja a törzsét (felszabadítja a kapcsolatot), és `HttpStatus` lesz belőle.
- A `decodeUser` az `unknown` JSON-ból típusos `User`-t csinál egy rekordon futó `Result.all`-lal.
- A `getUser` a `ResultPromise.from`-mal láncolja a dekódolást a kérésre, lépésenkénti `await` nélkül.
- A `withRetry` generikus a hibatípusra; a szabály (`isTransient`) egy egyszerű predikátum a címkézett union felett.

## Forrás

A teljes példa, helyi HTTP-szerverrel tesztelve az [`examples/http.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/http.test.ts) fájlban:

<<< @/../examples/http.ts
