import { err, Result } from '@nandordudas/result-ts'
import type { AsyncResult } from '@nandordudas/result-ts'

type Cart = { id: string; items: string[] }
type Order = { id: string; cartId: string }

class NotFoundError extends Error {}
class DeclineError extends Error {}

const carts = {
  async find(id: string): Promise<Cart> {
    if (id === 'missing') throw new NotFoundError(`cart ${id}`)
    return { id, items: id === 'empty' ? [] : ['book'] }
  },
}
const payments = {
  async charge(cart: Cart): Promise<Order> {
    if (cart.id === 'declined') throw new DeclineError('card declined')
    return { id: `order-${cart.id}`, cartId: cart.id }
  },
}

// #region before
async function checkoutThrowing(cartId: string): Promise<Order> {
  const cart = await carts.find(cartId) // throws NotFoundError
  if (cart.items.length === 0) throw new Error('empty cart')
  return payments.charge(cart) // throws DeclineError
}
// #endregion before

// #region errors
export type CheckoutError =
  | { type: 'CartNotFound'; cartId: string }
  | { type: 'EmptyCart'; cartId: string }
  | { type: 'PaymentDeclined'; reason: string }
// #endregion errors

// #region after
export function checkout(cartId: string): AsyncResult<Order, CheckoutError> {
  return Result.genAsync(async function* () {
    const cart = yield* await Result.fromAsync(
      () => carts.find(cartId),
      (thrown): CheckoutError => {
        if (thrown instanceof NotFoundError) return { type: 'CartNotFound', cartId }
        throw thrown // anything else is a defect: let it reject
      },
    )
    if (cart.items.length === 0) return err({ type: 'EmptyCart', cartId })
    return Result.fromAsync(
      () => payments.charge(cart),
      (thrown): CheckoutError => {
        if (thrown instanceof DeclineError) return { type: 'PaymentDeclined', reason: thrown.message }
        throw thrown
      },
    )
  })
}
// #endregion after

// #region shim
// Callers that still expect exceptions keep working while you migrate upward.
export async function checkoutLegacy(cartId: string): Promise<Order> {
  return (await checkout(cartId))
    .unwrap() // throws UnwrapError, the CheckoutError in `cause`
}
// #endregion shim

// #region handle
export async function checkoutHandler(cartId: string): Promise<{ status: number; body: unknown }> {
  const result = await checkout(cartId)
  return result.match({
    ok: order => ({ status: 201, body: order }),
    err: e =>
      Result.matchTag(e, {
        CartNotFound: e => ({ status: 404, body: `no cart ${e.cartId}` }),
        EmptyCart: () => ({ status: 422, body: 'the cart is empty' }),
        PaymentDeclined: e => ({ status: 402, body: e.reason }),
      }),
  })
}
// #endregion handle

const responses = await Promise.all(['c1', 'missing', 'empty', 'declined'].map(checkoutHandler))
// [201, 404, 422, 402]
const legacy = await checkoutLegacy('c1')
const unchanged = await checkoutThrowing('c1')

export { legacy, responses, unchanged }
