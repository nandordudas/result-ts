// jQuery: $.ajax returns a jqXHR, which is promise-like - Result.fromAsync turns it into a
// typed Result, and match() renders either outcome. No try/catch, no .fail() callbacks.
import $ from 'jquery'

import { Result } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'

export type AjaxError =
  | { type: 'Network' } // status 0: offline, CORS, aborted
  | { type: 'Http'; status: number }
  | { type: 'Parse' } // 2xx but the body was not valid JSON

export type User = { id: number; name: string }

// #region getJson
const toAjaxError = (thrown: unknown): AjaxError => {
  const status = (thrown as JQuery.jqXHR | undefined)?.status ?? 0
  if (status === 0) return { type: 'Network' }
  return Math.trunc(status / 100) === 2 ? { type: 'Parse' } : { type: 'Http', status }
}

export const getJson = <T>(url: string): AsyncResult<T, AjaxError> =>
  Result.fromAsync(() => $.ajax({ url, dataType: 'json' }) as PromiseLike<T>, toAjaxError)
// #endregion getJson

// #region render
export function renderUser($root: JQuery, result: Result<User, AjaxError>): void {
  $root.empty().append(
    result.match({
      ok: user => $('<p>', { class: 'user' }).text(`${user.name} (#${user.id})`),
      err: e =>
        $('<p>', { class: 'error' }).text(
          Result.matchTag(e, {
            Network: () => 'You appear to be offline.',
            Http: e => (e.status === 404 ? 'User not found.' : `Server error (${e.status}).`),
            Parse: () => 'Unexpected response from the server.',
          }),
        ),
    }),
  )
}
// #endregion render

/** Loads and renders a user. A newer call for the same element wins, whichever response arrives last. */
export async function loadUser($root: JQuery, id: number): Promise<void> {
  const request = Symbol('loadUser')
  $root.data('request', request)
    .text('Loading…')
  const result = await getJson<User>(`/api/users/${id}`)
  if ($root.data('request') === request) renderUser($root, result)
}
