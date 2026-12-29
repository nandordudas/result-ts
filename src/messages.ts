/**
 * The `/messages` entry: the English texts of the errors this library throws, and {@linkcode defineMessages} to write
 * your own. Nothing loads it by default: errors show their key until `setMessages` gets the texts, all of this module
 * or yours.
 * @example
 * ```ts
 * import { setMessages } from '@nandordudas/result-ts'
 * import * as english from '@nandordudas/result-ts/messages'
 *
 * setMessages(english)
 * ```
 * @see {@link https://result-ts.dev/guide/messages | Error messages}
 *
 * @module
 */
import type * as texts from './texts.ts'

export * from './texts.ts'

/**
 * A text, or a function that returns it when the error is thrown, e.g. in the current language.
 * `matchTag` is about a tag: the function receives it, and in a string `{tag}` stands for it.
 */
type Text<English> = string | (English extends string ? () => string : English)

/**
 * A text for every key: the names of the English texts.
 * @see {@link https://result-ts.dev/guide/messages#keys | Keys} for when each one is used
 * @since 1.4
 */
export type Messages = { readonly [K in keyof typeof texts]: Text<(typeof texts)[K]> }

/** Every key once. Not read from the English texts: a bundle with a translation would then keep both. */
const keys = {
  unwrap: true,
  unwrapErr: true,
  assertOk: true,
  assertErr: true,
  matchTag: true,
  fromJSON: true,
  gen: true,
  rollbackOnErr: true,
  nonError: true,
} satisfies Record<keyof Messages, true>

/** Marks a mistake as an error, on the line where it is written. `defineMessages` is in a spread of this module too. */
type Written<T> = {
  readonly [K in keyof T]: K extends keyof Messages | 'defineMessages'
    ? T[K] extends ''
      ? { readonly error: 'this text is empty' }
      : unknown
    : { readonly error: 'there is no such key' }
}

/** Whether someone has written the text: an empty one is still to be translated. */
const isWritten = (text: unknown): boolean => typeof text === 'function' || (typeof text === 'string' && text !== '')

/**
 * Checks that a set of texts is complete, e.g. a translation, and returns it for `setMessages`. A text that is missing
 * or empty is a compile error, and so is a misspelled key.
 * @example
 * ```ts
 * export default defineMessages({
 *   unwrap: 'Unexpected failure',
 *   matchTag: tag => `Unhandled case ${tag}`,
 *   // … and every other key
 * })
 * ```
 * @throws {TypeError} naming all the texts that are missing or empty, for what types do not see: JavaScript, JSON
 * @see {@linkcode Messages} for the keys
 * @see {@link https://result-ts.dev/guide/messages#translate | Translate them}
 * @since 1.5
 */
export function defineMessages<const T extends Messages>(messages: T & Written<T>): Messages {
  const own: Messages = { ...messages } // what setMessages keeps: an inherited text would pass here and be lost there
  const missing = Object.keys(keys).filter(key => !isWritten(own[key as keyof Messages]))
  if (missing.length > 0) throw new TypeError(`defineMessages: no text for ${missing.join(', ')}`)
  return messages
}
