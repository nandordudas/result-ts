# Címkézett hibák

Egy **címkézett hiba** olyan egyszerű objektum, amelynek `type` mezője string literál. Ezek uniója leírja, milyen módokon hibázhat egy művelet:

<<< @/snippets/tagged-errors.ts#define

## `matchTag` - kimerítő kezelés {#matchtag}

<<< @/snippets/tagged-errors.ts#matchTag{4-6}

- Változatonként egy kezelő, mindegyik a **szűkített** tagot kapja (`e.reason`, `e.missing`, …).
- A visszatérési típus a kezelők visszatérési típusainak uniója.
- **Kimerítő**: ha kihagysz egy változatot, vagy később hozzáadsz egyet a `PaymentError`-hoz, minden rá épülő `matchTag` fordítási hibát ad:

```ts
Result.matchTag(e, {
  CardDeclined: e => 402,
  InsufficientFunds: e => 402,
}) // [!code error]
// ✗ Property 'ProviderDown' is missing in type '{ CardDeclined: …; InsufficientFunds: … }'
```

- **Futásidőben is biztonságos**: a típusáról hazudó adat (validálatlan tartalom ismeretlen `type`-pal) a címkét megnevező `TypeError`-t dob. Csak a kezelőobjektum saját kulcsai számítanak, így egy `constructor` vagy `toString` címke soha nem éri el az `Object.prototype`-ot.

## `catchTag` - egy változat kezelése {#catchtag}

<<< @/snippets/tagged-errors.ts#catchTag{3,4}

A kezelt címke **kikerül a hibatípusból**. A későbbi kódnak már nem kell számolnia vele - a fordító bizonyítja, hogy nem fordulhat elő.

## `isTagged` - szűkítés sima kódban

<<< @/snippets/tagged-errors.ts#isTagged

## Típussegédek

| Típus              | Jelentés                                     |
| ------------------ | -------------------------------------------- |
| `TagOf<E>`         | `E` `type` literáljainak uniója              |
| `ByTag<E, K>`      | `E` azon tagja(i), amelyek `type: K`         |
| `ErrOf<typeof fn>` | egy függvény, promise vagy result hibatípusa |

Lásd [Típussegédek](/hu/reference/types).

## Másik diszkrimináns: `taggedBy` {#taggedby}

A `matchTag`, a `catchTag` és az `isTagged` a `type` mezőt olvassa. Más mezővel címkézett unionokhoz (`_tag` Effect-stílusú kódban, `kind`) a `taggedBy(key)` ugyanezt a három segédet adja vissza az adott kulcsra:

<<< @/snippets/tagged-errors.ts#taggedBy{3}

Itt a `catchTag` függvény (`catchTag(result, tag, handler)`), mivel az `Ok` / `Err` metódusai mindig a `type` mezőt olvassák. A `TagOf<E, '_tag'>` és a `ByTag<E, K, '_tag'>` utolsó típusargumentumként kapja a kulcsot.
