# Űrlapvalidálás és kontrollerek

Egy rétegzett regisztrációs folyamat: **validálás → szolgáltatás → HTTP-kontroller**, ahol minden réteg hozzáadja a saját hibamódjait, a kontroller pedig minden változatot státuszkódra képez le.

## Kiemelések

- **Első hibánál megálló** validálás `Result.all`-lal egy rekordon, vagy **mindent összegyűjtő** validálás olyan űrlapokhoz, amelyek minden problémát egyszerre mutatnak.
- A szolgáltatás `Result.genAsync`-kel rakja össze a validálást és a repository-hívásokat; a repository kivételei a `Result.fromAsync` révén `{ type: 'Unavailable' }` hibává válnak.
- A kontroller egyetlen `match` + `matchTag`: ha a szolgáltatás új hibaváltozatot kap, az fordítási hiba, amíg a kontroller nem kezeli.

| Hiba           | Státusz |
| -------------- | ------- |
| `InvalidField` | 422     |
| `EmailTaken`   | 409     |
| `Unavailable`  | 503     |

## Forrás

Tesztelve az [`examples/signup.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/signup.test.ts) fájlban:

<<< @/../examples/signup.ts
