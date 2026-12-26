/**
 * The `/messages` entry: the English texts of the errors this library throws.
 * Nothing loads it by default: errors show their key until `setMessages` gets the texts, all of this module or yours.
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

/** A text for every key: the names of the English texts. */
export type Messages = { readonly [K in keyof typeof texts]: Text<(typeof texts)[K]> }
