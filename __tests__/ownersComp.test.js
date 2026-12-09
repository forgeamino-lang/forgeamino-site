import { describe, test, expect } from 'vitest'
import { qualifiesForOwnersComp, ownersCompValue, isOwnersCompOrder } from '../lib/ownersComp'

describe('lib/ownersComp', () => {
  const aff = { comp_orders: true, email_whitelist: ['A@x.com', 'b@x.com'] }
  test('whitelisted email qualifies, case-insensitive', () => {
    expect(qualifiesForOwnersComp(aff, ' a@X.com ')).toBe(true)
  })
  test('other emails, missing email, flag off, or empty whitelist do not', () => {
    expect(qualifiesForOwnersComp(aff, 'c@x.com')).toBe(false)
    expect(qualifiesForOwnersComp(aff, '')).toBe(false)
    expect(qualifiesForOwnersComp({ ...aff, comp_orders: false }, 'a@x.com')).toBe(false)
    expect(qualifiesForOwnersComp({ comp_orders: true, email_whitelist: [] }, 'a@x.com')).toBe(false)
    expect(qualifiesForOwnersComp({ comp_orders: true, email_whitelist: null }, 'a@x.com')).toBe(false)
  })
  test('value is retail price × qty', () => {
    expect(ownersCompValue([{ price: 70, quantity: 2 }, { price: 48.5, quantity: 1 }])).toBe(188.5)
  })
  test('isOwnersCompOrder', () => {
    expect(isOwnersCompOrder({ payment_method: 'owners' })).toBe(true)
    expect(isOwnersCompOrder({ payment_method: 'venmo', shipping_address: {} })).toBe(false)
  })
})
