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
