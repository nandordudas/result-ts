# Teljesítmény

Egy valós kezelőben vett kompromisszumhoz lásd a [Költség és haszon](./cost-benefit) oldalt.

`pnpm bench`-csel (vitest bench) mérve, Node 26-on, Apple Siliconon. Az abszolút számok gépenként eltérnek; az arányok számítanak.

## Várható hibák: return, ne throw

| Művelet                       | művelet/s   |                      |
| ----------------------------- | ----------- | -------------------- |
| `return err({ type })`        | ~38 000 000 | **~40× gyorsabb**    |
| `throw new Error()` + `catch` | ~900 000    | stack trace-t rögzít |

| Hibatartalom       | művelet/s   |                           |
| ------------------ | ----------- | ------------------------- |
| `err({ type })`    | ~38 000 000 | **~30× gyorsabb**         |
| `err(new Error())` | ~1 200 000  | stack trace létrehozáskor |

Mindkét különbséget asszertálja a benchmarkcsomag (legalább 5×), így a `pnpm bench` elbukik, ha bármelyik csökken. A benchmarkok helyben futnak, nem a CI-ban: a megosztott futtatókon túl zajosak az időmérések ahhoz, hogy kaput építsünk rájuk.

## Az összerakás többletköltsége

| Stílus                                | művelet/s   |
| ------------------------------------- | ----------- |
| kézi `if (!r.ok) return err(r.error)` | ~37 000 000 |
| `andThen` lánc                        | ~36 000 000 |
| `Result.gen`                          | ~3 700 000  |

A `Result.gen` a generátorobjektumokért fizet: ~10× lassabb az `andThen`-nél, de még mindig másodpercenként milliónyi hívás. Az olvashatóságért használd; a forró ciklusokat írd `andThen`-re vagy kézi ellenőrzésre.

## Szűkítés

Az `r.ok` és az `r.isOk()` a leggyorsabb ellenőrzés; az `instanceof Ok` ~1,6× lassabb, mert a csomagpéldányok közötti márkát ellenőrzi.

## Méret

| Fájl                              | gzip    |
| --------------------------------- | ------- |
| `dist/result.js` (ESM, olvasható) | 1,9 kB  |
| `dist/result.min.js`              | 1,57 kB |

A CI méretkorlátja eltöri a buildet, ha bármelyik túllépi a határát.

### Mit tart meg a bundler

A csomag egyetlen ESM fájl `sideEffects: false` beállítással, és minden segéd önálló export is, így a bundler csak azt tartja meg, amit importálsz. Az `Ok` és az `Err` mindig benne van (a metódusok egyenként nem hagyhatók el). esbuilddel mérve, minifikálva + gzip:

| Import                             | gzip   |
| ---------------------------------- | ------ |
| `{ ok, err }`                      | 0,7 kB |
| `{ ok, err, gen }`                 | 0,8 kB |
| `{ ok, ResultPromise }`            | 0,9 kB |
| `{ ok, Result }` (a teljes névtér) | 1,2 kB |

Ha számít a csomagméret, a `gen`, `all`, `fromAsync` … függvényeket közvetlenül importáld, ne a `Result.`-on keresztül. Bundler nélkül is egyetlen fájl tölt be a leggyorsabban: egy kérés, Node-ban kb. 0,5 ms az import.
