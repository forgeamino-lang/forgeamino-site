import { describe, it, expect } from 'vitest'
import { netSales, orderCommission, sumCommission, RATE_STARTS } from '../lib/affiliate-commission'

const order = (o) => ({ payment_status: 'paid', created_at: '2026-10-05T12:00:00Z', subtotal_before_discount: 200, discount_amount: 50, total: 175, ...o })

describe('affiliate commission', () => {
  it('uses product sales after discount, not the order total', () => {
    expect(orderCommission(order(), 0.3)).toBeCloseTo(45)
  })
  it('earns nothing until the order is paid', () => {
    expect(orderCommission(order({ payment_status: 'pending' }), 0.3)).toBeNull()
  })
  it('skips orders from before the rate started, on Central time', () => {
    const s = RATE_STARTS.KARSTEN
    expect(orderCommission(order({ created_at: '2026-09-01T04:59:59Z' }), 0.3, s)).toBeNull()
    expect(orderCommission(order({ created_at: '2026-09-01T05:00:00Z' }), 0.3, s)).toBeCloseTo(45)
  })
  it('rebuilds a missing subtotal from the items', () => {
    expect(netSales({ subtotal_before_discount: null, discount_amount: 10, line_items: [{ price: 60, quantity: 2 }] })).toBe(110)
  })
  it('totals only earning orders', () => {
    expect(sumCommission([order(), order({ payment_status: 'pending' }), order()], 0.15)).toBe(45)
  })
})
