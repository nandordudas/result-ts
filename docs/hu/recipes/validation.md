# Validálás: Zod és Valibot

A sémakönyvtárak már most siker-vagy-hibalista objektumot adnak vissza (`safeParse`). Egy adapter ezt egyetlen címkézett hibatípusú `Result`-tá alakítja, így a validálás minden mással összerakható.

## Egy adapter minden Standard Schema könyvtárhoz

A Zod, a Valibot és az ArkType is megvalósítja a [Standard Schemát](https://standardschema.dev). A `validate` bármelyiket elfogadja:

<<< @/../examples/validation.ts#validate

Aszinkron, mert egy séma tartalmazhat aszinkron finomításokat. A `Result.genAsync`-en belül:

```ts
Result.genAsync(async function* () {
  const user = yield* await validate(UserSchema, body) // Zod or Valibot schema
  // …
})
```

## Szinkron segédek

Ha a sémáid szinkronok, használd a könyvtár saját `safeParse`-át:

::: code-group

```ts [Zod]
import { z } from 'zod'

const User = z.object({ email: z.email(), age: z.int().min(18) })
const user = fromZod(User, input) // Result<{ email: string; age: number }, SchemaError>
```

```ts [Valibot]
import * as v from 'valibot'

const User = v.object({
  email: v.pipe(v.string(), v.email()),
  age: v.pipe(v.number(), v.integer(), v.minValue(18)),
})
const user = fromValibot(User, input) // Result<{ email: string; age: number }, SchemaError>
```

:::

A hibák megtartják a pontozott útvonalat (`items.1.qty`), űrlapmezők hibáihoz készen.

## Forrás

Mindkét könyvtárral tesztelve az [`examples/validation.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/validation.test.ts) fájlban:

<<< @/../examples/validation.ts
