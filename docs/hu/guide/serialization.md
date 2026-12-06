# Szerializálás

Az `Ok` és az `Err` osztálypéldányok. A structured clone (workerek, `postMessage`, `BroadcastChannel`), a `JSON.stringify` és a hálózati átvitel megtartja az **adatot**, de elveszíti a **metódusokat** - ezért a határon alakíts át kifejezetten.

## Küldés

<<< @/snippets/serialization.ts#send

A `toJSON()` `{ ok: true, value }` vagy `{ ok: false, error }` értéket ad. A `JSON.stringify(result)` automatikusan meghívja.

## Fogadás

<<< @/snippets/serialization.ts#receive{2,3}

- A `Result.isJSON(x)` az **alakot** ellenőrzi (`ok` és saját `value` / `error`; az örökölt tulajdonságok nem számítanak).
- A `Result.fromJSON(x)` valódi `Ok` / `Err` példányt épít újra; hibás alaknál `TypeError`-t dob.

::: warning Validáld a tartalmat
A `fromJSON` az alakot ellenőrzi, nem a `value` / `error` típusát. Ha a küldő nem megbízható, használat előtt validáld a tartalmat (például a sémakönyvtáraddal).
:::

## Hibák küldése klienseknek

A `toJSON()` a **teljes** hibát szerializálja, a hibakereséshez megtartott `cause`-t is. Egy driverhiba felsorolható mezői (constraint- és táblanevek, a hibás sor értékei, néha személyes adatok) így eljutnak a kliensig. A határon képezd le a belső hibákat egy nyilvános alakra:

<<< @/snippets/serialization.ts#public{6,11}

Az eredeti `Err`-t (a `cause`-zal) a szerveren naplózd; csak a leképezettet küldd el. Ugyanez igaz az `UnwrapError`-ra, amelynek a `cause`-a a teljes tartalom.

::: tip A címkézett hibák szerializálhatók, az `Error` példányok nem
A `JSON.stringify(new Error('x'))` eredménye `{}`. Az egyszerű címkézett hibák minden mezőjüket megtartják a határon át.
:::

A [worker threadek recept](/hu/recipes/workers) ezt végig alkalmazza.
