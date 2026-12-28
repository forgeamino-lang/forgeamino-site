// Affiliate commission, calculated the way affiliates are actually paid:
//   affiliates.commission_rate x net product sales, on paid orders only.
// Net product sales = subtotal before discount - discount, so shipping and
// tax are never commissioned. Keep in step with the monthly commission report.

// Commission on another affiliate's orders, on top of that affiliate's own.
// Calculated only; the orders stay under the other affiliate's code.
export const OVERRIDES = {
  KARSTEN: [{ code: 'MIKEP', rate: 0.15 }],
  PAIGER: [
    { code: 'BROOKLYNNH', rate: 0.20 },
    { code: 'JESSICAM', rate: 0.20 },
  ],
  MONTIE: [{ code: 'CELLA', rate: 0.15 }],
}

// Orders before this date were paid under a different plan, so the current
// rate doesn't apply to them. Midnight Central on Sep 1, 2026.
export const RATE_STARTS = {
  KARSTEN: '2026-09-01T00:00:00-05:00',
}

export function netSales(order) {
  // A few early orders have no stored subtotal; rebuild it from the items.
  const gross = order.subtotal_before_discount ??
    (order.line_items || []).reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 0), 0)
  return Math.max(0, Number(gross) - Number(order.discount_amount || 0))
}

export function isPaid(order) {
  return order.payment_status === 'paid'
}

// Commission in dollars, or null when the order doesn't earn at this rate
// (not paid yet, or placed before the rate started).
export function orderCommission(order, rate, startsAt) {
  if (!isPaid(order)) return null
  if (startsAt && new Date(order.created_at) < new Date(startsAt)) return null
  return netSales(order) * rate
}

export function sumCommission(orders, rate, startsAt) {
  const sum = orders.reduce((s, o) => s + (orderCommission(o, rate, startsAt) || 0), 0)
  return Math.round((sum + Number.EPSILON) * 100) / 100
}
