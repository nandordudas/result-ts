import { err, ok, Result } from '@nandordudas/result-ts'

const log: string[] = []

class Connection implements Disposable {
  readonly name: string
  constructor(name: string) {
    this.name = name
    log.push(`open ${name}`)
  }

  [Symbol.dispose]() {
    log.push(`close ${this.name}`)
  }
}

const connect = (name: string, up = true) => (up ? ok(new Connection(name)) : err({ type: 'Unreachable', name }))

// #region using
const report = Result.gen(function* () {
  using db = yield* connect('db')
  using cache = yield* connect('cache', false) // Err → generator closed, `db` disposed
  return ok(`${db.name}+${cache.name}`)
})
// log: open db, close db - and report is Err({ type: 'Unreachable', name: 'cache' })
// #endregion using

// #region stack
function openAll() {
  return Result.gen(function* () {
    using stack = new DisposableStack()
    const db = stack.use(yield* connect('db'))
    const cache = stack.use(yield* connect('cache'))
    const owned = stack.move() // success: hand ownership to the caller
    return ok({ db, cache, [Symbol.dispose]: () => owned.dispose() })
  })
}

{
  using services = openAll()
    .unwrap()
  services.db.name // use them…
} // …closed here, in reverse order
// #endregion stack

// #region defer
const exported = Result.gen(function* () {
  using cleanup = new DisposableStack()
  log.push('create temp file')
  cleanup.defer(() => log.push('delete temp file')) // runs on Ok, Err and throw
  yield* err({ type: 'DiskFull' })
  return ok('exported')
})
// log: create temp file, delete temp file - and exported is Err({ type: 'DiskFull' })
// #endregion defer

// #region await-using
class Transaction implements AsyncDisposable {
  committed = false
  async commit() {
    this.committed = true
  }

  async [Symbol.asyncDispose]() {
    if (!this.committed) log.push('rollback')
  }
}

const transfer = await Result.genAsync(async function* () {
  await using tx = new Transaction()
  yield* err({ type: 'InsufficientFunds' }) // → rollback runs before genAsync resolves
  await tx.commit()
  return ok('done')
})
// #endregion await-using

export { exported, log, report, transfer }
