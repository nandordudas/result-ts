import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, it } from "vitest";

import { loadConfig } from "./config.ts";
import { handleRequest, openServices } from "./resources.ts";
import { Db, describeError, transfer, transferOrPark } from "./transfer.ts";

describe("transfer (await using + genAsync)", () => {
  it("commits on success", async () => {
    const db = new Db({ alice: 100, bob: 0 });
    const r = await transfer(db, "alice", "bob", 30);
    assert.deepEqual(r.unwrap(), { from: "alice", to: "bob", amount: 30 });
    assert.deepEqual(Object.fromEntries(db.accounts), { alice: 70, bob: 30 });
    assert.deepEqual(db.log, ["begin", "commit"]);
  });

  it("rolls back on insufficient funds; balances untouched", async () => {
    const db = new Db({ alice: 10, bob: 0 });
    const r = await transfer(db, "alice", "bob", 30);
    assert.equal(r.match({ ok: () => "", err: describeError }), "account alice has 10, needs 30");
    assert.deepEqual(Object.fromEntries(db.accounts), { alice: 10, bob: 0 });
    assert.deepEqual(db.log, ["begin", "rollback"]);
  });

  it("rolls back on unknown account", async () => {
    const db = new Db({ alice: 10 });
    const r = await transfer(db, "alice", "carol", 5);
    assert.equal(describeError(r.unwrapErr()), "account carol does not exist");
    assert.deepEqual(db.log, ["begin", "rollback"]);
  });

  it("invalid amount fails before a transaction is opened", async () => {
    const db = new Db({ alice: 10, bob: 0 });
    const r = await transfer(db, "alice", "bob", -5);
    assert.equal(describeError(r.unwrapErr()), "invalid amount: -5");
    assert.deepEqual(db.log, []);
  });
});

describe("loadConfig (await using FileHandle + genAsync + Result.all)", () => {
  let dir = "";
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "result-ts-"));
  });
  afterAll(async () => {
    await rm(dir, { recursive: true });
  });
  const file = async (name: string, content: string) => {
    const path = join(dir, name);
    await writeFile(path, content);
    return path;
  };

  it("loads a valid file", async () => {
    const r = await loadConfig(await file("ok.json", '{"name":"api","ports":[80,443]}'));
    assert.deepEqual(r.unwrap(), { name: "api", ports: [80, 443] });
  });

  it("missing file → Io error", async () => {
    const e = (await loadConfig(join(dir, "missing.json"))).unwrapErr();
    assert.equal(e.type, "Io");
    assert.equal(e.type === "Io" && (e.cause as NodeJS.ErrnoException).code, "ENOENT");
  });

  it("reading a directory → Io error (file was opened, then closed by await using)", async () => {
    const e = (await loadConfig(dir)).unwrapErr();
    assert.equal(e.type, "Io");
  });

  it("bad JSON → Syntax error", async () => {
    const e = (await loadConfig(await file("bad.json", "{nope"))).unwrapErr();
    assert.equal(e.type, "Syntax");
  });

  it("validation errors point at the field", async () => {
    const cases: [string, string][] = [
      ["[]", "$"],
      ['{"name":""}', "name"],
      ['{"name":"x","ports":"80"}', "ports"],
      ['{"name":"x","ports":[80,70000,-1]}', "ports[1]"],
    ];
    await Promise.all(
      cases.map(async ([content, field], i) => {
        const e = (await loadConfig(await file(`v${i}.json`, content))).unwrapErr();
        assert.equal(e.type === "Invalid" && e.field, field, content);
      }),
    );
  });
});

describe("openServices (DisposableStack + gen)", () => {
  it("success: caller owns all connections, `using` closes them in reverse order", () => {
    const log: string[] = [];
    {
      using services = openServices(log).unwrap();
      log.push(`use ${services.cache.target}`);
    }
    assert.deepEqual(log, [
      "open db",
      "open cache",
      "open queue",
      "use cache",
      "close queue",
      "close cache",
      "close db",
    ]);
  });

  it("partial failure: already-opened connections are closed, nothing leaks", () => {
    const log: string[] = [];
    const r = openServices(log, new Set(["queue"]));
    assert.deepEqual(r.unwrapErr(), { type: "ConnectFailed", target: "queue" });
    assert.deepEqual(log, ["open db", "open cache", "close cache", "close db"]);
  });
});

describe("handleRequest (nested using across gen boundaries)", () => {
  it("success: services closed before the span ends", () => {
    const log: string[] = [];
    assert.equal(handleRequest(log).unwrap(), "200 OK");
    assert.deepEqual(
      log.map((l) => l.replace(/ \(\d+ms\)$/, "")),
      [
        "span start handleRequest",
        "open db",
        "open cache",
        "open queue",
        "query db",
        "close queue",
        "close cache",
        "close db",
        "span end handleRequest",
      ],
    );
  });

  it("failure: span still ends", () => {
    const log: string[] = [];
    const r = handleRequest(log, new Set(["db"]));
    assert.equal(r.isErr(), true);
    assert.deepEqual(
      log.map((l) => l.replace(/ \(\d+ms\)$/, "")),
      ["span start handleRequest", "span end handleRequest"],
    );
  });
});

describe("transferOrPark (catchTag)", () => {
  it("unknown destination is recovered as a parked payment", async () => {
    const db = new Db({ alice: 10 });
    const r = await transferOrPark(db, "alice", "carol", 5);
    assert.deepEqual(r.unwrap(), { parked: true, missing: "carol", amount: 5 });
    assert.deepEqual(db.log, ["begin", "rollback"]);
  });

  it("other errors pass through", async () => {
    const db = new Db({ alice: 1, bob: 0 });
    const r = await transferOrPark(db, "alice", "bob", 5);
    assert.equal(r.unwrapErr().type, "InsufficientFunds");
  });
});
