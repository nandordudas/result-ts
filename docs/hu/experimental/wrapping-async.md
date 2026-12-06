---
experimental: true
search: false
head: [[meta, { name: robots, content: noindex }]]
---

# Becsomagolás `Result.fromAsync`-kel

Ugyanez a történet `await`-es kóddal. A `loadJson` a `fetch(url).then(r => r.json())` helyett áll, és vár egy kicsit, így látod, ahogy a promise teljesül. Próbáld ki a **nincs hálózat** bemenetet: a hálózati hibából elnevezett `Err` lesz elutasítás helyett.

<WrapStory mode="async" />

## Mi történt?

1. Egy `await`-elt hívás **elutasíthat**, és az `await` ebből kivételt csinál.
2. A `Result.fromAsync` megvárja a promise-t, és **sosem utasít el**: mindig `Result`-ot kapsz vissza.
3. A `Result.try` nem vár. Aszinkron függvényre `Ok(promise)`-t ad vissza, ezért aszinkron kódhoz a `fromAsync` kell.
4. Az `await` után ez egy közönséges `Result`, ugyanazokkal az eszközökkel. Ha `await` előtt láncolnál, csomagold [`ResultPromise.from`](/hu/guide/async)-mal.
