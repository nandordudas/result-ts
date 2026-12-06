# Költség és haszon

Mibe kerül egy Result futásidőben, és mit kapsz érte? Minden alábbi szám ebben a repóban **mért** érték (`pnpm bench`, Node 26, Apple Silicon); a saját számaidhoz futtasd a saját gépeden. Az arányok gépek között stabilak, az abszolút nanoszekundumok nem.

## Valós terhelés

A `bench/realistic.bench.ts` egy rendeléskezelőt futtat: JSON-törzs feldolgozása, három mező validálása, végösszeg kiszámítása. Iterációnként 100 kérés; a hibák fele érvénytelen JSON, fele érvénytelen mező.

| Érvénytelen kérések | throw / catch | Result `andThen`   | kézi `if (!r.ok) return err(r.error)` | `Result.gen`    |
| ------------------- | ------------- | ------------------ | ------------------------------------- | --------------- |
| **0 %**             | 129 ns        | 132 ns (**+2 %**)  | 130 ns (**+1 %**)                     | 411 ns (+219 %) |
| **10 %**            | 257 ns        | 209 ns (**−19 %**) | 213 ns (**−17 %**)                    | 505 ns (+96 %)  |
| **50 %**            | 804 ns        | 498 ns (**−38 %**) | 505 ns (**−37 %**)                    | 827 ns (+3 %)   |

<small>Idő kérésenként; a kisebb a jobb. A százalékok a throw / catch-hez viszonyítanak.</small>

### Hogyan olvasd a táblázatot

- **A sikeres ág költsége kérésenként néhány ns** `andThen`-nel vagy kézi korai visszatéréssel - két kis objektum lefoglalása. Egy ~130 ns-os kezelőhöz képest ez +1–7 % (ebben a mérésben +1–2 %; korábbi mérésekben legfeljebb +7 %); bármihez képest, ami I/O-t végez (egy tipikus adatbázis-lekérdezés 0,1–1 ms, azaz 100 000–1 000 000 ns), mérhetetlen.
- **A megtérülési pont alacsony.** A dobás stack trace-t rögzít (~1 µs). Amint a hívások néhány százaléka hibázik, a Result **gyorsabb**; 10 % hibánál már 18 %-kal nyer.
- **A `Result.gen` hívásonként ~280 ns** (generátorobjektum + meghajtó). I/O mellett lényegtelen, szoros CPU-ciklusokban észrevehető. Szolgáltatásokban és kezelőkben az olvashatóságért használd; forró ciklusokban `andThen`-t vagy korai visszatérést.

## Mikrobenchmarkok

| Művelet                                                 | Átviteli sebesség                     |
| ------------------------------------------------------- | ------------------------------------- |
| `return err({ type })` vs `throw new Error()` + `catch` | **~40× gyorsabb**                     |
| `err({ type })` vs `err(new Error())`                   | **~30× gyorsabb** (nincs stack trace) |
| `ok(x).map(f).map(g)` vs sima kód                       | ~6 %-kal lassabb                      |
| `r.ok` vs `instanceof Ok`                               | ~1,6× gyorsabb (márkaellenőrzés)      |

A ~30×-os különbség az a stack trace, amit egy `Error` létrehozáskor rögzít. Hogy várható hibáknál miért jó elhagyni, és mit veszítesz vele, a [Resultok létrehozása](/hu/guide/creating#no-stack-trace) oldalon olvasható.

A nyers táblázatokért lásd a [Teljesítmény](./performance) oldalt.

## Mit vesz meg ez a költség

A teljesítmény a kompromisszum kisebbik fele. Ezeket a hibaosztályokat a Result **futásidejű meglepetésekből** **fordítási hibákká** vagy garantált viselkedéssé alakítja:

| Probléma Result nélkül                                                                          | result-ts-sel                                                                | Hol                                                 |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------- |
| Egy függvény hibamódjai láthatatlanok; a hívók élesben fedezik fel őket                         | A hibaunion a visszatérési típus része                                       | [Resultok létrehozása](/hu/guide/creating)          |
| A `catch (e)` `unknown`-t kap; a kód `instanceof`-fal / stringekkel találgat                    | Az `e` típusos, címkézett union                                              | [Címkézett hibák](/hu/guide/tagged-errors)          |
| Új hibamód kerül be; a régi hívási helyek csendben figyelmen kívül hagyják                      | A `matchTag` addig nem fordul le, amíg minden kezelő le nem fedi             | [Címkézett hibák](/hu/guide/tagged-errors#matchtag) |
| Egy korai `return` / `throw` kihagyja a takarítást: szivárgó kapcsolatok, nyitott fájlok, zárak | Egy `Err` lezárja a generátort; a `using` / `await using` mindig felszabadít | [Erőforrások felszabadítása](/hu/guide/resources)   |
| Egy hibás lépés után félig írt tranzakció véglegesítődik                                        | Bármely `Err` visszagörget, mielőtt a hívó látja                             | [Drizzle recept](/hu/recipes/drizzle)               |
| Egy elfelejtett `await` miatt az elutasításból kezeletlen elutasítás lesz                       | A `fromAsync` / `wrapAsync` soha nem utasít el; a hiba érték                 | [Dobó kód becsomagolása](/hu/guide/interop)         |
| A hibák `{}`-ként mennek át workereken / HTTP-n (`JSON.stringify(new Error())`)                 | A címkézett hibák szerializálhatók; a `toJSON` / `fromJSON` újraépít         | [Szerializálás](/hu/guide/serialization)            |
| Az újrapróbálás mindent újrapróbál, a programhibákat is                                         | Az újrapróbálási szabály egy predikátum a hiba**típusok** felett             | [HTTP-kliens](/hu/recipes/http)                     |
| A programhibák és a várható hibák egy `catch`-en osztoznak                                      | A programhibák továbbra is dobnak; csak a várható hibák `Err`-ek             | [Miért Result?](/hu/guide/why)                      |

## Mikor ne használd

- **Forró numerikus ciklusokban**, ahol minden nanoszekundum számít, és a hiba lehetetlen vagy programhiba.
- **Olyan kódban, amely csak programhibából hibázhat**: hadd dobjon.
- **Vékony csomagolókban**, amelyek azonnal újradobnak - a határon alakíts át, ne minden rétegben.
