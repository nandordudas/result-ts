# Resultok létrehozása

## `ok` és `err`

<<< @/snippets/creating.ts#basics

Az `err` `as const` nélkül is megtartja a literál típusokat (`'timeout'`, nem `string`), így a címkézett hibák pontosak maradnak.

## Címkézett hibák

`Error` példányok helyett használj egyszerű objektumokat literál `type` mezővel:

<<< @/snippets/creating.ts#tagged{1,5}

|                                      | Címkézett objektum | `Error` példány                                                   |
| ------------------------------------ | ------------------ | ----------------------------------------------------------------- |
| Kimerítő `matchTag` / `catchTag`     | ✅                 | ❌                                                                |
| Költség                              | két kis objektum   | stack trace-t rögzít (~30× lassabb, lásd [lent](#no-stack-trace)) |
| `JSON.stringify`                     | a teljes tartalom  | `{}` - az üzenet és a mezők elvesznek                             |
| Átmegy workereken / `postMessage`-en | ✅                 | részben                                                           |

Az `Error`-t tartsd meg a programhibáknak - azoknak, amiket dobsz.

## Szándékosan nincs stack trace {#no-stack-trace}

A címkézett hiba azt rögzíti, **mi** romlott el, nem azt, hogy **hol**. Várható hibánál ez a jó alku:

- **A típus már megmondja, hol keress.** A `{ type: 'CardDeclined', reason }` egyetlen ismert helyről jön, és a hívó a `type` alapján kezeli, nem egy trace olvasásával. A stack trace arra válaszol, „melyik sorban van a hiba?”, a várható hiba pedig nem programhiba.
- **Olcsó.** Egy `Error` minden létrehozáskor bejárja a hívási vermet: az `err(new Error())` ~30× lassabb, mint az `err({ type })`. A várható hibák gyakoriak lehetnek (validálás minden kérésnél), így ez a költség forró ágra kerülne.
- **Adat.** Egy egyszerű objektum szerializálható, átmegy workereken, és tesztben `toStrictEqual`-lal összevethető. A stack fájlútvonalakból álló többsoros szöveg: zaj a típus szerint csoportosító logokban, és információszivárgás egy HTTP-válaszban.

Amit feladsz, és hogyan kapod vissza, ahol számít:

- **Nincs kiindulási hely.** Ha ugyanaz a `type` több helyről is jöhet, add hozzá a megkülönböztető mezőket (`id`, `path`, `field`, `step`), ahogy a receptek teszik. A mezők kereshetők a strukturált logokban, a trace nem.
- **A becsomagolt kivételek megtartják a trace-üket.** Ha a `Result.try` / `fromAsync` egy dobott `Error`-t képez le, tartsd meg `cause`-ként (`cause => ({ type: 'Network', cause })`): az eredeti stack ott marad a naplózáshoz.
- **Az összeomlásnak továbbra is van.** Az `unwrap()`, az `expect()` és az `assertOk()` `UnwrapError`-t dob: valódi `Error`, amelynek a stackje a sikert feltételező kódra mutat, a tartalom a `cause`-ban. A programhibák továbbra is teljes trace-szel dobnak.

Ha egy hiba diagnosztizálásához stack trace kell, valószínűleg programhiba: hadd dobjon.

## Annotáld az exportált függvényeket

<<< @/snippets/creating.ts#annotate{2}

A típuskövetkeztetés működik, de egy explicit visszatérési típus stabil, átnézhető szerződéssé teszi a hibauniont - egy új hibamód látható szignatúra-változás lesz.

## A `Result` típus _és_ érték

```ts
import { Result } from '@nandordudas/result-ts'

function f(): Result<number, string> {
  /* … */
} // the type
Result.gen(function* () {
  /* … */
}) // the namespace of helpers
```

Az `Ok` és az `Err` osztályok, így az `instanceof` is működik - még duplikált telepítések között is (lásd [Asszerciók és őrök](./assertions)).
