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

<DocsVideo name="atomic-writes" title="A full disk leaves half a file behind, unless the write goes to a temporary file first." />

<<< @/../examples/files.ts#atomic

The temp file takes over the permissions of the file it replaces: without that, a private `0600` file would come back readable for everyone. `writeVia` takes the last step as a parameter, because `rename` replaces an existing target and `link` fails with `EEXIST`. `copyNew` in the [source](#source) uses `link`, so two copies at the same time cannot overwrite each other.

`TempFile` deletes itself on dispose; after a `rename` there is nothing left to delete. Because the body is a `Result.genAsync`, the first `Err` closes it, and `await using` cleans up the temp file and the file handle in reverse order. There's no `try` / `finally` in sight.

## Source

Tested in [`examples/files.test.ts`](https://github.com/nandordudas/result-ts/blob/main/examples/files.test.ts), including a permission failure that must leave no temp file behind:

<<< @/../examples/files.ts
