import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { signupHandler, validateSignup, validateSignupAll } from './signup.ts'
import type { UserRepo } from './signup.ts'

const valid = { email: ' Ada@Example.com ', password: 'correct horse battery', age: 36 }

function repo(overrides: Partial<UserRepo> = {}) {
  const emailExists = vi.fn(overrides.emailExists ?? (async () => false))
  const insert = vi.fn(overrides.insert ?? (async () => ({ id: 'u_1' })))
  return { repo: { emailExists, insert } satisfies UserRepo, emailExists, insert }
}

describe('validation', () => {
  it('normalizes valid input', () => {
    expect(validateSignup(valid).unwrap()).toStrictEqual({
      email: 'ada@example.com',
      password: valid.password,
      age: 36,
    })
  })

  it('fail-fast returns the first invalid field', () => {
    expect(validateSignup({ email: 'x', password: 'short', age: 3 }).unwrapErr().field).toBe('email')
  })

  it('collect-all returns every invalid field, in field order', () => {
    const errors = validateSignupAll({ email: 'x', password: 'short', age: 17.5 }).unwrapErr()
    expect(errors.map(e => e.field)).toStrictEqual(['email', 'password', 'age'])
  })

  it('collect-all passes valid input through', () => {
    expect(validateSignupAll(valid).unwrap().age).toBe(36)
  })
})

describe('signupHandler', () => {
  it('201 with the new user', async () => {
    const { repo: r, insert } = repo()
    expect(await signupHandler(r, valid)).toStrictEqual({ status: 201, body: { id: 'u_1' } })
    expect(insert.mock.calls[0]?.[0].email).toBe('ada@example.com')
  })

  it('422 on invalid input; repository untouched', async () => {
    const { repo: r, emailExists } = repo()
    expect(await signupHandler(r, { ...valid, age: 12 })).toStrictEqual({
      status: 422,
      body: { field: 'age', reason: 'must be an integer ≥ 18' },
    })
    expect(emailExists.mock.calls.length).toBe(0)
  })

  it('409 when the email is taken; no insert', async () => {
    const { repo: r, insert } = repo({ emailExists: async () => true })
    expect((await signupHandler(r, valid)).status).toBe(409)
    expect(insert.mock.calls.length).toBe(0)
  })

  it('409 when another request takes the email between the check and the insert', async () => {
    const { repo: r } = repo({ insert: async () => undefined })
    expect((await signupHandler(r, valid)).status).toBe(409)
  })

  it.each(['emailExists', 'insert'])('503 when %s fails; the cause is logged, not sent', async method => {
    const log = vi.spyOn(console, 'error').mockReturnValue()
    onTestFinished(() => log.mockRestore())
    const cause = new Error('db down')
    const response = await signupHandler(repo({ [method]: () => Promise.reject(cause) }).repo, valid)
    expect(response).toStrictEqual({ status: 503, body: { error: 'try again later' } })
    expect(log).toHaveBeenCalledExactlyOnceWith('signup failed', cause)
  })
})
