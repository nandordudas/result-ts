# Átállás try / catch-ről

**Egyszerre egy hívási útvonalat** alakíts át, **a szélektől befelé**. Minden lépés lefordul, és megtartja azt a viselkedést, amire a még át nem alakított hívók építenek, így az átállás bárhol megállhat vagy szünetelhet.

## A kiindulópont

<<< @/snippets/migration.ts#before

Három hibamód, egyik sincs a szignatúrában: hiányzó kosár, üres kosár és elutasított kártya. A hívók az implementáció elolvasásával találják meg őket.

## 1. A hibák összegyűjtése és besorolása

Minden módra, ahogy a hívási útvonal ma hibázhat (`throw`, elutasított promise, „nem található” jelentésű `null`), döntsd el: reagálhat-e rá ésszerűen a hívó? Ha igen, **várható hiba**, és címkézett változat lesz belőle. Minden más (hibás kód, sérült invariáns, ismeretlen driverhiba) **programhiba**, és továbbra is dob.

<<< @/snippets/migration.ts#errors

## 2. A dobó szélek becsomagolása, a törzs átalakítása

<<< @/snippets/migration.ts#after{6,7,10}

- A dobó külső hívások leképezővel a [`Result.fromAsync`](./interop)-on mennek át. A leképező a felismert okokra változatot ad vissza, **a többit továbbdobja**, így egy programhibából nem lesz csendben várható hiba.
- A várható ágon lévő `throw`-ból `return err(…)` lesz.
- A `try` / `await` sorozatból [`Result.genAsync`](./generators) lesz `yield* await`-tel.
- A visszatérési típus annotált: a hibaunió most már a szerződés.

## 3. A régi hívók működőképesek maradnak

A még kivételt váró hívók egysoros átmeneti réteget kapnak, amíg felfelé haladsz:

<<< @/snippets/migration.ts#shim

Az `unwrap()` `UnwrapError`-t dob, a `cause`-ban az eredeti változattal. Töröld a réteget, amint a hívói át vannak alakítva.

## 4. A kezelés feljebb költözik

A hívónál a `try` / `catch`-ből `match` + `matchTag` lesz. A kezelő kimerítő: egy új `CheckoutError` változat itt fordítási hiba, amíg nem kap ágat.

<<< @/snippets/migration.ts#handle

## Kész, ha

- a hívási útvonal egyetlen várható ágán sem maradt `throw`;
- egyetlen `catch` sem vizsgál hibaüzenetet vagy hibaosztályt;
- a hibaunió minden exportált szignatúrában látszik;
- a típusellenőrzés átmegy.

## Gyakori hibák

| Hiba                                                                      | Helyette                                                                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Egyetlen mindent elnyelő leképező: `cause => ({ type: 'Failed', cause })` | az ismert okok pontos változatokra, a többi továbbdobva                                                |
| `Error` példányok `Err` tartalomként                                      | egyszerű címkézett objektumok: szerializálhatók, nincs stack trace költségük                           |
| Programhibák (`TypeError`, `RangeError`) `Err`-ré alakítása               | hadd dobjanak; a teszteknek el kell rajtuk bukniuk                                                     |
| `if (!r.ok) return r` más sikertípusú függvényben                         | `return err(r.error)`, vagy `yield*` a `Result.gen`-ben (lásd [Kezelés](./handling#korai-visszateres)) |
| `Result.try(async () => …)`                                               | `Result.fromAsync`: a `try` nem vár (lásd [Becsomagolás](./interop))                                   |
| Hívottak és hívók átalakítása egy lépésben                                | az `unwrap()` réteg kicsiben tartja a lépéseket                                                        |
