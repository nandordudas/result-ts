// Method decorators for methods that return a Result. Experimental: not part of the package, copy what you need.
// Standard decorators, not TypeScript's `experimentalDecorators`. A decorator cannot change the type of a method, so each
// of these keeps the declared signature and does not compile on a method whose error type does not fit.
import { fromAsync, isResult, ResultPromise, tryCatch } from '@nandordudas/result-ts'
import type { AnyResult, ErrOf } from '@nandordudas/result-ts'

import { withRetry } from './http.ts'
import type { RetryOptions } from './http.ts'

/** A method that returns `R`. `any`, so that methods with every parameter list and `this` fit. */
type Method<R> = (this: any, ...args: any) => R

/** `unknown` if `Part` is assignable to `Whole`, or else a type no method has: its key is the text of the compile error. */
type Fits<Part, Whole, Problem extends string> = [Part] extends [Whole] ? unknown : { readonly [K in Problem]: never }

/**
 * Turns a throw into an Err. `onThrow` must return an error that the method declares.
 * It receives bugs too: rethrow what it does not recognize.
 */
export function catching<const E>(onThrow: (thrown: unknown) => E) {
  return <M extends Method<AnyResult>>(
    method: M & Fits<E, ErrOf<M>, 'onThrow returns an error that the method does not declare'>,
    _context: ClassMethodDecoratorContext<any>,
  ): M =>
    function (this: unknown, ...args: unknown[]) {
      return tryCatch(() => method.apply(this, args), onThrow).andThen(r => r)
    } as M
}

/** Async counterpart of `catching`: a throw or a rejection becomes an Err. */
export function catchingAsync<const E>(onReject: (thrown: unknown) => E) {
  return <M extends Method<Promise<AnyResult>>>(
    method: M & Fits<E, ErrOf<M>, 'onReject returns an error that the method does not declare'>,
    _context: ClassMethodDecoratorContext<any>,
  ): M =>
    function (this: unknown, ...args: unknown[]) {
      return ResultPromise.from(fromAsync(() => method.apply(this, args), onReject)).andThen(r => r)
    } as unknown as M
}

/** Runs a side effect on every Err, for logs and metrics. `name` is the name of the method. A throw in `f` is not caught. */
export function tapErr<E>(f: (error: E, name: string) => void) {
  return <M extends Method<AnyResult | Promise<AnyResult>>>(
    method: M & Fits<ErrOf<M>, E, 'the callback does not accept every error of the method'>,
    context: ClassMethodDecoratorContext<any>,
  ): M => {
    const report = (error: unknown): void => f(error as E, String(context.name))
    return function (this: unknown, ...args: unknown[]) {
      const r = method.apply(this, args)
      return isResult(r) ? r.inspectErr(report) : ResultPromise.from(r).inspectErr(report)
    } as M
  }
}

/** Calls the method again on a transient Err, with `withRetry` of the HTTP recipe. Only for methods that are safe to repeat. */
export function retrying<E>(options: RetryOptions<E>) {
  return <M extends Method<Promise<AnyResult>>>(
    method: M & Fits<ErrOf<M>, E, 'isRetryable does not accept every error of the method'>,
    _context: ClassMethodDecoratorContext<any>,
  ): M =>
    function (this: unknown, ...args: unknown[]) {
      const attempt = () => method.apply(this, args)
      return ResultPromise.from(withRetry(attempt, options as RetryOptions<unknown>))
    } as unknown as M
}
