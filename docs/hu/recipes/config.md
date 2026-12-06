# Konfigurációs fájl betöltése

Egy JSON konfigurációs fájl beolvasása, feldolgozása és validálása, hibamódonként egy címkézett hibával: a fájl nem olvasható, a JSON hibás, vagy egy mező rossz. A fájlleíró minden ágon bezáródik.

## Validálás

<<< @/../examples/config.ts#validate

- Az ellenőrzések fentről lefelé futnak a `Result.gen`-ben; minden hiba megnevezi a mezőt (`ports[1]`), hibaüzenethez készen.
- A `Result.all` egy iterátor-segéden minden portot validál, és az első rossznál megáll.

## Betöltés

<<< @/../examples/config.ts#load{3}

- A Node `FileHandle` megvalósítja a `Symbol.asyncDispose`-t, így az `await using` akkor is bezárja, ha az olvasás, a feldolgozás vagy a validálás hibázik.
- Az olvasási hibák (hiányzó fájl, könyvtár, nincs jogosultság) `Io` hibák lesznek az eredeti `cause`-zal; a `JSON.parse` hibái `Syntax` hibák.

## Forrás

Tesztelve: [`examples/examples.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/examples.test.ts), egy könyvtár útvonalával is: a fájl megnyílik, az olvasás hibázik, és az `await using` mégis bezárja.

<<< @/../examples/config.ts
