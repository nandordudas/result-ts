---
layout: home

hero:
  name: result-ts
  text: Hibák, amelyek látszanak a típusban
  tagline: Típusos Result&lt;T, E&gt; TypeScripthez - generátoros do-jelölés, using / await using takarítás, kimerítő címkézett hibák. 1,6 kB, függőségek nélkül.
  image:
    src: /logo.svg
    alt: result-ts
  actions:
    - theme: brand
      text: Első lépések
      link: /hu/guide/getting-started
    - theme: alt
      text: Miért Result?
      link: /hu/guide/why
    - theme: alt
      text: GitHub
      link: https://github.com/nandordudas/result-ts

features:
  - icon: 🧾
    title: A hiba a szignatúrában van
    details: A várható hibák típusos Err értékek. A fordító minden hívónak megmutatja, mi romolhat el - nem kell az implementációban keresgélni a throw-kat.
  - icon: ⏩
    title: Do-jelölés yield*-gal
    details: A Result.gen egyenes vonalú kódként olvasható. Minden yield* kibontja az Ok-t, vagy az első Err-rel kilép, mint a Rust ? operátora.
  - icon: 🧹
    title: Mindig lefutó takarítás
    details: Egy korai Err lezárja a generátort, így a using / await using erőforrások felszabadulnak, a tranzakciók visszagörgetődnek, mielőtt az Err visszatér.
  - icon: 🏷️
    title: Kimerítő címkézett hibák
    details: A matchTag minden változathoz kezelőt kér; a catchTag egyet kezel, és eltávolítja a típusból. Egy új változat fordítási hibát okoz.
  - icon: 📦
    title: Kicsi és hordozható
    details: Egyetlen ESM fájl Node ≥ 22-höz és minden ES2022 böngészőhöz. 1,6 kB min+gzip, függőségek nélkül, minden kiadás npm provenance-szel.
  - icon: ⚖️
    title: Őszinte ár
    details: Néhány százalék a sikeres ágon, gyorsabb a throw/catch-nél, ha a hívások ~10 %-a hibázik (nincs stack trace), és ~280 ns Result.gen hívásonként - olyan hibákért, amelyeket a fordító ellenőriz.
    link: /hu/reference/cost-benefit
    linkText: A mérések
---

<div class="home-section">

## Az egész ötlet egy képen

A dobó kód az interop segédeken megy át, a saját függvényeid `ok` / `err` értéket adnak vissza, és végül minden érték kezelve lesz - vagy egyszerű objektumként lép át egy JSON- vagy worker-határon.

<ArchifyDiagram name="result-flow" title="Hogyan lesz egy értékből kezelt Result" :height="760" />

## Harminc másodperc kód

<<< @/snippets/getting-started.ts#parse

<<< @/snippets/getting-started.ts#use

</div>
