# Generátorok (do-jelölés)

A valódi műveleteknek több lépésük van, és mindegyik hibázhat. Kombinátorokkal az egymásba ágyazás minden függő lépéssel nő:

<<< @/snippets/generators.ts#chain

A `Result.gen` lefuttat egy generátorfüggvényt, és ugyanezt a logikát fentről lefelé írhatod le:

<<< @/snippets/generators.ts#gen{3,4}

## Hogyan működik a `yield*`

- A `yield* ok(value)` **azonnal `value`-ra értékelődik** - a generátor fel sem függesztődik.
- A `yield* err(e)` átadja az `Err`-t a meghajtónak, amely **leállítja a generátort**, és a `Result.gen` ezt az `Err`-t adja vissza.
- A törzs saját `return`-jének `Result`-nak kell lennie (`ok(…)` vagy `err(…)`), ez lesz a végeredmény.
- A hibatípus minden `yield*`-olt és visszaadott hiba uniója.

Ez a Rust `?` operátora, `yield*`-nak írva.

<ArchifyDiagram name="gen" title="Result.gen: how one call runs" :height="560" />

## Aszinkron: `Result.genAsync` {#async-result-genasync}

<<< @/snippets/generators.ts#genAsync{2,3}

Aszinkron lépésekhez `yield* await promiseOfResult`; a szinkron resultok sima `yield*`-gal működnek ugyanabban a törzsben.

## Szabályok

::: warning A kivételeket nem kapja el
A `gen` / `genAsync` csak `Err` értékeket kezel. A törzsben dobott `throw` változatlanul továbbterjed - programhiba, nem várható hiba. A dobó API-kat csomagold be [`Result.try` / `fromAsync`](./interop) segítségével.
:::

::: danger Ne használj `yield*`-ot `finally`-ban
Ha egy `Err` befejezi a törzset, a meghajtó `return()`-nel zárja le a generátort. Egy `finally` blokkban lévő `yield*` félúton felfüggesztené a takarítást, ezért a `gen` inkább dob. A takarítást tedd [`using` deklarációkba](./resources).
:::

## Mikor melyiket

| Stílus                           | Mire a legjobb                                           | Költség (lásd [Teljesítmény](/hu/reference/performance)) |
| -------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| `Result.gen`                     | 3+ függő lépés, feltételek a lépések között, erőforrások | ~10× lassabb az `andThen`-nél (generátor-többletköltség) |
| `andThen` lánc                   | 1–2 lépés, pipeline-ok                                   | a leggyorsabb összerakás                                 |
| `if (!r.ok) return err(r.error)` | forró ciklusok                                           | összességében a leggyorsabb                              |

Mindhárom ugyanazt az eredményt adja; először olvashatóság szerint válassz, és a mért forró pontokat optimalizáld.
