// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { applyEffects, chosen, followEffects } from '../docs/.vitepress/theme/effects.ts'

const root = document.documentElement

beforeEach(() => {
  localStorage.clear()
  document.body.innerHTML = ''
  for (const name of root.getAttributeNames()) root.removeAttribute(name)
})

afterEach(() => vi.unstubAllGlobals())

describe('the stored choices', () => {
  it('are the defaults, without an attribute, when nothing or an unknown variant is stored', () => {
    localStorage.setItem('fx:cards', 'sparkles')
    applyEffects()
    expect(chosen('cards')).toBe('spotlight')
    expect(root.getAttributeNames()).toEqual([])
  })

  it('are the defaults when the browser blocks the storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
    })
    expect(chosen('theme')).toBe('ripple')
  })

  it.each(['storage', 'focus'])('count without a reload, after a %s event', event => {
    followEffects()
    localStorage.setItem('fx:cards', 'beam')
    dispatchEvent(new Event(event))
    expect(root.getAttribute('data-fx-cards')).toBe('beam')
    localStorage.removeItem('fx:cards')
    dispatchEvent(new Event(event))
    expect(root.hasAttribute('data-fx-cards')).toBe(false)
  })
})
