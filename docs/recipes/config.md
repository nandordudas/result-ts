---
description: 'Read, parse and validate a JSON config file with one tagged error per failure mode.'
---

# Config file loading

Read a JSON config file, parse it and validate it, with one tagged error per failure mode: the file cannot be read, the JSON is broken, or a field is wrong. The file handle is closed on every path.

## Validation

<<< @/../examples/config.ts#validate

- The checks run top to bottom in `Result.gen`; each failure names the field (`ports[1]`), ready for an error message.
- `Result.all` over an iterator helper validates every port and stops at the first bad one.

## Loading

<<< @/../examples/config.ts#load{4}

- Node's `FileHandle` implements `Symbol.asyncDispose`, so `await using` closes it whether reading, parsing or validation fails.
- Read failures (missing file, a directory, no permission) become `Io` with the original `cause`; `JSON.parse` failures become `Syntax`.

## Source

Tested in [`examples/examples.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/examples.test.ts), including a directory path: the file is opened, reading fails, and `await using` still closes it.

<<< @/../examples/config.ts
