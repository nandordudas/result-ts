// `wrap` is a function of the library, not a decorator. TypeScript accepts it as one, because it takes a function and
// returns a function. This shows what then goes wrong, and the field to write instead.
import { wrap } from '@nandordudas/result-ts'

/** ⚠️ The type of `save` stays `void`, so nobody learns that it now returns an Err. */
export class LosesTheError {
  @wrap
  save(_text: string): void {
    throw new Error('disk full')
  }
}

/** ✅ The type of the field is the one `wrap` returns: `(text: string) => Result<void, Error>`. */
export class ReturnsTheError {
  readonly save = wrap((_text: string): void => {
    throw new Error('disk full')
  })
}
