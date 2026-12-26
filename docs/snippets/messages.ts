import { err, Result, setMessages } from '@nandordudas/result-ts'
import type { ByTag } from '@nandordudas/result-ts'

/** The message of an error thrown with the texts in use. */
const message = () => Result.try(() => err('boom')
  .unwrap())
  .unwrapErr().message

/** Stands for the `t` function of an i18n library. */
const t = (key: string, values: { tag?: string } = {}) => `${key} ${values.tag ?? ''}`.trim()

const key = message()

// #region english
setMessages(await import('@nandordudas/result-ts/messages'))
// UnwrapError: Called unwrap on Err
// #endregion english

const withEnglish = message()

// #region own
setMessages({
  unwrap: 'Unexpected failure',
  matchTag: tag => `Unhandled case ${tag}`, // the others show their key
})
// #endregion own

const withOwn = message()

// #region extend
const english = await import('@nandordudas/result-ts/messages')
setMessages({ ...english, unwrap: `${english.unwrap}, see the runbook` })
// #endregion extend

const withExtended = message()

// #region hungarian
const { default: hungarian } = await import('./messages.hu.ts')
setMessages(hungarian)
// #endregion hungarian

const withHungarian = message()

// #region i18n
setMessages({
  unwrap: () => t('result-ts:unwrap'),
  matchTag: tag => t('result-ts:matchTag', { tag }),
  // …
})
// #endregion i18n

const translated = message()
setMessages({}) // back to keys

// #region users
type SignupError = { type: 'EmailTaken'; email: string } | { type: 'TooYoung'; min: number }

// One text per variant: a missing or misspelled one does not compile.
const texts: { [K in SignupError['type']]: (e: ByTag<SignupError, K>) => string } = {
  EmailTaken: e => `${e.email} is already registered`,
  TooYoung: e => `You must be at least ${e.min}`,
}

const toText = (e: SignupError) => Result.matchTag(e, texts)

const text = toText({ type: 'TooYoung', min: 16 }) // 'You must be at least 16'
// #endregion users

export { key, text, translated, withEnglish, withExtended, withHungarian, withOwn }
