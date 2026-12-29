---
description: 'writeFile can leave you with half a file. The fix takes six steps, each of them can fail, and none may leave a mess behind.'
author: Nandor Dudas
date: '2026-12-29'
cover: /blog/atomic-writes.svg
recipe: files
---

# Saving a file without losing it

This line can destroy your data:

```ts
await writeFile('settings.json', JSON.stringify(settings))
```

`writeFile` empties the file first and then fills it. If the process dies in between, or the disk is full, the old settings are gone and the new ones are not there. Another process that reads at the wrong moment gets half a JSON document.

The remedy is old and well known: write a second file, then put it in the place of the first. On one file system, `rename` is atomic. A reader sees the old content or the new content, and nothing in between.

<DocsVideo name="atomic-writes" title="A full disk leaves half a file behind, unless the write goes to a temporary file first." />

What is less well known is how many steps that takes when you do it with care:

1. Create the directory, if it is missing.
2. Open a temporary file **next to the target**. In `/tmp` it could be on another file system, and `rename` cannot cross that border.
3. Give it the permissions of the old file, before there is anything in it to read.
4. Write the content.
5. `fsync`, so that the content is on the disk before the name points to it.
6. Close it and rename it.

Every step can fail. After each failure the handle must be closed and the temporary file deleted, but not after a success. With `try` / `finally` that means nested blocks and a flag or two.

## Name the failures once

Node reports what went wrong in a `code` string. One table turns the codes into tags:

<<< @/../examples/files.ts#errno

An unknown code is not forced into a category. It becomes `Io` and keeps its code, so that a log still says what happened.

## Two things that clean up after themselves

<<< @/../examples/files.ts#atomic{9-11,30,32,37,38}

`TempFile` is a path that deletes itself. The file handle that Node gives you closes itself. Both are declared with `await using`, and that is all the cleanup there is.

Follow a failure to see it work. The disk is full, and `writeFile` rejects with `ENOSPC`. `fromAsync` turns that into an `Err`, `yield*` ends the function there, the handle closes, the temporary file is deleted, and the caller receives `{ type: 'Io', code: 'ENOSPC' }`. The target was never touched.

After a success, the same cleanup runs. The file has been renamed by then, so there is nothing left to delete, and `force: true` makes that fine. No flag is needed.

The inner block is there for a reason: it closes the handle **before** the rename.

## Permissions are part of the file

Step 3 is the one that is easy to forget, and an early version of this recipe did. A file with the mode `0600`, readable by its owner only, is replaced by a new file with the default mode, readable by everyone. The content is right, all tests pass, and your secrets are public.

`writeAtomic` therefore asks for the mode of the old file first. "There is no old file" is one of the possible answers and not a problem, so `catchTag` takes `NotFound` out of the errors and carries on with the default. Any other failure stays a failure.

## One parameter, another guarantee

`writeVia` receives the last step as a parameter. `rename` replaces what is there. `link` refuses with `EEXIST` if the name is taken. With `link`, the same function creates a file only if it does not exist yet, even when several processes try at once. Exactly one wins, and the others get `AlreadyExists`. The recipe's `copyNew` works like that.

## What it does not promise

- **The very last write can still be lost** in a power failure. The new name is stored in the directory, and the recipe does not `fsync` that. You then find the old file, complete.
- **A killed process cannot clean up.** The target is safe, but a `.tmp` file may stay behind.
- **A symbolic link is replaced**, not followed: the new file takes the place of the link.
- **Two writers do not merge.** Each write is whole, and the last one wins.
- **It costs time.** `fsync` waits for the disk. For a cache that you can rebuild, plain `writeFile` is fine.

The complete file is in the [file management recipe](/recipes/files), with tests for the permissions, for parallel copies and for a directory that is not writable.
