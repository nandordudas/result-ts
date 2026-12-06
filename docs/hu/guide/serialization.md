# Szerializálás

Az `Ok` és az `Err` osztálypéldányok. A structured clone (workerek, `postMessage`, `BroadcastChannel`), a `JSON.stringify` és a hálózati átvitel megtartja az **adatot**, de elveszíti a **metódusokat** - ezért a határon alakíts át kifejezetten.

## Küldés

<<< @/snippets/serialization.ts#send

A `toJSON()` `{ ok: true, value }` vagy `{ ok: false, error }` értéket ad. A `JSON.stringify(result)` automatikusan meghívja.

## Fogadás

<<< @/snippets/serialization.ts#receive{2,3}

- A `Result.isJSON(x)` az **alakot** ellenőrzi (`ok` és `value` / `error`).
- A `Result.fromJSON(x)` valódi `Ok` / `Err` példányt épít újra; hibás alaknál `TypeError`-t dob.

::: warning Validáld a tartalmat
A `fromJSON` az alakot ellenőrzi, nem a `value` / `error` típusát. Ha a küldő nem megbízható, használat előtt validáld a tartalmat (például a sémakönyvtáraddal).
:::

::: tip A címkézett hibák szerializálhatók, az `Error` példányok nem
A `JSON.stringify(new Error('x'))` eredménye `{}`. Az egyszerű címkézett hibák minden mezőjüket megtartják a határon át.
:::

A [worker threadek recept](/hu/recipes/workers) ezt végig alkalmazza.
