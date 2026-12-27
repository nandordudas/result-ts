// cspell:disable -- Hungarian texts
// #region hu
import { defineMessages } from '@nandordudas/result-ts/messages'

export default defineMessages({
  unwrap: 'unwrap hívás egy Err értéken',
  unwrapErr: 'unwrapErr hívás egy Ok értéken',
  assertOk: 'Ok helyett Err érkezett',
  assertErr: 'Err helyett Ok érkezett',
  matchTag: tag => `matchTag: nincs kezelő ehhez: ${tag}`,
  fromJSON: 'Result.fromJSON: { ok: true, value } vagy { ok: false, error } kell',
  gen: 'Result.gen: yield* egy Err-en a finally blokkban; a blokk többi része kimaradt',
  rollbackOnErr: 'Result.rollbackOnErr: a run a callback vége előtt teljesült; a tranzakció promise-át add vissza',
  nonError: 'A dobott érték nem Error',
})
// #endregion hu
