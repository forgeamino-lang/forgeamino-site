import { describe, test, expect } from 'vitest'
import { normalizeTiers, countSaleVials, promoPctFor, nextPromoTier } from '../lib/promoTiers.js'
import { parseHolidayOffer } from '../lib/offers.js'

// CHRISTMAS30 (Dec 17–22, 2026): 30% sitewide, 35% at 5+ vials, 40% at 10+.
const BASE = 0.3
const TIERS = [{ min_vials: 10, pct: 0.4 }, { min_vials: 5, pct: 0.35 }] // stored out of order on purpose

describe('tiered sale code', () => {
  test('tiers are cleaned and sorted; junk dropped', () => {
    expect(normalizeTiers(TIERS)).toEqual([{ minVials: 5, pct: 0.35 }, { minVials: 10, pct: 0.4 }])
    expect(normalizeTiers(JSON.stringify(TIERS))).toHaveLength(2)
    expect(normalizeTiers([{ min_vials: 0, pct: 0.5 }, { min_vials: 3, pct: 2 }, null])).toEqual([])
    expect(normalizeTiers(null)).toEqual([])
  })

  test('vials count across products; supplies do not count', () => {
    expect(countSaleVials([{ slug: 'bpc-157', quantity: 3 }, { slug: 'tb-500', quantity: 2 }])).toBe(5)
    expect(countSaleVials([{ slug: 'bpc-157', quantity: 4 }, { slug: 'bac-water-30ml', quantity: 3 }])).toBe(4)
  })

  test('30 / 35 / 40 by vial count', () => {
    expect(promoPctFor(BASE, TIERS, 1)).toBe(0.3)
    expect(promoPctFor(BASE, TIERS, 4)).toBe(0.3)
    expect(promoPctFor(BASE, TIERS, 5)).toBe(0.35)
    expect(promoPctFor(BASE, TIERS, 9)).toBe(0.35)
    expect(promoPctFor(BASE, TIERS, 10)).toBe(0.4)
    expect(promoPctFor(BASE, TIERS, 40)).toBe(0.4)
  })

  test('a code without tiers is unchanged', () => {
    expect(promoPctFor(0.3, null, 50)).toBe(0.3)
    expect(nextPromoTier(0.3, null, 2)).toBeNull()
  })

  test('next-tier nudge', () => {
    expect(nextPromoTier(BASE, TIERS, 3)).toEqual({ minVials: 5, pct: 0.35, needed: 2 })
    expect(nextPromoTier(BASE, TIERS, 7)).toEqual({ minVials: 10, pct: 0.4, needed: 3 })
    expect(nextPromoTier(BASE, TIERS, 10)).toBeNull()
  })

  test('offer slide carries tiers and the christmas theme', () => {
    const o = parseHolidayOffer({ headline: '30% off sitewide', code: 'CHRISTMAS30', theme: 'christmas', discount_pct: 0.3, discount_tiers: TIERS },
      new Date('2026-12-18T12:00:00Z'))
    expect(o.tone).toBe('christmas')
    expect(o.tiers).toEqual([{ minVials: 5, pct: 0.35 }, { minVials: 10, pct: 0.4 }])
  })
})
