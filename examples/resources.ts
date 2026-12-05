// Acquire several resources where each acquisition can fail.
// DisposableStack + Result.gen: if a later acquisition fails, the earlier ones are released;
// on success, `stack.move()` hands ownership to the caller, who releases them with `using`.
import { Result, err, ok } from "../src/result.ts";

export type ConnectError = { type: "ConnectFailed"; target: string };

export class Connection implements Disposable {
  readonly target: string;
  readonly #log: string[];

  constructor(target: string, log: string[]) {
    this.target = target;
    this.#log = log;
    log.push(`open ${target}`);
  }

  [Symbol.dispose](): void {
    this.#log.push(`close ${this.target}`);
  }
}

export const connect = (target: string, log: string[], down: ReadonlySet<string>): Result<Connection, ConnectError> =>
  down.has(target) ? err({ type: "ConnectFailed", target }) : ok(new Connection(target, log));

export type Services = Disposable & { db: Connection; cache: Connection; queue: Connection };

export function openServices(log: string[], down: ReadonlySet<string> = new Set()): Result<Services, ConnectError> {
  return Result.gen(function* () {
    using stack = new DisposableStack();
    const db = stack.use(yield* connect("db", log, down));
    const cache = stack.use(yield* connect("cache", log, down));
    const queue = stack.use(yield* connect("queue", log, down));

    // Success: take everything off `stack` so leaving this scope does not close it.
    const owned = stack.move();
    return ok({ db, cache, queue, [Symbol.dispose]: () => owned.dispose() });
  });
}

// Sync `using` for scoped side effects: a timing span that always ends, even on early Err.
export class Span implements Disposable {
  readonly #name: string;
  readonly #log: string[];
  readonly #start = performance.now();

  constructor(name: string, log: string[]) {
    this.#name = name;
    this.#log = log;
    log.push(`span start ${name}`);
  }

  [Symbol.dispose](): void {
    this.#log.push(`span end ${this.#name} (${(performance.now() - this.#start).toFixed(0)}ms)`);
  }
}

export function handleRequest(log: string[], down: ReadonlySet<string> = new Set()) {
  return Result.gen(function* () {
    using _span = new Span("handleRequest", log);
    using services = yield* openServices(log, down);
    log.push(`query ${services.db.target}`);
    return ok("200 OK");
  });
}
