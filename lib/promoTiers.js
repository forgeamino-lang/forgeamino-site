// Tiered sale codes: a promo whose percentage steps up with the number of
// vials in the order. Stored on the affiliates row as `discount_tiers`
// (jsonb), alongside the base `discount_pct`:
//
//   discount_pct   = 0.30
//   discount_tiers = [{ "min_vials": 5, "pct": 0.35 }, { "min_vials": 10, "pct": 0.40 }]
//
// → 30% off the order, 35% once it holds 5+ vials, 40% at 10+ (Christmas
// 2026). The vial count is the whole order, across products, and counts
// only peptide vials (the multi-vial eligibility rule in bulkDiscount.js):
// BAC water, acetic acid and prescription items don't count toward a tier,
// though the percentage still applies to the whole subtotal like any code.
//
// Shared by checkout (client) and the orders API (server), so the two can't
// disagree. A code with no tiers behaves exactly as before.

import { getProductBySlug } from './products'
import { isBulkEligible } from './bulkDiscount'

function validPct(v) {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 && n < 1 ? n : null
}

// Cleans whatever is stored (array or JSON string) into
// [{ minVials, pct }] sorted lowest threshold first. Bad entries are dropped.
export function normalizeTiers(raw) {
  let arr = raw
  if (typeof raw === 'string') {
    try { arr = JSON.parse(raw) } catch { return [] }
  }
  if (!Array.isArray(arr)) return []
  return arr
    .map(t => ({ minVials: Math.floor(Number(t?.min_vials ?? t?.minVials)), pct: validPct(t?.pct) }))
    .filter(t => Number.isFinite(t.minVials) && t.minVials > 0 && t.pct)
    .sort((a, b) => a.minVials - b.minVials)
}

// lines: [{ slug, quantity }]
export function countSaleVials(lines) {
  let n = 0
  for (const li of lines || []) {
    if (!isBulkEligible(getProductBySlug(li.slug))) continue
    const q = Math.floor(Number(li.quantity) || 0)
    if (q > 0) n += q
  }
  return n
}

// The percentage this order earns. Never lower than the base percentage.
export function promoPctFor(basePct, rawTiers, vialCount) {
  const base = validPct(basePct) || 0
  let pct = base
  for (const t of normalizeTiers(rawTiers)) {
    if (vialCount >= t.minVials && t.pct > pct) pct = t.pct
  }
  return pct
}

// The next step up, for "add 2 more vials for 35% off" nudges. Null when
// the code has no tiers or the order is already at the top one.
export function nextPromoTier(basePct, rawTiers, vialCount) {
  const current = promoPctFor(basePct, rawTiers, vialCount)
  const next = normalizeTiers(rawTiers).find(t => vialCount < t.minVials && t.pct > current)
  return next ? { ...next, needed: next.minVials - vialCount } : null
}
