import { err, ok, Result } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'

type User = { id: string; teamId: string }
type Team = { id: string; plan: 'free' | 'pro' }
type LookupError = { type: 'NotFound'; what: string }

const users = new Map([['ada', { id: 'ada', teamId: 't1' }]])
const teams = new Map<string, Team>([['t1', { id: 't1', plan: 'pro' }]])
const findUser = (id: string): Result<User, LookupError> => {
  const user = users.get(id)
  return user ? ok(user) : err({ type: 'NotFound', what: `user ${id}` })
}
const findTeam = (id: string): Result<Team, LookupError> => {
  const team = teams.get(id)
  return team ? ok(team) : err({ type: 'NotFound', what: `team ${id}` })
}
const fetchUser = async (id: string): AsyncResult<User, LookupError> => findUser(id)
const fetchTeam = async (id: string): AsyncResult<Team, LookupError> => findTeam(id)

// #region chain
// Without generators: nesting grows with every dependent step.
const planNested = findUser('ada')
  .andThen(user =>
    findTeam(user.teamId)
      .map(team => team.plan),
  )
// #endregion chain

// #region gen
// With Result.gen: `yield*` unwraps an Ok, or stops at the first Err and returns it.
const plan = Result.gen(function* () {
  const user = yield* findUser('ada')
  const team = yield* findTeam(user.teamId)
  if (team.plan === 'free') return err({ type: 'Upgrade required' })
  return ok(team.plan)
}) // Result<'pro', LookupError | { type: 'Upgrade required' }>
// #endregion gen

// #region genAsync
const planAsync = await Result.genAsync(async function* () {
  const user = yield* await fetchUser('ada')
  const team = yield* await fetchTeam(user.teamId)
  return ok(team.plan)
}) // Result<'free' | 'pro', LookupError>
// #endregion genAsync

// #region this
class Teams {
  readonly #fallback = 'free'

  planOf(id: string) {
    return Result.gen(
      function* (this: Teams) {
        const user = yield* findUser(id)
        return ok(teams.get(user.teamId)?.plan ?? this.#fallback)
      }.bind(this),
    )
  }
}
// #endregion this
const planOfAda = new Teams().planOf('ada')

export { plan, planAsync, planNested, planOfAda }
