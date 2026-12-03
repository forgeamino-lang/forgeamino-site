// Owners orders — no charge (set by Sean, Dec 2026).
//
// A code with comp_orders = true (OWNERS) makes the whole order free for the
// emails on its whitelist: $0 product, $0 tax, $0 shipping, nothing to pay.
// The retail value of the products is recorded on the order
// (orders.owners_comp_value) so owners' orders can be tracked and reported
// monthly, separate from sales.
//
// Safety: a comp code with no whitelist never comps anything, so a
// misconfigured row can't make the store free for everyone.
//
// Pure + dependency-free so the orders API, the code preview API and the
// checkout page can all share it.

export const OWNERS_COMP_PAYMENT_METHOD = 'owners'
export const OWNERS_COMP_LABEL = 'Owners order — no charge'

const round2 = n => Math.round(n * 100) / 100

// aff: affiliates row ({ comp_orders, email_whitelist }); email: customer email.
export function qualifiesForOwnersComp(aff, email) {
  if (!aff?.comp_orders) return false
  const wl = Array.isArray(aff.email_whitelist)
    ? aff.email_whitelist.map(s => String(s).trim().toLowerCase()).filter(Boolean)
    : []
  if (wl.length === 0) return false
  const e = String(email || '').trim().toLowerCase()
  return !!e && wl.includes(e)
}

// Retail value of the products on the order (catalog price × qty).
export function ownersCompValue(lines) {
  let total = 0
  for (const li of lines || []) {
    total += (Number(li.price) || 0) * (Number(li.quantity) || 0)
  }
  return round2(total)
}

export function isOwnersCompOrder(order) {
  return order?.payment_method === OWNERS_COMP_PAYMENT_METHOD ||
    order?.shipping_address?.owners_comp === true
}
