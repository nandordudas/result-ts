# jQuery

A jQuery `$.ajax`-a egy jqXHR-t ad vissza, ami promise-szerű. A `Result.fromAsync` közvetlenül elfogadja, így a régi kód típusos hibákat kap a HTTP-réteg újraírása nélkül.

<<< @/../examples/browser/jquery.ts#getJson

- `0` státusz (offline, CORS, megszakítva) → `Network`; 2xx feldolgozhatatlan törzzsel → `Parse`; minden más → `Http` a státusszal.
- Nincs `.fail()` callback, nincs `try` / `catch`: a `getJson` soha nem utasít el.

## Mindkét kimenet megjelenítése

<<< @/../examples/browser/jquery.ts#render

A `match` állítja elő az elemet; a `matchTag` minden hibaváltozathoz üzenetet rendel. Egy új változat addig nem fordul le, amíg nem kap egyet.

## Forrás

happy-dom-ban, csonkolt `$.ajax`-szal tesztelve az [`examples/browser/jquery.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/browser/jquery.test.ts) fájlban:

<<< @/../examples/browser/jquery.ts
