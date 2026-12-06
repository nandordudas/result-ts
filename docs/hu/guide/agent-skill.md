# AI-ügynök skill

A result-ts egy **ügynök skillt** is szállít: utasításokat, amelyek megtanítják a kódoló ügynököknek (Claude Code, Cursor, Codex, OpenCode, GitHub Copilot, …), hogy úgy alkalmazzák a könyvtárat, ahogy ez a dokumentáció leírja. Lefedi, mikor kell `err`-t visszaadni és mikor dobni, a címkézett hibák tervezését, a `Result.gen`-t és az erőforrások felszabadítását, a határokat, és egy review-ellenőrzőlistát. Igény szerint betölt egy API-összefoglalót, egy migrációs útmutatót dobó kódhoz és a recepteket is.

## Telepítés

::: code-group

```sh [skills CLI]
# from GitHub, for the agents you use (see `npx skills add --help`)
npx skills add nandordudas/result-ts
```

```sh [npm-ről]
# the skill is included in the package
pnpm add @nandordudas/result-ts
mkdir -p .claude/skills
ln -s ../../node_modules/@nandordudas/result-ts/skills/result-ts .claude/skills/result-ts
```

:::

Az npm-es út a skillt szinkronban tartja a telepített könyvtárverzióval.

## Mit tartalmaz

| Fájl                      | Mikor töltődik be                       | Tartalom                                                                                           |
| ------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `SKILL.md`                | amikor az ügynök Resultokkal dolgozik   | várható hiba vs. programhiba; Resultok írása és kezelése; határok; review-ellenőrzőlista; buktatók |
| `references/api.md`       | egy ismeretlen metódus használata előtt | minden export a viselkedésével                                                                     |
| `references/migration.md` | `try` / `catch` kód átírásakor          | lépésenkénti migráció a szélektől befelé, előtte → utána, gyakori hibák                            |
| `references/recipes.md`   | egy illeszkedő feladathoz               | HTTP, validálás, Drizzle, fájlok, workerek, React, Vue, jQuery                                     |

## Használat

Kérd az ügynöködet a szokásos módon. A skill Resulttal kapcsolatos munkánál aktiválódik, például:

- „A `getUser` dobás helyett adjon vissza Resultot típusos hibákkal.”
- „Írd át a checkout szolgáltatást try/catch-ről result-ts-re.”
- „Nézd át ennek a PR-nek a hibakezelését.”

A skill kódmintáit a könyvtárral szemben típusellenőrizzük, ahogy az oldal példáit is.
