import assert from "node:assert/strict";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { describe, it, vi } from "vitest";

import type * as ResultModule from "./result.ts";
import { Err, Ok, Result, UnwrapError, assertErr, assertOk, err, isResultJSON, isTagged, ok } from "./result.ts";

const parseNum = (raw: string): Result<number, string> => {
  const n = Number(raw);
  return Number.isNaN(n) ? err(`NaN: ${raw}`) : ok(n);
};

describe("constructors", () => {
  it("ok / err build class instances", () => {
    assert.ok(ok(1) instanceof Ok);
    assert.ok(err("e") instanceof Err);
    assert.equal(ok().unwrap(), undefined);
  });

  it("Result.is recognizes both variants only", () => {
    assert.equal(Result.is(ok(1)), true);
    assert.equal(Result.is(err(1)), true);
    assert.equal(Result.is({ ok: true, value: 1 }), false);
    assert.equal(Result.is(null), false);
  });
});

describe("Ok", () => {
  const r = parseNum("21");

  it("narrows via discriminant and methods", () => {
    assert.equal(r.ok, true);
    assert.equal(r.isOk(), true);
    assert.equal(r.isErr(), false);
    if (r.ok) assert.equal(r.value, 21);
  });

  it("map / andThen apply, mapErr / orElse skip", () => {
    const onErr = vi.fn((e: string) => err(e));
    assert.equal(r.map((n) => n * 2).unwrap(), 42);
    assert.equal(r.andThen((n) => parseNum(String(n + 1))).unwrap(), 22);
    assert.equal(r.mapErr((e) => e.length).unwrap(), 21);
    assert.equal(r.orElse(onErr).unwrap(), 21);
    assert.equal(onErr.mock.calls.length, 0);
  });

  it("andThen propagates the inner Err", () => {
    assert.equal(r.andThen(() => err("inner")).unwrapErr(), "inner");
  });

  it("inspect runs, inspectErr does not; both return the same instance", () => {
    const seen = vi.fn();
    assert.equal(r.inspect(seen), r);
    assert.equal(r.inspectErr(seen), r);
    assert.deepEqual(seen.mock.calls, [[21]]);
  });

  it("match / unwrap family", () => {
    assert.equal(r.match({ ok: (v) => `ok:${v}`, err: (e) => `err:${e}` }), "ok:21");
    assert.equal(r.unwrap(), 21);
    assert.equal(r.expect("must parse"), 21);
    assert.equal(r.unwrapOr(0), 21);
    assert.equal(
      r.unwrapOrElse(() => 0),
      21,
    );
  });

  it("unwrapErr throws UnwrapError with the value as cause", () => {
    assert.throws(
      () => r.unwrapErr(),
      (e: unknown) => {
        assert.ok(e instanceof UnwrapError);
        assert.equal(e.name, "UnwrapError");
        assert.equal(e.cause, 21);
        return true;
      },
    );
  });

  it("toJSON", () => {
    assert.deepEqual(r.toJSON(), { ok: true, value: 21 });
    assert.equal(JSON.stringify(r), '{"ok":true,"value":21}');
  });
});

describe("Err", () => {
  const r = parseNum("x");

  it("narrows via discriminant and methods", () => {
    assert.equal(r.ok, false);
    assert.equal(r.isOk(), false);
    assert.equal(r.isErr(), true);
    if (!r.ok) assert.equal(r.error, "NaN: x");
  });

  it("map / andThen skip, mapErr / orElse apply", () => {
    const onOk = vi.fn((n: number) => ok(n));
    assert.equal(r.map((n) => n * 2).unwrapErr(), "NaN: x");
    assert.equal(r.andThen(onOk).unwrapErr(), "NaN: x");
    assert.equal(onOk.mock.calls.length, 0);
    assert.equal(r.mapErr((e) => e.length).unwrapErr(), 6);
    assert.equal(r.orElse(() => ok(0)).unwrap(), 0);
    assert.equal(r.orElse((e) => err(e.toUpperCase())).unwrapErr(), "NAN: X");
  });

  it("inspectErr runs, inspect does not", () => {
    const seen = vi.fn();
    assert.equal(r.inspect(seen), r);
    assert.equal(r.inspectErr(seen), r);
    assert.deepEqual(seen.mock.calls, [["NaN: x"]]);
  });

  it("match / fallbacks", () => {
    assert.equal(r.match({ ok: (v) => `ok:${v}`, err: (e) => `err:${e}` }), "err:NaN: x");
    assert.equal(r.unwrapOr(-1), -1);
    assert.equal(
      r.unwrapOrElse((e) => e.length),
      6,
    );
    assert.equal(r.unwrapErr(), "NaN: x");
  });

  it("unwrap / expect throw UnwrapError with the error as cause", () => {
    assert.throws(() => r.unwrap(), { name: "UnwrapError", message: "Called unwrap on Err", cause: "NaN: x" });
    assert.throws(() => r.expect("config port"), { name: "UnwrapError", message: "config port", cause: "NaN: x" });
  });

  it("toJSON", () => {
    assert.deepEqual(r.toJSON(), { ok: false, error: "NaN: x" });
  });

  it("iterator refuses to resume after yielding (driver bug guard)", () => {
    const it = r[Symbol.iterator]();
    assert.ok(it.next().value instanceof Err);
    assert.throws(() => it.next(), /resumed after yielding an Err/);
  });
});

describe("Result.fromJSON", () => {
  it("round-trips through JSON and structuredClone", () => {
    const viaJson = Result.fromJSON<number, string>(JSON.parse(JSON.stringify(ok(5))));
    const viaClone = Result.fromJSON(structuredClone(err("boom").toJSON()));
    assert.ok(viaJson instanceof Ok);
    assert.equal(viaJson.unwrap(), 5);
    assert.ok(viaClone instanceof Err);
    assert.equal(viaClone.unwrapErr(), "boom");
  });
});

describe("Result.try", () => {
  it("Ok on success", () => {
    assert.deepEqual(Result.try(() => JSON.parse("[1]")).unwrap(), [1]);
  });

  it("default mapper keeps Error instances", () => {
    const r = Result.try(() => JSON.parse("{bad"));
    assert.ok(r.unwrapErr() instanceof SyntaxError);
  });

  it("default mapper wraps non-Error throws, keeping the original as cause", () => {
    const e = Result.try(() => {
      throw "plain string";
    }).unwrapErr();
    assert.ok(e instanceof Error);
    assert.equal(e.message, "plain string");
    assert.equal(e.cause, "plain string");
  });

  it("custom mapper", () => {
    const r = Result.try(
      () => JSON.parse("{bad"),
      () => "invalid-json" as const,
    );
    assert.equal(r.unwrapErr(), "invalid-json");
  });
});

describe("Result.fromAsync", () => {
  it("resolves to Ok", async () => {
    assert.equal((await Result.fromAsync(async () => 7)).unwrap(), 7);
    assert.equal((await Result.fromAsync(() => 8)).unwrap(), 8);
  });

  it("rejection → Err (never rejects itself)", async () => {
    const r = await Result.fromAsync(() => Promise.reject(new Error("down")));
    assert.equal(r.unwrapErr().message, "down");
  });

  it("synchronous throw before any await → Err (Promise.try)", async () => {
    const r = await Result.fromAsync((): Promise<number> => {
      throw new TypeError("sync");
    });
    assert.ok(r.unwrapErr() instanceof TypeError);
  });

  it("custom mapper", async () => {
    const r = await Result.fromAsync(
      () => Promise.reject(new Error("x")),
      () => ({ type: "network" as const }),
    );
    assert.deepEqual(r.unwrapErr(), { type: "network" });
  });
});

describe("Result.all", () => {
  it("collects Ok values in order (tuple)", () => {
    const r = Result.all([ok(1), ok("a"), ok(true)]);
    assert.deepEqual(r.unwrap(), [1, "a", true]);
  });

  it("returns the first Err", () => {
    assert.equal(Result.all([ok(1), err("first"), err("second")]).unwrapErr(), "first");
  });

  it("accepts any iterable, e.g. iterator helpers", () => {
    const r = Result.all(["1", "2", "3"].values().map(parseNum));
    assert.deepEqual(r.unwrap(), [1, 2, 3]);
  });

  it("empty input → Ok([])", () => {
    assert.deepEqual(Result.all([]).unwrap(), []);
  });
});

describe("Result.gen", () => {
  it("returns the body's Result when every step is Ok", () => {
    const r = Result.gen(function* () {
      const a = yield* parseNum("1");
      const b = yield* parseNum("2");
      return ok(a + b);
    });
    assert.equal(r.unwrap(), 3);
  });

  it("body may return an Err directly", () => {
    const r = Result.gen(function* () {
      const a = yield* parseNum("-1");
      return a < 0 ? err("negative") : ok(a);
    });
    assert.equal(r.unwrapErr(), "negative");
  });

  it("short-circuits on the first Err and skips the rest", () => {
    const after = vi.fn();
    const r = Result.gen(function* () {
      const a = yield* parseNum("1");
      const b = yield* parseNum("nope");
      after();
      return ok(a + b);
    });
    assert.equal(r.unwrapErr(), "NaN: nope");
    assert.equal(after.mock.calls.length, 0);
  });

  it("disposes `using` resources and runs finally on early exit, in reverse order", () => {
    const log: string[] = [];
    const resource = (name: string): Disposable => ({ [Symbol.dispose]: () => log.push(`dispose ${name}`) });

    const r = Result.gen(function* () {
      try {
        using _a = resource("a");
        using _b = resource("b");
        yield* parseNum("bad");
        return ok("unreachable");
      } finally {
        log.push("finally");
      }
    });

    assert.equal(r.isErr(), true);
    assert.deepEqual(log, ["dispose b", "dispose a", "finally"]);
  });

  it("does not catch exceptions (defects propagate)", () => {
    assert.throws(
      () =>
        Result.gen(function* () {
          yield* parseNum("1");
          throw new RangeError("bug");
        }),
      RangeError,
    );
  });
});

describe("Result.genAsync", () => {
  const fetchNum = (raw: string) => Promise.resolve(parseNum(raw));

  it("awaits async steps", async () => {
    const r = await Result.genAsync(async function* () {
      const a = yield* await fetchNum("20");
      const b = yield* parseNum("22"); // sync Results work too
      return ok(a + b);
    });
    assert.equal(r.unwrap(), 42);
  });

  it("short-circuits and awaits Symbol.asyncDispose before settling", async () => {
    const log: string[] = [];
    const r = await Result.genAsync(async function* () {
      await using _conn = {
        async [Symbol.asyncDispose]() {
          await new Promise((resolve) => setTimeout(resolve, 5));
          log.push("closed");
        },
      };
      yield* await fetchNum("bad");
      return ok(0);
    });
    log.push("settled");
    assert.equal(r.unwrapErr(), "NaN: bad");
    assert.deepEqual(log, ["closed", "settled"]);
  });

  it("rejects when the body throws", async () => {
    await assert.rejects(
      Result.genAsync(async function* () {
        yield* await fetchNum("1");
        throw new RangeError("bug");
      }),
      RangeError,
    );
  });
});

type DomainError =
  | { type: "NotFound"; id: string }
  | { type: "Conflict"; version: number }
  | { type: "Timeout"; ms: number };

const failWith = (e: DomainError): Result<string, DomainError> => err(e);

describe("catchTag", () => {
  it("recovers only the matching tag", () => {
    const r = failWith({ type: "NotFound", id: "42" }).catchTag("NotFound", (e) => ok(`default for ${e.id}`));
    assert.equal(r.unwrap(), "default for 42");
  });

  it("passes other tags through unchanged", () => {
    const r = failWith({ type: "Timeout", ms: 500 }).catchTag("NotFound", () => ok("never"));
    assert.deepEqual(r.unwrapErr(), { type: "Timeout", ms: 500 });
  });

  it("handler may fail with a new error", () => {
    const r = failWith({ type: "Conflict", version: 3 }).catchTag("Conflict", (e) =>
      err({ type: "Stale", at: e.version }),
    );
    assert.deepEqual(r.unwrapErr(), { type: "Stale", at: 3 });
  });

  it("is a no-op on Ok", () => {
    const handler = vi.fn(() => ok("x"));
    const r: Result<string, DomainError> = ok("value");
    assert.equal(r.catchTag("NotFound", handler).unwrap(), "value");
    assert.equal(handler.mock.calls.length, 0);
  });

  it("ignores untagged runtime values (null, primitives)", () => {
    const r = err<{ type: "A" } | null>(null).catchTag("A", () => ok(1));
    assert.equal(r.unwrapErr(), null);
  });
});

describe("matchTag", () => {
  const describe_ = (e: DomainError) =>
    Result.matchTag(e, {
      NotFound: (e) => `missing ${e.id}`,
      Conflict: (e) => `conflict at v${e.version}`,
      Timeout: (e) => e.ms,
    });

  it("dispatches to the handler for the tag with the narrowed value", () => {
    assert.equal(describe_({ type: "NotFound", id: "a" }), "missing a");
    assert.equal(describe_({ type: "Conflict", version: 2 }), "conflict at v2");
    assert.equal(describe_({ type: "Timeout", ms: 9 }), 9);
  });
});

describe("Result.wrap / wrapAsync", () => {
  it("wrap keeps the parameter list and catches throws", () => {
    const parseJson = Result.wrap((text: string): unknown => JSON.parse(text));
    assert.deepEqual(parseJson("[1]").unwrap(), [1]);
    assert.ok(parseJson("{").unwrapErr() instanceof SyntaxError);
  });

  it("wrap with a custom mapper", () => {
    const div = Result.wrap(
      (a: number, b: number) => {
        if (b === 0) throw new RangeError("div by zero");
        return a / b;
      },
      () => ({ type: "DivByZero" }) as const,
    );
    assert.equal(div(6, 3).unwrap(), 2);
    assert.deepEqual(div(1, 0).unwrapErr(), { type: "DivByZero" });
  });

  it("wrapAsync never rejects", async () => {
    const fetchUser = Result.wrapAsync(async (id: number) => {
      if (id < 0) throw new Error("bad id");
      return { id };
    });
    assert.deepEqual((await fetchUser(1)).unwrap(), { id: 1 });
    assert.equal((await fetchUser(-1)).unwrapErr().message, "bad id");
    const mapped = Result.wrapAsync(
      () => Promise.reject(new Error("x")),
      () => "mapped" as const,
    );
    assert.equal((await mapped()).unwrapErr(), "mapped");
  });
});

describe("Result.all (record)", () => {
  it("collects values by key", () => {
    const r = Result.all({ a: ok(1), b: ok("two") });
    assert.deepEqual(r.unwrap(), { a: 1, b: "two" });
  });

  it("returns the first Err in key order", () => {
    const r = Result.all({ a: ok(1), b: err("bad b"), c: err("bad c") });
    assert.equal(r.unwrapErr(), "bad b");
  });

  it("empty record → Ok({})", () => {
    assert.deepEqual(Result.all({}).unwrap(), {});
  });
});

describe("gen guard: yield* inside finally", () => {
  it("gen throws instead of leaving cleanup suspended", () => {
    assert.throws(
      () =>
        Result.gen(function* () {
          try {
            yield* err("first");
            return ok(1);
          } finally {
            yield* err("during cleanup");
          }
        }),
      /cleanup did not finish/,
    );
  });

  it("genAsync rejects likewise", async () => {
    await assert.rejects(
      Result.genAsync(async function* () {
        try {
          yield* err("first");
          return ok(1);
        } finally {
          yield* err("during cleanup");
        }
      }),
      /cleanup did not finish/,
    );
  });
});

describe("brand: instanceof across module copies", () => {
  it("instances from a second copy of the module are recognized", async () => {
    // A byte-identical copy at another path = a separate module instance with its own
    // Ok/Err classes, the same situation as two installed copies of the package.
    const dir = await mkdtemp(join(tmpdir(), "result-copy-"));
    const path = join(dir, "result.ts");
    await copyFile(new URL("./result.ts", import.meta.url), path);
    const copy = (await import(pathToFileURL(path).href)) as typeof ResultModule;
    await rm(dir, { recursive: true });
    assert.notEqual(copy.Ok, Ok);
    assert.ok(copy.ok(1) instanceof Ok);
    assert.ok(copy.err("e") instanceof Err);
    assert.ok(ok(1) instanceof copy.Ok);
    assert.equal(Result.is(copy.ok(1)), true);
    assert.equal(copy.ok(1) instanceof Err, false);
  });

  it("look-alike objects are rejected", () => {
    assert.equal({ ok: true, value: 1 } instanceof Ok, false);
    assert.equal({ ok: false, error: 1 } instanceof Err, false);
    assert.equal((null as unknown) instanceof Ok, false);
  });

  it("brand is invisible to JSON, spread and keys", () => {
    assert.deepEqual(Object.keys(ok(1)), ["ok", "value"]);
    assert.deepEqual(Object.getOwnPropertySymbols(ok(1)), []);
    // oxlint-disable-next-line typescript/no-misused-spread -- verifying what spread copies
    assert.deepEqual({ ...err("e") }, { ok: false, error: "e" });
  });
});

describe("assertOk / assertErr", () => {
  it("assertOk passes on Ok, throws UnwrapError with the error as cause on Err", () => {
    assertOk(ok(1));
    assert.throws(() => assertOk(err("boom")), { name: "UnwrapError", message: "Expected Ok, got Err", cause: "boom" });
    assert.throws(() => assertOk(err("boom"), "config must load"), { message: "config must load" });
  });

  it("assertErr passes on Err, throws on Ok", () => {
    assertErr(err("e"));
    assert.throws(() => assertErr(ok(5)), { name: "UnwrapError", message: "Expected Err, got Ok", cause: 5 });
  });
});

describe("isTagged", () => {
  it("matches the tag only", () => {
    const e = { type: "Conflict", version: 1 } as DomainError;
    assert.equal(isTagged(e, "Conflict"), true);
    assert.equal(isTagged(e, "NotFound"), false);
    assert.equal(Result.isTagged(null as { type: "A" } | null, "A"), false);
  });
});

describe("isResultJSON / fromJSON validation", () => {
  it("accepts both shapes", () => {
    assert.equal(isResultJSON({ ok: true, value: undefined }), true);
    assert.equal(Result.isJSON({ ok: false, error: null }), true);
  });

  it("rejects malformed input", () => {
    for (const bad of [null, 1, "ok", {}, { ok: true }, { ok: false }, { ok: "true", value: 1 }, { ok: 1, error: 1 }]) {
      assert.equal(isResultJSON(bad), false, JSON.stringify(bad));
    }
  });

  it("fromJSON throws TypeError on malformed input", () => {
    assert.throws(() => Result.fromJSON(JSON.parse('{"ok":true}')), TypeError);
  });
});

describe("runtimes without Error.isError (older browsers)", () => {
  it("falls back to instanceof", async () => {
    const original = Object.getOwnPropertyDescriptor(Error, "isError");
    assert.ok(original);
    // @ts-expect-error: simulating a runtime that predates Error.isError
    delete Error.isError;
    try {
      vi.resetModules();
      const fresh = await import("./result.ts");
      assert.ok(
        fresh.Result.try(() => {
          throw new TypeError("t");
        }).unwrapErr() instanceof TypeError,
      );
      assert.equal(
        fresh.Result.try(() => {
          throw "s";
        }).unwrapErr().cause,
        "s",
      );
    } finally {
      Object.defineProperty(Error, "isError", original);
    }
  });
});
