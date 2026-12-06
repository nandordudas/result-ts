# Asszerciók és őrök

## `assertOk` / `assertErr`

TypeScript asszerciófüggvények: `UnwrapError`-t dobnak (a tartalommal a `cause`-ban), ha az elvárás nem teljesül, és utána **szűkítik** a változót:

<<< @/snippets/assertions.ts#assert{1,2}

Tesztekben és inicializáló kódban kiválóak. Éles kódban inkább kezeld mindkét esetet.

::: info Közvetlenül hívd őket
Az asszerciós szignatúrák csak deklarált néven hívva szűkítenek (`assertOk(r)`). Típus nélküli objektumon keresztül hívva TS2775-ös TypeScript-hibát kapsz, ezért önálló exportok.
:::

## Őrök

<<< @/snippets/assertions.ts#guards

Az `instanceof Ok` / `Err` és a `Result.is` közös márkát (`Symbol.for('result-ts.Result@1')`) használ, így a csomag **egy második példányából** származó resultokat is felismeri (monorepók, duplikált telepítések, becsomagolt függőségek).

A márka szándékosan nyilvános (a csomag minden példányának meg kell találnia), így egy őr **azonosítja** a resultokat, nem hitelesíti őket: ugyanabban a realmben futó kód hamisíthat egyet. A JSON-ból vagy `postMessage`-ből érkező adat nem hordozhatja a szimbólumot; azt a [`Result.isJSON`](./serialization#fogadas)-nal ellenőrizd.

Forró utakon az `r.ok` a leggyorsabb ellenőrzés - lásd [Teljesítmény](/hu/reference/performance).

## `UnwrapError`

<<< @/snippets/assertions.ts#unwrap-error

Az `unwrap`, az `expect`, az `unwrapErr`, az `assertOk` és az `assertErr` mind `UnwrapError`-t dob; a váratlan tartalom a `cause`-ban van, amit a loggerek és a Node inspector kiírnak.
