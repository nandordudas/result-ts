# Drizzle-tranzakciók

A [Drizzle](https://orm.drizzle.team) visszagörgeti a tranzakciót, ha a callbackje dob (vagy meghívja a `tx.rollback()`-et). Az `inTransaction` ezt Resultokhoz illeszti: **az Ok véglegesít, az Err visszagörget**, és a hívó az `Err`-t típusos értékként kapja kivétel helyett.

## A híd

<<< @/../examples/drizzle.ts#bridge

- A törzs `AsyncResult`-ot ad vissza. `Err` esetén a segéd megjegyzi, meghívja a `tx.rollback()`-et (ami a Drizzle-ön belül dob), majd visszaadja a megjegyzett `Err`-t.
- Egy valódi driverhiba (megszorítás megsértése, megszakadt kapcsolat, hibás SQL) szintén visszagörget, és `{ type: 'Database', cause }` lesz belőle.

## Egy átutalás

<<< @/../examples/drizzle.ts#transfer

A törzsben minden ellenőrzés típusos hiba. Az `Err` előtti írásokat az adatbázis görgeti vissza, nem kézzel.

::: tip Ugyanez a minta más driverekhez
A híd csak arra támaszkodik, hogy „dobás a callbackben → visszagörgetés”. A Prisma `$transaction`, a Kysely `transaction().execute` és a `node-postgres` `BEGIN` / `ROLLBACK`-kel ugyanígy működik. Kézzel írt tranzakcióobjektumhoz lásd az [`await using` receptet](./transaction).
:::

## Forrás

[PGlite](https://pglite.dev)-tal tesztelve (WASM-ra fordított Postgres, folyamaton belül: nem kell szerver) az [`examples/drizzle.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/drizzle.test.ts) fájlban:

<<< @/../examples/drizzle.ts
