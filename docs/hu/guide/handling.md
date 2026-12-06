# Resultok kezelése

Egy `Result`-ból egy ponton valami más lesz: válasz, kirajzolt nézet, naplósor. Válaszd a helyhez illő eszközt.

## Szűkítés

<<< @/snippets/handling.ts#narrow

Az `r.ok` literál diszkrimináns (`true` / `false`), így az `if (r.ok)` pontosan úgy szűkít, mint egy kézzel írt union. Az `isOk()` / `isErr()` típusőrök, jól olvashatók feltételekben.

## `match` - mindkét eset egyetlen kifejezésként

<<< @/snippets/handling.ts#match

Az eredmény típusa a két kezelő visszatérési típusainak uniója. Címkézett hibáknál kombináld a [`matchTag`](./tagged-errors#matchtag)-gel, hogy minden változatot kezelj.

## Tartalék értékek

<<< @/snippets/handling.ts#fallbacks

## `unwrap` és `expect` - csak invariánsokhoz

<<< @/snippets/handling.ts#unwrap

::: warning
Az `unwrap()` egy várható hibát visszaalakít kivétellé. Teszteknél, szkripteknél és ott használd, ahol egy `Err` tényleg programhiba - és inkább az `expect(message)`-et válaszd, hogy az összeomlás megmagyarázza, _miért_ nem kellett volna megtörténnie. Mindkettő `UnwrapError`-t dob, a tartalommal a `cause`-ban.
:::

## Korai visszatérés

Egy olyan függvényben, amely **más** sikertípusú `Result`-ot ad vissza, adj vissza új `Err`-t:

```ts
function total(body: string): Result<number, OrderError> {
  const order = parse(body) // Result<Order, OrderError>
  if (!order.ok) return err(order.error) // ✅ Err<never, OrderError>
  // if (!order.ok) return order          // ✗ Err<Order, …> is not Result<number, …>
  return ok(order.value.quantity * order.value.unitPrice)
}
```

A `Result.gen` ezt elvégzi helyetted a `yield*`-gal.

## Választás

| Amire szükséged van…      | Használd                                 |
| ------------------------- | ---------------------------------------- |
| különböző kódutak         | `if (r.ok)` / `r.isErr()`                |
| egy érték mindkét esetből | `match`                                  |
| alapértelmezés            | `unwrapOr` / `unwrapOrElse`              |
| változatonkénti kezelés   | `Result.matchTag`                        |
| összeomlás magyarázattal  | `expect(message)`                        |
| asszerció tesztben        | [`assertOk` / `assertErr`](./assertions) |
