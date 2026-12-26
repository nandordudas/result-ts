---
description: 'Turn Zod and Valibot results into a Result with one tagged error type.'
---

# Validation: Zod & Valibot

Schema libraries already return success-or-issues objects (`safeParse`). An adapter turns that into a `Result` with one tagged error type, so validation composes with everything else.

## One adapter for every Standard Schema library

Zod, Valibot and ArkType all implement [Standard Schema](https://standardschema.dev). `validate` accepts any of them:

<<< @/../examples/validation.ts#validate

It is async because a schema may contain async refinements. Inside `Result.genAsync`:

```ts
Result.genAsync(async function* () {
  const user = yield* await validate(UserSchema, body) // Zod or Valibot schema
  // …
})
```

## Synchronous helpers

When your schemas are synchronous, use the library's own `safeParse`:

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

Issues keep a dotted path (`items.1.qty`), ready for form field errors.

## Source

Tested with both libraries in [`examples/validation.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/validation.test.ts):

<<< @/../examples/validation.ts
