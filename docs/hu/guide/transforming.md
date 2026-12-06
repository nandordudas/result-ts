# Átalakítás

Minden metódus létezik az `Ok`-n és az `Err`-en is, azonos szignatúrával - szűkítés nélkül hívhatod őket egy `Result`-on. A resultok megváltoztathatatlanok: semmi nem módosul, és a változatlanul továbbadott result ugyanaz a példány marad, nem másolódik.

## `map` és `mapErr`

<<< @/snippets/transforming.ts#map

- A `map` egy `Ok` értékét alakítja át; az `Err` érintetlenül halad tovább.
- A `mapErr` egy `Err` hibáját alakítja át; az `Ok` továbbhalad.

## `andThen` - a következő lépés is hibázhat

<<< @/snippets/transforming.ts#andThen{3}

Az `andThen` olyan függvényt vár, amely `Result`-ot ad vissza. A hibatípusok összeadódnak: egy `Result<A, E1>` láncolása egy `E2`-vel hibázó lépéssel `Result<B, E1 | E2>`-t ad.

::: tip Kettőnél több lépés?
A hosszú `andThen` láncok gyorsan egymásba ágyazódnak. A [`Result.gen`](./generators) ugyanezt a logikát egyenes vonalú kódként írja le.
:::

## `orElse` - helyreállás egy `Err`-ből

<<< @/snippets/transforming.ts#orElse{4}

Az `orElse` az `andThen` a hibaoldalon: adj vissza `ok(…)`-t a helyreálláshoz, vagy `err(…)`-t, hogy valami mással hibázzon. Az eredmény hibatípusa az, amit a kezelő visszaadhat - itt a kezelő újra `e`-t adja vissza, így `ConfigError` marad.

Egy címkézett union **egyetlen változatából** való helyreálláshoz a [`catchTag`](./tagged-errors#catchtag) pontosabb.

## `inspect` és `inspectErr` - mellékhatások

<<< @/snippets/transforming.ts#inspect

Naplózás vagy metrikák a result megváltoztatása nélkül. Mindkettő ugyanazt a példányt adja vissza.

## Puska

| Metódus                        | `Ok(v)` esetén       | `Err(e)` esetén                                |
| ------------------------------ | -------------------- | ---------------------------------------------- |
| `map(f)`                       | `Ok(f(v))`           | `Err(e)`                                       |
| `mapErr(f)`                    | `Ok(v)`              | `Err(f(e))`                                    |
| `andThen(f)`                   | `f(v)`               | `Err(e)`                                       |
| `orElse(f)`                    | `Ok(v)`              | `f(e)`                                         |
| `catchTag(tag, f)`             | `Ok(v)`              | `f(e)`, ha `e.type === tag`, különben `Err(e)` |
| `inspect(f)` / `inspectErr(f)` | lefut `f(v)` / semmi | semmi / lefut `f(e)`                           |
