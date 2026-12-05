import assert from "node:assert/strict";
import { Worker } from "node:worker_threads";

import { describe, it } from "vitest";

import { FactorialClient } from "./worker.ts";

const realWorker = () => new Worker(new URL("./worker.thread.ts", import.meta.url));
const evalWorker = (code: string) => new Worker(code, { eval: true });

describe("FactorialClient", () => {
  it("round-trips Ok and tagged Errs through the thread boundary", async () => {
    await using client = new FactorialClient(realWorker());
    const [five, negative, huge, half] = await Promise.all([
      client.factorial(5),
      client.factorial(-1),
      client.factorial(171),
      client.factorial(1.5),
    ]);
    assert.equal(five.unwrap(), 120);
    assert.deepEqual(negative.unwrapErr(), { type: "Negative", n: -1 });
    assert.deepEqual(huge.unwrapErr(), { type: "Overflow", n: 171, max: 170 });
    assert.equal(half.unwrapErr().type, "NotAnInteger");
  });

  it("malformed reply → Protocol error", async () => {
    await using client = new FactorialClient(
      evalWorker(`const { parentPort } = require("node:worker_threads");
        parentPort.on("message", ({ id }) => parentPort.postMessage({ id, result: "garbage" }));`),
    );
    assert.deepEqual((await client.factorial(3)).unwrapErr(), { type: "Protocol", received: "garbage" });
  });

  it("worker crash → WorkerFailed for pending calls", async () => {
    await using client = new FactorialClient(
      evalWorker(`require("node:worker_threads").parentPort.on("message", () => { throw new Error("boom"); });`),
    );
    const e = (await client.factorial(3)).unwrapErr();
    assert.equal(e.type, "WorkerFailed");
  });

  it("dispose → WorkerClosed for calls still in flight", async () => {
    const client = new FactorialClient(
      evalWorker(`require("node:worker_threads").parentPort.on("message", () => {});`),
    );
    const pending = client.factorial(3);
    await client[Symbol.asyncDispose]();
    assert.deepEqual((await pending).unwrapErr(), { type: "WorkerClosed" });
  });
});
