// Smoke-tests the *built* package through its own `exports` map (package self-reference),
// i.e. exactly what consumers import. Requires `pnpm build` first (`pnpm check` runs it).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { describe, it } from "vitest";

import type * as Lib from "../src/result.ts";

// Specifiers go through a variable so typechecking does not need dist/ to exist (fresh clone);
// the built files must match the source API, which these tests verify at runtime.
const load = async (specifier: string) => (await import(specifier)) as typeof Lib;
const file = (path: string) => new URL(path, import.meta.url).href;

const built = existsSync(new URL("../dist/result.js", import.meta.url));

describe.skipIf(!built)("dist", () => {
  it("resolves `result-ts` to the built ESM entry and works", async () => {
    const { Result, ok, err, Ok } = await load("result-ts");
    assert.equal(
      ok(2)
        .map((n) => n * 21)
        .unwrap(),
      42,
    );
    assert.equal(err("e").unwrapOr(0), 0);
    assert.ok(Result.all([ok(1), ok(2)]).unwrap().length === 2);
    assert.ok(ok(1) instanceof Ok);
  });

  it("minified build exposes the same API", async () => {
    const min = await load(file("../dist/result.min.js"));
    const full = await load(file("../dist/result.js"));
    assert.deepEqual(Object.keys(min).toSorted(), Object.keys(full).toSorted());
    assert.equal(
      min.Result.gen(function* () {
        return min.ok((yield* min.ok(20)) + 22);
      }).unwrap(),
      42,
    );
  });

  it("results from the two builds recognize each other (shared brand)", async () => {
    const min = await load(file("../dist/result.min.js"));
    const full = await load(file("../dist/result.js"));
    assert.ok(min.ok(1) instanceof full.Ok);
    assert.ok(full.Result.is(min.err("x")));
  });

  it("is browser-safe: no Node built-ins or globals in the output", () => {
    for (const file of ["../dist/result.js", "../dist/result.min.js"]) {
      const code = readFileSync(new URL(file, import.meta.url), "utf8");
      assert.doesNotMatch(code, /\bnode:|\brequire\(|\bprocess\.|\bBuffer\b|__dirname/, file);
    }
  });
});
