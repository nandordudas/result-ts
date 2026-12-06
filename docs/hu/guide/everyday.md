# Hétköznapi példák

Kicsi, önálló esetek, amelyekkel minden héten találkozol. Mindegyik néhány sor, típusellenőrizve és a dokumentációval együtt futtatva.

## Query paraméter alapértékkel

<<< @/snippets/everyday.ts#query

A hiányzó paraméter itt nem hiba (alapértéke `1`), a szemét viszont az. Az `unwrapOr` mindkét esetben megjeleníti az oldalt.

## Elem keresése

<<< @/snippets/everyday.ts#find

Az `Array.find` `undefined`-ot ad, és elveszíti a keresett azonosítót. Az `Err` megtartja az üzenethez.

## Mentett beállítások olvasása

<<< @/snippets/everyday.ts#storage

Egy félig kiírt vagy kézzel szerkesztett `localStorage` érték miatt a `JSON.parse` dob. A [`tryCatch`](./interop) ebből `Err`-t csinál, az `unwrapOr` pedig az alapértékekre esik vissza ahelyett, hogy az oldal elromlana.

## Kötelező környezeti változók

<<< @/snippets/everyday.ts#env

A konfigurációt egyszer, induláskor ellenőrizd az [`all`](./collections) segítségével: az első hiányzó változót név szerint jelzi, mielőtt a szerver forgalmat kapna.

## Dátum feldolgozása

<<< @/snippets/everyday.ts#date

A `new Date('nonsense')` nem dob, hanem egy csendben továbbterjedő `Invalid Date`-et ad. Ha a szélen egyszer ellenőrzöd, a hiba láthatóvá válik.

## JSON lekérése

<<< @/snippets/everyday.ts#fetch

Három dolog romolhat el (hálózat, státusz, törzs), és mindegyik a `FetchError` egy változata. A [`ResultPromise`](./async) lépésenkénti `await` nélkül láncolja a lépéseket. A [HTTP-kliens recept](/hu/recipes/http) időkorlátot, dekódolást és újrapróbálást is ad hozzá.
