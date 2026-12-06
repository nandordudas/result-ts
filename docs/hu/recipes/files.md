# Fájlkezelés

A Node fs API-jai `code` stringekkel azonosított hibákat dobnak. Ez a recept egyszer leképezi őket címkézett hibákra, majd erre épít biztonságos műveleteket.

## Errno kódok címkézett hibaként

<<< @/../examples/files.ts#errno

Az `ENOENT`-ből `{ type: 'NotFound', path }` lesz, az `EACCES` / `EPERM`-ből `PermissionDenied`, és így tovább; minden más `Io` az eredeti kóddal.

## Atomi írás `await using`-gal

Az olvasóknak vagy a régi, vagy az új fájlt kell látniuk, soha nem félig írtat. Írj egy ideiglenes fájlba, `fsync`, aztán `rename`. Ha **bármelyik** lépés hibázik, az ideiglenes fájlnak el kell tűnnie:

<<< @/../examples/files.ts#atomic

A `TempFile` felszabadításkor törli magát, hacsak nincs beállítva a `committed`. Mivel a törzs egy `Result.genAsync`, az első `Err` lezárja, és az `await using` fordított sorrendben eltakarítja az ideiglenes fájlt és a fájlkezelőt. Sehol egy `try` / `finally`.

## Forrás

Tesztelve az [`examples/files.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/files.test.ts) fájlban, egy jogosultsági hibával együtt, amely nem hagyhat maga után ideiglenes fájlt:

<<< @/../examples/files.ts
