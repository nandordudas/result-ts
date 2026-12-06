# Típussegédek

## `OkOf` / `ErrOf`

Kiolvassák a siker- vagy hibatípust egy `Result`-ból, egy `Promise`-ból, vagy egy ezeket visszaadó **függvényből** - így a típusok az implementációból jönnek, nem kell kétszer leírni őket:

```ts
async function transfer(/* … */) {
  return Result.genAsync(async function* () {
    /* … */
  })
}

type Receipt = OkOf<typeof transfer> // the success value
type TransferError = ErrOf<typeof transfer> // the union of every possible Err
```

## `TagOf` / `ByTag`

```ts
type PaymentError = { type: 'CardDeclined'; reason: string } | { type: 'ProviderDown'; retryAfter: number }

type Tags = TagOf<PaymentError> // 'CardDeclined' | 'ProviderDown'
type Down = ByTag<PaymentError, 'ProviderDown'> // { type: 'ProviderDown'; retryAfter: number }
```

Mindkettő kaphat egy opcionális utolsó argumentumot, amely megnevezi a diszkrimináns mezőt, ha az union nem `type` szerint címkézett:

```ts
type FetchError = { _tag: 'Timeout'; ms: number } | { _tag: 'Offline' }

type FetchTags = TagOf<FetchError, '_tag'> // 'Timeout' | 'Offline'
```

A hozzá illő futásidejű segédekhez lásd a [`taggedBy`](/hu/guide/tagged-errors#taggedby)-t.

## Tippek a típuskövetkeztetéshez

- Az `err` `const` típusparamétert használ: az `err({ type: 'NotFound' })` megtartja a `'NotFound'`-ot, nem kell `as const`.
- A `Result.gen`-en belül a hibatípus minden `yield*`-olt és visszaadott hiba uniója - nem kell annotálni.
- Az **exportált** függvényeket mégis annotáld; az union így átnézhető szerződés lesz.
- A metódusok szűkítetlen `Ok | Err`-en is hívhatók, mert mindkét osztály azonos szignatúrákat deklarál.
