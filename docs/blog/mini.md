---
description: 'Two functions, 0.7 kB: a bundler cannot remove a method that nobody calls. What a Result without methods looks like, what it saves, and why most projects should not switch.'
author: Nandor Dudas
date: '2027-02-09'
cover: /blog/mini.svg
---

# The methods you never call

This file uses two functions of the library:

```ts
import { err, ok } from '@nandordudas/result-ts'

export const toPort = (n: number) => (Number.isInteger(n) ? ok(n) : err('not a port'))
```

It adds 0.7 kB to the bundle, and most of that never runs. Nobody calls `catchTag` here, or `toJSON`, or `unwrap`.

A bundler removes a function that nobody imports. It does not remove a method that nobody calls: `result[name]()` could need any of them, so a class stays whole or goes whole. `ok` creates an `Ok`, and the `Ok` brings everything it can do.

## Where the bytes are

The obvious idea is to delete some methods. Taking them out one at a time shows that it would not help much:

| Removed from `{ ok, err }`                         | Saves (gzip) |
| -------------------------------------------------- | ------------ |
| one method, such as `map` or `unwrapOr`            | 6 to 18 B    |
| `toJSON`, and printing well in test runners        | 49 B         |
| recognizing results of another copy of the package | 56 B         |
| readable error messages                            | 96 B         |

Methods are cheap, because they look alike and gzip likes that. The expensive parts are the ones that make the library pleasant to work with. A smaller class would be a worse class, and still not small.

## No class at all

`@nandordudas/result-ts/mini` starts from the other end. A result is a plain object, `{ ok: true, value }` or `{ ok: false, error }`, and everything else is a function:

<<< @/snippets/mini.ts#use{8,10}

Now the bundler can do its work. `ok` and `err` are 0.1 kB, and the whole entry is 0.5 kB.

`if (url.ok)` narrows the type as before, because TypeScript only looks at the `ok` field. It never needed the class.

## What the object cannot do

`yield*` asks a value for its iterator, and a plain object has none. A small generator stands in for it:

<<< @/snippets/mini.ts#gen{2,3}

Forget `use` and the code does not compile. That is the price of the plain object, and you pay it on every line.

Chains are the other price. `r.map(f).andThen(g)` reads from left to right, `andThen(map(r, f), g)` from the inside out. With one step it does not matter. With four, write `if (!r.ok) return r` or use `gen`.

## What it can do better

An object without methods has nothing to lose on a journey. [A worker, `localStorage` or an HTTP response](/blog/worker-results) strips a class instance of its methods, so the main entry packs results with `toJSON` and unpacks them with `fromJSON`. A mini result is already packed:

<<< @/snippets/mini.ts#clone{1}

The copy is as good as the original, and no function has to rebuild it. If the sender is not your own code, check what arrives, as with any other data.

## Is it worth it?

For most projects, no.

In a small React app of 67 kB, `ok` and `err` add 592 B from the main entry and 74 B from mini. The difference is half a kilobyte, less than 1% of the app. For that you would give up chains, `catchTag`, `match`, `ResultPromise` and `unwrap`.

It is worth it in two cases:

- **The bundle itself is tiny**: a widget, an embed, a script on someone else's page. There, half a kilobyte is a real share.
- **Results mostly travel**: between threads, into storage, through a cache.

Do not use both in one application to save bytes. It then loads both, and you have two types called `Result`. When they do meet, for example because a library uses the other one, there is a way in each direction:

<<< @/snippets/mini.ts#convert

A full result goes into every mini function as it is. A mini result becomes a full one with `fromJSON`.

The [guide to the mini entry](/guide/mini) lists everything that is different.
