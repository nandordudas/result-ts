---
description: 'Map Node file system error codes to tagged errors and build safe file operations on top.'
---

# File management

Node's fs APIs throw errors identified by `code` strings. This recipe maps them to tagged errors once, then builds safe operations on top.

## Errno codes as tagged errors

<<< @/../examples/files.ts#errno

`ENOENT` becomes `{ type: 'NotFound', path }`, `EACCES` / `EPERM` become `PermissionDenied`, and so on; anything else is `Io` with the original code.

## Atomic writes with `await using`

Readers must see either the old file or the new one, never a partial write. Write to a temp file, `fsync`, then `rename`. If **any** step fails, the temp file must disappear:

<<< @/../examples/files.ts#atomic

`TempFile` deletes itself on dispose unless `committed` is set. Because the body is a `Result.genAsync`, the first `Err` closes it, and `await using` cleans up the temp file and the file handle in reverse order. There's no `try` / `finally` in sight.

## Source

Tested in [`examples/files.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/files.test.ts), including a permission failure that must leave no temp file behind:

<<< @/../examples/files.ts
