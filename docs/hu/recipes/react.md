# React

Egy hook, amely az aktuális bemenetekhez betölt egy `AsyncResult`-ot. Ha a bemenetek változnak (vagy a komponens lecsatolódik), az előző kérés az `AbortSignal`-ján keresztül **megszakad**, így egy lassú régi válasz soha nem írhatja felül az újabb állapotot.

<<< @/../examples/react/useAsyncResult.ts

## Egy komponensben

<<< @/../examples/react/UserCard.tsx

A `match` minden esethez JSX-et ad vissza; a `matchTag` kimerítővé teszi a hiba-UI-t.

::: tip Adatlekérő könyvtárakkal
A TanStack Query és az SWR elutasító promise-t vár a hibákhoz. Tartsd a Resultokat a szolgáltatásrétegben, és a szélen alakíts át: `queryFn: () => fetchUser(id).then(r => r.unwrap())`, vagy - hogy a típusos hibák a lekérdezés adatában maradjanak - add vissza magát a Resultot, és `match`-elj a `data`-n.
:::

## Forrás

Testing Library-vel, happy-dom-ban tesztelve az [`examples/react/react.test.tsx`](https://github.com/nandordudas/result-ts/blob/main/examples/react/react.test.tsx) fájlban, a kérés megszakításával együtt prop-változáskor.
