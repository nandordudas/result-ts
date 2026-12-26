import { err, ok, ResultPromise } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'

type User = { id: string; name: string; teamId: string }
type Team = { id: string; name: string }
type LoadError = { type: 'NotFound'; id: string } | { type: 'Forbidden' }

const users = new Map<string, User>([['u1', { id: 'u1', name: 'Ada', teamId: 't1' }]])
const teams = new Map<string, Team>([['t1', { id: 't1', name: 'Core' }]])

async function getUser(id: string): AsyncResult<User, LoadError> {
  const user = users.get(id)
  return user ? ok(user) : err({ type: 'NotFound', id })
}
async function getTeam(id: string): AsyncResult<Team, LoadError> {
  const team = teams.get(id)
  return team ? ok(team) : err({ type: 'NotFound', id })
}

// #region before
// Without ResultPromise: one await per step.
async function teamNameAwaited(userId: string) {
  const user = await getUser(userId)
  if (!user.ok) return err(user.error)
  return (await getTeam(user.value.teamId))
    .map(team => team.name)
}
// #endregion before

// #region chain
function teamName(userId: string): ResultPromise<string, LoadError> {
  return ResultPromise.from(getUser(userId)) // Promise<Result> → ResultPromise
    .andThen(user => getTeam(user.teamId)) // the step may return a Promise
    .map(team => team.name)
}

const label = await teamName('u1')
  .unwrapOr('no team') // 'Core'
// #endregion chain

// #region boundary
// A ResultPromise is a Promise: await it, or return it where an AsyncResult is expected.
function teamNameOrGuest(userId: string): AsyncResult<string, never> {
  return teamName(userId)
    .catchTag('NotFound', () => ok('guest'))
    .orElse(() => ok('hidden'))
}

const status = await teamName('u2')
  .match({
    ok: name => `team ${name}`,
    err: e => (e.type === 'NotFound' ? `no user ${e.id}` : 'forbidden'),
  })
// #endregion boundary

// #region sync-start
const cached = ok({ id: 'u1', teamId: 't1' }) // a plain Result, e.g. from a cache or a validator

const wrong = cached
  .map(user => getTeam(user.teamId)) // Ok<Promise<Result>>: nothing waits for the promise
const team = await ResultPromise.from(cached)
  .andThen(user => getTeam(user.teamId)) // Result<Team, LoadError>
// #endregion sync-start

export { label, status, team, teamNameAwaited, teamNameOrGuest, wrong }
