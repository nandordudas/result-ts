# Vizuális bemutató

Hogyan lesz egy kivételt dobó hívásból `Result`, és mit ad a `Result`, amit a nyers érték nem. Válassz bemenetet, majd lépkedj a **Tovább** gombbal vagy a nyílbillentyűkkel, vagy nyomd meg a **Lejátszás** gombot. A kimenet doboz azt mutatja, amit a könyvtár az adott bemenetre visszaad: a böngésződben fut.

## `Result.try`: szinkron kód

A `JSON.parse` értéket ad vissza, vagy kivételt dob. A `Result.try` mindkét kimenetből olyan értéket csinál, amellyel dolgozni lehet.

<WrapStory mode="sync" />

1. A `JSON.parse` nyers értéket ad vissza, vagy **kivételt dob**. A típusa (`any`) egyiket sem árulja el.
2. A `Result.try` lefuttatja a hívást, és mindig egy dobozt ad vissza: `Ok(value)` vagy `Err(error)`.
3. Egy leképező függvény elnevezi a várt hibát, a többit továbbdobja, így a bugok továbbra is elhasalnak.
4. A dobozzal olyan eszközök járnak, amelyek a nyers értéknek sosem voltak: átalakíthatod, folytathatod egy újabb lépéssel, kiveheted, megnézheted, továbbküldheted.

## `Result.fromAsync`: `await`-es kód

A `loadJson` a `fetch(url).then(r => r.json())` helyett áll, és vár egy kicsit, így látod, ahogy a promise teljesül. Próbáld ki a **nincs hálózat** bemenetet: a hálózati hibából elnevezett `Err` lesz elutasítás helyett.

<WrapStory mode="async" />

1. Egy `await`-elt hívás **elutasíthat**, és az `await` ebből kivételt csinál.
2. A `Result.fromAsync` megvárja a promise-t, és **sosem utasít el**: mindig `Result`-ot kapsz vissza.
3. A `Result.try` nem vár. Aszinkron függvényre `Ok(promise)`-t ad vissza, ezért aszinkron kódhoz a `fromAsync` kell.
4. Az `await` után ez egy közönséges `Result`, ugyanazokkal az eszközökkel. Ha `await` előtt láncolnál, csomagold [`ResultPromise.from`](./async)-mal.

## Tovább

- [Dobó kód becsomagolása](./interop): a `Result.try`, a `fromAsync`, a `wrap` és a `wrapAsync` minden lehetősége.
- [Átalakítás](./transforming) és [Resultok kezelése](./handling): az eszközök részletesen.
- [Diák](./slides): ugyanez a történet diasorként, előadáshoz.
