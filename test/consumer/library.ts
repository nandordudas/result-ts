// A library built on result-ts that leaves its types to inference. Emitting its declarations prints every public
// signature, so a type in one that the package does not export is an error (TS2883, TS2742 or TS4023).
// Compiled by test/consumer.test.ts.
import * as lib from '@nandordudas/result-ts'
import * as messages from '@nandordudas/result-ts/messages'
import * as mini from '@nandordudas/result-ts/mini'

declare const expand: <T>(value: T) => { [K in keyof T]: T[K] }
const result = lib.ok<number, { type: 'NotFound' }>(1)

export const everyExport = expand(lib)
export const everyMessage = expand(messages)
export const everyMini = expand(mini)
export const everyMethod = expand(result)
export const everyAsyncMethod = expand(lib.ResultPromise.from(result))
export const tagHelpers = lib.taggedBy('kind')
export const findUser = (id: number) => (id > 0 ? lib.ok({ id }) : lib.err({ type: 'NotFound', id }))
export const findPlainUser = (id: number) => (id > 0 ? mini.ok({ id }) : mini.err({ type: 'NotFound', id }))
