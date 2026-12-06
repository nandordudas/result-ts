# Első lépések

## Telepítés

::: code-group

```sh [pnpm]
pnpm add @nandordudas/result-ts
```

```sh [npm]
npm install @nandordudas/result-ts
```

```sh [yarn]
yarn add @nandordudas/result-ts
```

```sh [bun]
bun add @nandordudas/result-ts
```

:::

Követelmények: Node.js ≥ 22 vagy bármely ES2022 böngésző; TypeScript ≥ 5.8 `strict` módban. A csomag csak ESM; a `require()` Node ≥ 22.12-n működik. Lásd [Kompatibilitás](/hu/reference/compatibility).

## Az első Result

Modellezd a hibát **címkézett hibaként** - egy egyszerű objektumként literál `type` mezővel -, és adj vissza `ok` vagy `err` értéket:

<<< @/snippets/getting-started.ts#parse{8}

A visszatérési típus a szerződés: a hívók látják a `ParseError`-t anélkül, hogy a függvény törzsét olvasnák.

## Használat

<<< @/snippets/getting-started.ts#use

A `result.ok` úgy szűkít, mint bármely diszkriminált union. A `match` mindkét esetet egyetlen kifejezésként kezeli.

## Bundler nélkül

A `dist/result.min.js` az `unpkg` / `jsdelivr` belépési pont:

```html
<script type="module">
  import { ok } from 'https://cdn.jsdelivr.net/npm/@nandordudas/result-ts/+esm'
  console.log(
    ok(42)
      .map(n => n + 1)
      .unwrap(),
  ) // 43
</script>
```

::: tip Kódoló ügynököt használsz?
Telepítsd a [result-ts ügynök skillt](./agent-skill), hogy a Claude Code, a Cursor, a Codex és a többiek ugyanúgy alkalmazzák a könyvtárat: `npx skills add nandordudas/result-ts`.
:::

## Merre tovább

- [Hétköznapi példák](./everyday) - query paraméterek, keresés, beállítások, környezeti változók, dátumok, fetch.
- [Resultok létrehozása](./creating) - `ok`, `err`, tippek a típusokhoz.
- [Generátorok](./generators) - a legfontosabb funkció valódi kódhoz.
- [Receptek](/hu/recipes/http) - teljes, tesztelt példák.
