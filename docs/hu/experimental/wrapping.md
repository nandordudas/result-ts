---
experimental: true
search: false
head: [[meta, { name: robots, content: noindex }]]
---

# Becsomagolás `Result.try`-jal

Egy kivételt dobó függvény (`JSON.parse`) bekerül egy `Result`-ba. Válassz bemenetet, majd lépkedj a **Tovább** gombbal vagy a nyílbillentyűkkel, vagy nyomd meg a **Lejátszás** gombot. A kimenet doboz azt mutatja, amit a valódi könyvtár ad vissza az adott bemenetre.

<WrapStory mode="sync" />

## Mi történt?

1. A `JSON.parse` nyers értéket ad vissza, vagy **kivételt dob**. A típus (`any`) egyiket sem árulja el.
2. A `Result.try` lefuttatja helyetted a hívást, és mindig egy dobozt ad vissza: `Ok(value)` vagy `Err(error)`.
3. Egy leképező függvény elnevezi a várt hibát, a többit továbbdobja, így a bugok továbbra is elhasalnak.
4. A dobozzal olyan eszközök járnak, amelyek a nyers értéknek sosem voltak: átalakíthatod, folytathatod egy újabb lépéssel, kiveheted, megnézheted, továbbküldheted.

A részletek: [Dobó kód becsomagolása](/hu/guide/interop).
