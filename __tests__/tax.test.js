import { describe, it, expect } from 'vitest'
import { collectsTaxIn, TAX_COLLECTION_STATES } from '../lib/tax'

describe('collectsTaxIn', () => {
  it('collects only in Oklahoma and Texas', () => {
    expect(TAX_COLLECTION_STATES).toEqual(['OK', 'TX'])
    expect(collectsTaxIn('OK')).toBe(true)
    expect(collectsTaxIn('TX')).toBe(true)
  })
  it('is case- and whitespace-insensitive', () => {
    expect(collectsTaxIn(' ok ')).toBe(true)
    expect(collectsTaxIn('tx')).toBe(true)
  })
  it('does not collect anywhere else or with no state', () => {
    for (const s of ['KS', 'CA', 'NY', 'AR', '', null, undefined]) {
      expect(collectsTaxIn(s)).toBe(false)
    }
  })
})

import { taxesShipping, taxableBase } from '../lib/tax'
import { computeOrderTotals } from '../lib/orderValidation'

describe('shipping in the tax base', () => {
  it('only Texas taxes shipping', () => {
    expect(taxesShipping('TX')).toBe(true)
    expect(taxesShipping('tx ')).toBe(true)
    expect(taxesShipping('OK')).toBe(false)
    expect(taxesShipping(null)).toBe(false)
  })
  it('taxableBase adds shipping for TX only', () => {
    expect(taxableBase(100, 12, 'TX')).toBe(112)
    expect(taxableBase(100, 12, 'OK')).toBe(100)
  })
  it('computeOrderTotals taxes shipping when asked', () => {
    const tx = computeOrderTotals([{ price: 50, quantity: 1 }], 0.0825, 'fedex_2day', { taxShipping: true })
    const ok = computeOrderTotals([{ price: 50, quantity: 1 }], 0.0825, 'fedex_2day')
    expect(tx.shipping_amount).toBe(ok.shipping_amount)
    expect(tx.shipping_amount).toBeGreaterThan(0)
    expect(tx.tax_amount).toBe(Number(((50 + tx.shipping_amount) * 0.0825).toFixed(2)))
    expect(ok.tax_amount).toBe(Number((50 * 0.0825).toFixed(2)))
    expect(tx.total).toBe(Number((50 + tx.tax_amount + tx.shipping_amount).toFixed(2)))
  })
})
