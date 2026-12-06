# Kompatibilitás

## Futtatókörnyezetek

| Környezet  | Támogatás                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------ |
| Node.js    | ≥ 22 (ESM `import`); `require()` ≥ 22.12-n. A CI a kiadott csomagot Node 22-n, 24-en és 26-on telepíti |
| Böngészők  | bármely ES2022 böngésző (Chrome 94, Firefox 93, Safari 16.4)                                           |
| Deno / Bun | az ESM import működik (a CI nem fedi le)                                                               |

Az `Error.isError`-t (ES2026) használja, ha elérhető, hogy más realmek hibáit is felismerje, különben `instanceof Error`.

## TypeScript

- TypeScript ≥ 5.8 `strict` módban (7.0-val tesztelve).
- `"moduleResolution": "nodenext"` vagy `"bundler"`; `@arethetypeswrong/cli`-vel ellenőrizve.
- A saját `using` / `await using` kódodhoz `"lib": ["esnext"]` (vagy `esnext.disposable`) és Node ≥ 24 vagy átíró build kell.

## Csomag

- Csak ESM, egyetlen fájl, `sideEffects: false`, függőségek nélkül.
- GitHub Actionsből, npm trusted publishinggel és provenance-szel kiadva: az `npm audit signatures` ellenőrzi.
- Az `instanceof` és a `Result.is` a csomag más példányaiból származó resultokat is felismeri (`Symbol.for('result-ts.Result@1')` márka, csak törő főverzióval változik).

## Verziózás {#versioning}

A result-ts az 1.0.0 óta [szemantikus verziózást](https://semver.org) követ:

| Változás                                                                                    | Kiadás |
| ------------------------------------------------------------------------------------------- | ------ |
| szűkebb típusok, eltávolított / átnevezett exportok, magasabb minimális környezet, új márka | major  |
| új exportok, metódusok, túlterhelések; tágabb típusok                                       | minor  |
| javítások, dokumentáció                                                                     | patch  |

Minden verzió kiadási jegyzete a [GitHub Releases](https://github.com/nandordudas/result-ts/releases) oldalon van.
