import { err, Result, setMessages } from '@nandordudas/result-ts'
import type { ByTag } from '@nandordudas/result-ts'
import * as defaults from '@nandordudas/result-ts/messages'

// #region library
setMessages({
  unwrap: 'Unexpected failure',
  matchTag: tag => `Unhandled case ${tag}`, // the others keep their default text
})

const thrown = Result.try(() => err('boom')
  .unwrap()) // Err(UnwrapError: Unexpected failure)

setMessages({}) // back to the defaults
// #endregion library

// #region lazy
// Loaded on demand. If the file cannot be loaded, the default texts stay.
const loaded = await Result.fromAsync(() => import('./messages.custom.ts'))
loaded.inspect(setMessages)
// #endregion lazy

const lazy = Result.try(() => err('boom')
  .unwrap())

// #region defaults
// Ours, to build on: every text is a named export.
setMessages({ ...defaults, gen: `${defaults.gen} (see the runbook)` })
// #endregion defaults

const extended = Result.try(() => err('boom')
  .unwrap())
setMessages({})

// #region own
type SignupError = { type: 'EmailTaken'; email: string } | { type: 'TooYoung'; min: number }

// One text per variant. A missing or misspelled one does not compile.
const texts: { [K in SignupError['type']]: (e: ByTag<SignupError, K>) => string } = {
  EmailTaken: e => `${e.email} is already registered`,
  TooYoung: e => `You must be at least ${e.min}`,
}

const toText = (e: SignupError) => Result.matchTag(e, texts)

const text = toText({ type: 'TooYoung', min: 16 }) // 'You must be at least 16'
// #endregion own

export { extended, lazy, text, thrown }
