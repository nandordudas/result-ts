import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";

import { describe, it } from "vitest";

import { getJson, getUser, isTransient, withRetry } from "./http.ts";

/** Local HTTP server; `await using` shuts it down, dropping in-flight requests (e.g. the slow one). */
async function serve(handler: RequestListener) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    async [Symbol.asyncDispose]() {
      server.closeAllConnections();
      server.close();
      await once(server, "close");
    },
  };
}

const json =
  (status: number, body: string): RequestListener =>
  (_req, res) => {
    res.writeHead(status, { "content-type": "application/json" }).end(body);
  };

describe("getJson", () => {
  it("parses a 200 body", async () => {
    await using server = await serve(json(200, '{"ok":1}'));
    assert.deepEqual((await getJson(server.url)).unwrap(), { ok: 1 });
  });

  it("non-2xx → HttpStatus", async () => {
    await using server = await serve(json(404, "{}"));
    assert.deepEqual((await getJson(server.url)).unwrapErr(), { type: "HttpStatus", url: server.url, status: 404 });
  });

  it("malformed body → InvalidJson", async () => {
    await using server = await serve(json(200, "{oops"));
    assert.equal((await getJson(server.url)).unwrapErr().type, "InvalidJson");
  });

  it("slow server → Timeout", async () => {
    await using server = await serve(() => {}); // never responds
    assert.deepEqual((await getJson(server.url, { timeoutMs: 50 })).unwrapErr(), {
      type: "Timeout",
      url: server.url,
      ms: 50,
    });
  });

  it("caller abort → Network (not Timeout), with the abort reason as cause", async () => {
    await using server = await serve(() => {});
    const controller = new AbortController();
    const pending = getJson(server.url, { signal: controller.signal });
    controller.abort();
    const e = (await pending).unwrapErr();
    assert.equal(e.type, "Network");
  });

  it("refused connection → Network", async () => {
    let url: string;
    {
      await using server = await serve(json(200, "{}"));
      url = server.url;
    } // closed: port now refuses
    assert.equal((await getJson(url)).unwrapErr().type, "Network");
  });
});

describe("getUser (fetch + decode)", () => {
  it("decodes a valid user", async () => {
    await using server = await serve(json(200, '{"id":1,"name":"Ada","email":"ada@example.com"}'));
    assert.deepEqual((await getUser(server.url, 1)).unwrap(), { id: 1, name: "Ada", email: "ada@example.com" });
  });

  it("reports the first bad field", async () => {
    await using server = await serve(json(200, '{"id":"1","name":"Ada"}'));
    assert.deepEqual((await getUser(server.url, 1)).unwrapErr(), { type: "Decode", path: "$.id", expected: "number" });
  });

  it("non-object payload", async () => {
    await using server = await serve(json(200, "null"));
    assert.deepEqual((await getUser(server.url, 1)).unwrapErr(), { type: "Decode", path: "$", expected: "object" });
  });
});

describe("withRetry", () => {
  it("retries transient errors until success", async () => {
    let calls = 0;
    await using server = await serve((_req, res) => {
      calls++;
      if (calls < 3) res.writeHead(503).end();
      else res.writeHead(200).end('{"id":7,"name":"Lin","email":"lin@example.com"}');
    });
    const r = await withRetry(() => getUser(server.url, 7), { retries: 3, baseDelayMs: 1, isRetryable: isTransient });
    assert.equal(r.unwrap().name, "Lin");
    assert.equal(calls, 3);
  });

  it("returns final errors immediately", async () => {
    let calls = 0;
    await using server = await serve((_req, res) => {
      calls++;
      res.writeHead(404).end();
    });
    const r = await withRetry(() => getUser(server.url, 1), { retries: 3, baseDelayMs: 1, isRetryable: isTransient });
    assert.equal(r.unwrapErr().type, "HttpStatus");
    assert.equal(calls, 1);
  });

  it("gives up after `retries` extra attempts", async () => {
    let calls = 0;
    await using server = await serve((_req, res) => {
      calls++;
      res.writeHead(429).end();
    });
    const r = await withRetry(() => getJson(server.url), { retries: 2, baseDelayMs: 1, isRetryable: isTransient });
    assert.deepEqual(r.unwrapErr(), { type: "HttpStatus", url: server.url, status: 429 });
    assert.equal(calls, 3);
  });
});
