// Schema validation with Zod or Valibot, returning Result instead of throwing.
// One adapter works with every Standard Schema library (Zod, Valibot, ArkType, …);
// the sync helpers use each library's own safeParse.
import type { StandardSchemaV1 } from '@standard-schema/spec'
import * as v from 'valibot'
import type { z } from 'zod'

import { err, ok } from '@nandordudas/result-ts'
import type { AsyncResult, Result } from '@nandordudas/result-ts'

/** One problem and where it is. */
export type Issue = { path: string; message: string }
/** The input did not match the schema. */
export type SchemaError = { type: 'SchemaError'; issues: Issue[] }

/** Joins a Standard Schema path with dots, e.g. `address.zip`. */
const toPath = (path: ReadonlyArray<PropertyKey | { key: PropertyKey }> | undefined): string =>
  (path ?? []).map(segment => String(typeof segment === 'object' ? segment.key : segment)).join('.')

// #region validate
/** Any Standard Schema (Zod, Valibot, ArkType…). Async because a schema may validate asynchronously. */
export async function validate<S extends StandardSchemaV1>(
  schema: S,
  input: unknown,
): AsyncResult<StandardSchemaV1.InferOutput<S>, SchemaError> {
  const result = await schema['~standard'].validate(input)
  if (result.issues)
    return err({ type: 'SchemaError', issues: result.issues.map(i => ({ path: toPath(i.path), message: i.message })) })

  return ok(result.value)
}
// #endregion validate

/** Zod, synchronous: safeParse never throws for invalid input. */
export function fromZod<S extends z.ZodType>(schema: S, input: unknown): Result<z.output<S>, SchemaError> {
  const parsed = schema.safeParse(input)
  if (parsed.success) return ok(parsed.data)
  return err({
    type: 'SchemaError',
    issues: parsed.error.issues.map(i => ({ path: toPath(i.path), message: i.message })),
  })
}

/** Valibot, synchronous. */
export function fromValibot<S extends v.GenericSchema>(
  schema: S,
  input: unknown,
): Result<v.InferOutput<S>, SchemaError> {
  const parsed = v.safeParse(schema, input)
  if (parsed.success) return ok(parsed.output)
  return err({
    type: 'SchemaError',
    issues: parsed.issues.map(i => ({ path: v.getDotPath(i) ?? '', message: i.message })),
  })
}
