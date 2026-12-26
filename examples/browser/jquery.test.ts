// @vitest-environment happy-dom
import $ from 'jquery'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { getJson, loadUser } from './jquery.ts'

const respond = (fn: (d: JQuery.Deferred<unknown>) => void) =>
  vi.spyOn($, 'ajax').mockImplementation(() => {
    const deferred = $.Deferred()
    fn(deferred)
    return deferred.promise() as JQuery.jqXHR
  })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('jQuery + Result', () => {
  it('renders the user on success', async () => {
    respond(d => d.resolve({ id: 7, name: 'Ada' }))
    const $root = $('<div>')
    await loadUser($root, 7)
    expect($root.find('.user').text()).toBe('Ada (#7)')
  })

  it.each([
    [{ status: 404 }, 'User not found.'],
    [{ status: 500 }, 'Server error (500).'],
    [{ status: 0 }, 'You appear to be offline.'],
    [{ status: 200 }, 'Unexpected response from the server.'],
  ])('renders %o as a message', async (xhr, message) => {
    respond(d => d.reject(xhr))
    const $root = $('<div>')
    await loadUser($root, 1)
    expect($root.find('.error').text()).toBe(message)
  })

  it('a slow response does not overwrite a newer one', async () => {
    const requests: JQuery.Deferred<unknown>[] = []
    vi.spyOn($, 'ajax').mockImplementation(() => {
      const deferred = $.Deferred()
      requests.push(deferred)
      return deferred.promise() as JQuery.jqXHR
    })
    const $root = $('<div>')
    const older = loadUser($root, 1)
    const newer = loadUser($root, 2)
    requests[1]?.resolve({ id: 2, name: 'Bob' })
    await newer
    requests[0]?.resolve({ id: 1, name: 'Ada' })
    await older
    expect($root.find('.user').text()).toBe('Bob (#2)')
  })

  it('getJson never rejects', async () => {
    respond(d => d.reject({ status: 503 }))
    expect((await getJson('/x')).unwrapErr()).toStrictEqual({ type: 'Http', status: 503 })
  })
})
