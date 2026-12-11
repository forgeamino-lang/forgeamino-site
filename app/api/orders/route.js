import { NextResponse } from 'next/server'
import { createServerClient, generateOrderNumber } from '../../../lib/supabase'
import { sendOrderConfirmationEmail, sendOrderReceivedAlert } from '../../../lib/email'
import { syncToQuickBooks, checkInvoiceDocNumberExists, getAccessToken } from '../../../lib/quickbooks'
import { broadcastOrderNotification } from '../../../lib/pushNotify'
import { requireAdmin } from '../../../lib/adminAuth'
import * as Sentry from '@sentry/nextjs'
import { validateLineItems, computeOrderTotals, requiresDateOfBirth, validateDateOfBirth } from '../../../lib/orderValidation'
import { collectsTaxIn, taxesShipping } from '../../../lib/tax'
import { computeBulkDiscount, chooseDiscount, BULK_DISCOUNT_LABEL } from '../../../lib/bulkDiscount'
import { normalizeCreditCode, evaluateStoreCredit } from '../../../lib/storeCredit'
import { isFirstOrder, firstOrderAmount, FIRST_ORDER_LABEL } from '../../../lib/firstOrder'
import { verifyLabCookie } from '../../../lib/labAuth'
import { chargeLutTransaction } from '../../../lib/lut'
import { isCodeLive, combineCodeDiscounts } from '../../../lib/promoCodes'
import { promoPctFor, countSaleVials } from '../../../lib/promoTiers'
import { submitOrderToTrybe, getTrybeVisitorId } from '../../../lib/trybe'
import { syncOrderToKlaviyo } from '../../../lib/klaviyo'
import { qualifiesForOwnersComp, OWNERS_COMP_PAYMENT_METHOD, OWNERS_COMP_LABEL } from '../../../lib/ownersComp'

export async function POST(request) {
// Set once a store credit is claimed; cleared once the order is saved. The
// outer catch calls it so an unexpected error never strands a claimed code.
let releaseOnFailure = async () => {}
try {
const body = await request.json()
const {
customer_name,
customer_email,
customer_phone,
shipping_address,
payment_method,
shipping_method,
line_items,
subtotal,
tax_amount,
tax_rate,
total,
affiliate_code: affiliate_code_in,
promo_code: promo_code_in,
store_credit_code,
lut_cart_id,
lut_pay_token,
lut_merchant_id,
ach_account_last4,
ach_routing_last4,
date_of_birth,
} = body

// Basic validation
if (!customer_name || !customer_email || !shipping_address || !line_items?.length) {
return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
}

// ── Server-side line-item validation ────────────────────────────────────
// All validation logic lives in lib/orderValidation.js (pure + unit-tested).
// In short: slug must match a known product; hidden products need lab
// access; prices + qbo_name are substituted from the catalog.
const hasLabAccess = verifyLabCookie()
const v = validateLineItems(line_items, { hasLabAccess })
if (!v.ok) {
return NextResponse.json({ error: v.error }, { status: v.status })
}
const validated_line_items = v.validated

// ── Date of birth (Compounded Pharmacy / LAB prescription items) ────────
// The pharmacy requires DOB on file for any order containing a compounded
// prescription product. Enforced server-side so it can't be bypassed by
// skipping the checkout UI field.
let customer_dob = null
if (requiresDateOfBirth(validated_line_items)) {
const dobCheck = validateDateOfBirth(date_of_birth)
if (!dobCheck.ok) {
return NextResponse.json({ error: dobCheck.error }, { status: 400 })
}
customer_dob = dobCheck.value
}

// Texas (and any state in SHIPPING_TAXED_STATES) taxes shipping too.
const tax_shipping = taxesShipping(shipping_address?.state)

// Server-trusted totals — subtotal from catalog prices, tax_rate from client.
const {
subtotal: server_subtotal,
tax_rate: trusted_tax_rate,
tax_amount: server_tax_amount,
shipping_method: trusted_shipping_method,
shipping_amount: server_shipping_amount,
total: server_total,
} = computeOrderTotals(
validated_line_items,
// Only collect tax for states in TAX_COLLECTION_STATES (lib/tax.js),
// even if a stale or tampered client sends a rate for another state.
collectsTaxIn(shipping_address?.state) ? tax_rate : 0,
shipping_method,
{ taxShipping: tax_shipping },
)

// Warn loudly if client-computed totals diverged by more than 1¢.
const client_total = Number(total)
if (Number.isFinite(client_total) && Math.abs(client_total - server_total) > 0.01) {
console.warn('Order total mismatch (using server values):', {
client_total, server_total,
client_subtotal: subtotal, server_subtotal,
client_tax: tax_amount, server_tax: server_tax_amount,
})
}

const supabase = createServerClient()
const order_number = await generateOrderNumber(supabase, {
checkQbo: async (candidate) => {
const realmId = process.env.QBO_REALM_ID
if (!realmId) return false
const token = await getAccessToken()
return checkInvoiceDocNumberExists(token, realmId, candidate)
},
})

// Embed tax data in shipping_address JSONB to avoid schema changes
const shipping_address_with_tax = {
...shipping_address,
subtotal: server_subtotal,
tax_amount: server_tax_amount,
tax_rate: trusted_tax_rate,
shipping_method: trusted_shipping_method,
shipping_amount: server_shipping_amount,
}

// ── Sale codes typed in the affiliate box ─────────────────────────────
// A promo code (is_promo, e.g. HALLOWEEN25) never takes affiliate credit.
// If the customer typed it in the affiliate box, treat it as their promo
// code (when the promo box is empty) and leave the affiliate slot empty so
// a ?ref= / sticky-locked rep still gets the order.
let affiliate_code = affiliate_code_in
let promo_code = promo_code_in
if (typeof affiliate_code === 'string' && affiliate_code.trim()) {
try {
const { data: typedRow } = await supabase
.from('affiliates')
.select('code, is_promo')
.ilike('code', affiliate_code.trim())
.maybeSingle()
if (typedRow?.is_promo) {
if (!(typeof promo_code === 'string' && promo_code.trim())) promo_code = typedRow.code
affiliate_code = ''
}
} catch (promoRouteErr) {
console.error('Promo-in-affiliate-box check failed:', promoRouteErr)
}
}

// ── Resolve affiliate code with sticky first-touch attribution ─────────
// Once a customer's email is mapped to an affiliate code in
// customer_affiliate_attribution, every future order picks up that locked
// code regardless of what the form has. New attributions get written when
// a customer's first ordered code resolves to an active affiliate.
// Silent override — customer never sees a difference.
let affiliate_code_clean = null
let affiliate_id = null
let attribution_source = 'none' // 'locked' | 'form' | 'none'
let should_write_attribution = false
let stale_promo_lock = false
const email_lower = typeof customer_email === 'string'
? customer_email.trim().toLowerCase()
: ''

// Step 1 — does this email already have a locked attribution?
if (email_lower) {
try {
const { data: lock } = await supabase
.from('customer_affiliate_attribution')
.select('affiliate_code, affiliate_id')
.eq('customer_email', email_lower)
.maybeSingle()
if (lock?.affiliate_code) {
// A lock pointing at a sale/promo code (e.g. LABORDAY30, from before
// promo codes had their own box) isn't a real affiliate: ignore it so
// this order's affiliate can claim the customer, and replace the lock.
let lockIsPromo = false
try {
const { data: lockRow } = await supabase
.from('affiliates')
.select('is_promo')
.ilike('code', lock.affiliate_code)
.maybeSingle()
lockIsPromo = !!lockRow?.is_promo
} catch (lockRowErr) {
console.error('Lock code promo check failed:', lockRowErr)
}
if (lockIsPromo) {
stale_promo_lock = true
} else {
affiliate_code_clean = lock.affiliate_code
affiliate_id = lock.affiliate_id || null
attribution_source = 'locked'
}
}
} catch (lookupErr) {
console.error('Sticky attribution lookup failed:', lookupErr)
}
}

// Step 1b — Cost-pricing whitelist override (e.g. OWNERS):
// If a customer is sticky-locked to another affiliate but their email is on
// the whitelist of a cost-pricing code they actively typed, clear the sticky
// lock so they get proper attribution AND pricing for the cost-pricing code.
if (attribution_source === 'locked' && typeof affiliate_code === 'string') {
const _typed_override = affiliate_code.trim()
if (_typed_override.length > 0) {
try {
const { data: _override_aff } = await supabase
.from('affiliates')
.select('email_whitelist, discount_to_cost, comp_orders')
.ilike('code', _typed_override)
.eq('active', true)
.maybeSingle()
if ((_override_aff?.discount_to_cost || _override_aff?.comp_orders) && Array.isArray(_override_aff.email_whitelist)) {
const _wl = _override_aff.email_whitelist.map(s => String(s).toLowerCase())
if (email_lower && _wl.includes(email_lower)) {
// Whitelisted cost-pricing member — clear sticky lock; Step 2 handles it
affiliate_code_clean = null
affiliate_id = null
attribution_source = 'none'
}
}
} catch (_overrideErr) {
console.error('OWNERS whitelist attribution override check failed:', _overrideErr)
}
}
}

// Step 2 — if not locked, fall back to the form-typed code (and resolve it).
// Also pull discount_pct so we can apply customer-facing discounts
// (e.g., FRIENDS = 10% off) when the code is ACTIVELY typed at checkout.
let form_discount_pct = 0
let form_discount_to_cost = false
let form_discount_to_fixed_price = false
let form_product_prices = null
let form_email_whitelist = null
let form_comp_orders = false
if (attribution_source === 'none' && typeof affiliate_code === 'string') {
const trimmed = affiliate_code.trim()
if (trimmed.length > 0) {
affiliate_code_clean = trimmed
try {
const { data: aff } = await supabase
.from('affiliates')
.select('id, code, discount_pct, discount_to_cost, discount_to_fixed_price, product_prices, email_whitelist, comp_orders, starts_at, expires_at, is_promo')
.ilike('code', trimmed)
.eq('active', true)
.maybeSingle()
if (aff && isCodeLive(aff) && !aff.is_promo) {
affiliate_id = aff.id
affiliate_code_clean = aff.code
attribution_source = 'form'
should_write_attribution = !!email_lower
form_discount_pct = Number(aff.discount_pct || 0)
form_discount_to_cost = !!aff.discount_to_cost
form_discount_to_fixed_price = !!aff.discount_to_fixed_price
form_product_prices = aff.product_prices || null
form_email_whitelist = Array.isArray(aff.email_whitelist) ? aff.email_whitelist.map(s => String(s).toLowerCase()) : null
form_comp_orders = !!aff.comp_orders
}
} catch (lookupErr) {
console.error('Affiliate lookup failed:', lookupErr)
}
}
}

// ── If sticky-locked, populate discount fields from affiliates table ───
// Step 1 only fetched code+id from the attribution table; we need
// discount_pct, discount_to_cost, and email_whitelist to decide whether
// to apply when the customer actively re-types the same code.
if (attribution_source === 'locked' && affiliate_id) {
try {
const { data: aff } = await supabase
.from('affiliates')
.select('discount_pct, discount_to_cost, discount_to_fixed_price, product_prices, email_whitelist, comp_orders')
.eq('id', affiliate_id)
.maybeSingle()
if (aff) {
form_discount_pct = Number(aff.discount_pct || 0)
form_discount_to_cost = !!aff.discount_to_cost
form_discount_to_fixed_price = !!aff.discount_to_fixed_price
form_product_prices = aff.product_prices || null
form_email_whitelist = Array.isArray(aff.email_whitelist)
? aff.email_whitelist.map(v => String(v).toLowerCase())
: null
form_comp_orders = !!aff.comp_orders
}
} catch (e) {
console.error('Sticky-locked affiliate discount lookup failed:', e?.message || e)
}
}

// Did the customer ACTIVELY type a code on THIS order that matches the
// resolved attribution code?
const form_typed_raw = typeof affiliate_code === 'string' ? affiliate_code.trim() : ''
const form_code_typed_matches = form_typed_raw.length > 0 && affiliate_code_clean &&
form_typed_raw.toLowerCase() === affiliate_code_clean.toLowerCase()

// ── If locked to a DIFFERENT code than typed, fetch that code's discount ─
// Attribution stays with the locked code for analytics. But the customer
// should receive the discount for whatever valid code they actively typed —
// even if their email is sticky-locked to a different affiliate. This handles
// e.g. an OWNERS-locked customer who types FRIENDS at checkout: they receive
// the FRIENDS 10% discount while the order is still attributed to OWNERS.
if (attribution_source === 'locked' && !form_code_typed_matches && form_typed_raw.length > 0) {
try {
const { data: typed_aff } = await supabase
.from('affiliates')
.select('discount_pct, discount_to_cost, discount_to_fixed_price, product_prices, email_whitelist, comp_orders, starts_at, expires_at, is_promo')
.ilike('code', form_typed_raw)
.eq('active', true)
.maybeSingle()
if (typed_aff && isCodeLive(typed_aff) && !typed_aff.is_promo) {
// Overwrite form_discount_* with the typed code's config so the
// discount calculation below uses the right values.
form_discount_pct = Number(typed_aff.discount_pct || 0)
form_discount_to_cost = !!typed_aff.discount_to_cost
form_discount_to_fixed_price = !!typed_aff.discount_to_fixed_price
form_product_prices = typed_aff.product_prices || null
form_email_whitelist = Array.isArray(typed_aff.email_whitelist)
? typed_aff.email_whitelist.map(s => String(s).toLowerCase())
: null
form_comp_orders = !!typed_aff.comp_orders
}
} catch (e) {
console.error('Typed code discount fallback lookup failed:', e?.message || e)
}
}

// ── Apply customer-facing discount (if any) ────────────────────────────
// Applies whenever the customer actively typed any affiliate code, regardless
// of sticky attribution. Attribution (which code gets credit) is separate from
// discount eligibility (whether a typed code grants a price break).
// Per-order rule: discount is NOT sticky across orders — code must be typed.
//
// If the affiliate has an email_whitelist, the customer email must be in
// it (case-insensitive). Otherwise the discount is silently rejected and
// the order proceeds at retail. This protects cost-pricing leakage.
let server_discount_amount = 0
let server_subtotal_before_discount = server_subtotal
let final_subtotal = server_subtotal
let final_tax_amount = server_tax_amount
let final_total = server_total
// Owners orders (comp_orders codes, i.e. OWNERS): the whole order is free —
// product, tax and shipping — for the whitelisted owner emails only. The
// retail value is recorded on the order for the monthly owners report
// (lib/ownersComp.js). Promo codes and store credit are ignored so they
// aren't used up on a $0 order.
let owners_comp = false

if (form_typed_raw.length > 0) {
const whitelist_ok = !form_email_whitelist || (email_lower && form_email_whitelist.includes(email_lower))

if (qualifiesForOwnersComp({ comp_orders: form_comp_orders, email_whitelist: form_email_whitelist }, email_lower)) {
owners_comp = true
server_discount_amount = server_subtotal
}

// Cost-based discount: pay QBO PurchaseCost instead of retail.
// Sum per-line (qty * (price - cost)), clamped to >= 0. Items without
// a positive cost contribute 0 (no discount on that line).
else if (whitelist_ok && form_discount_to_cost) {
try {
const { getAccessToken, fetchQboItems } = await import('../../../lib/quickbooks')
const realmId = process.env.QBO_REALM_ID
if (realmId) {
const token = await getAccessToken()
const itemsByName = await fetchQboItems(token, realmId)
let total_disc = 0
for (const li of validated_line_items) {
const name = li.qbo_name || li.name
const qboItem = itemsByName.get(name.toLowerCase())
const cost = Number(qboItem?.PurchaseCost || 0)
const price = Number(li.price || 0)
const qty = Number(li.quantity || 0)
if (cost > 0) {
total_disc += Math.max(0, qty * (price - cost))
}
}
server_discount_amount = Number(total_disc.toFixed(2))
}
} catch (e) {
console.error('OWNERS cost-discount calculation failed:', e?.message || e)
// Silent fallback: no discount applied, order proceeds at retail
server_discount_amount = 0
}
}

// Percent-based discount (FRIENDS): straight percentage off subtotal.
else if (whitelist_ok && form_discount_pct > 0) {
server_discount_amount = Number((server_subtotal * form_discount_pct).toFixed(2))
}

// Fixed-price discount (FAMILY): per-product fixed price, discount = retail - fixed.
else if (whitelist_ok && form_discount_to_fixed_price && form_product_prices) {
let total_disc = 0
for (const li of validated_line_items) {
const name = li.qbo_name || li.name
const fixed = Number(form_product_prices[name])
const retail = Number(li.price || 0)
const qty = Number(li.quantity || 0)
if (Number.isFinite(fixed) && fixed >= 0 && fixed < retail) {
total_disc += qty * (retail - fixed)
}
}
server_discount_amount = Number(total_disc.toFixed(2))
}

if (server_discount_amount > 0) {
final_subtotal = Number((server_subtotal - server_discount_amount).toFixed(2))
// Recompute tax on the discounted subtotal (standard sales-tax treatment).
final_tax_amount = Number(((final_subtotal + (tax_shipping ? server_shipping_amount : 0)) * trusted_tax_rate).toFixed(2))
final_total = Number((final_subtotal + final_tax_amount + server_shipping_amount).toFixed(2))
}
}

// ── Apply promo code discount (stacks on top of any affiliate discount) ─
// Supports one-time-per-customer codes (one_time_per_customer = true).
// If the code has affiliated_with set, using it also locks attribution.
//
// If the customer didn't type their own promo code, fall back to the
// resolved affiliate's linked_promo_code (if any). This lets a referral
// code used only via ?ref= (e.g. ANGIEPEPS) transparently grant a linked
// one-time customer discount (e.g. ANGIEPEPS10) without the customer having
// to separately type a second code -- the one-time-per-customer /
// affiliated_with machinery below is unchanged and still gates it correctly.
let promo_code_clean = null
let promo_one_time = false
let promo_affiliated_with = null
let promo_discount_applied = false
let promo_beat_affiliate_discount = false
let effective_promo_raw = typeof promo_code === 'string' ? promo_code.trim() : ''
if (!effective_promo_raw && affiliate_code_clean && !owners_comp) {
try {
const { data: linked } = await supabase
.from('affiliates')
.select('linked_promo_code')
.ilike('code', affiliate_code_clean)
.eq('active', true)
.maybeSingle()
if (linked?.linked_promo_code) {
effective_promo_raw = String(linked.linked_promo_code).trim()
}
} catch (linkedPromoErr) {
console.error('Linked promo code lookup failed:', linkedPromoErr)
}
}
{
const promo_raw = owners_comp ? '' : effective_promo_raw
if (promo_raw.length > 0) {
try {
const { data: promo } = await supabase
.from('affiliates')
.select('id, code, discount_pct, discount_tiers, email_whitelist, one_time_per_customer, affiliated_with, starts_at, expires_at')
.ilike('code', promo_raw)
.eq('active', true)
.or('expires_at.is.null,expires_at.gt.now()')
.maybeSingle()
if (promo && isCodeLive(promo)) {
promo_code_clean = promo.code
promo_one_time = !!promo.one_time_per_customer
promo_affiliated_with = promo.affiliated_with || null

// One-time-per-customer check: skip discount if already redeemed
let already_redeemed = false
if (promo_one_time && email_lower) {
try {
const { data: redemption } = await supabase
.from('promo_code_redemptions')
.select('id')
.eq('promo_code', promo.code)
.eq('customer_email', email_lower)
.maybeSingle()
already_redeemed = !!redemption
} catch (redemptionCheckErr) {
console.error('Promo redemption check failed:', redemptionCheckErr)
}
}

if (!already_redeemed) {
const promo_whitelist = Array.isArray(promo.email_whitelist)
? promo.email_whitelist.map(s => String(s).toLowerCase())
: null
const promo_whitelist_ok = !promo_whitelist || (email_lower && promo_whitelist.includes(email_lower))
// Tiered sale codes (e.g. CHRISTMAS30: 30% / 35% at 5+ vials / 40% at
// 10+) step up with the order's vial count (lib/promoTiers.js).
const promo_pct = promoPctFor(promo.discount_pct, promo.discount_tiers, countSaleVials(validated_line_items))
if (promo_whitelist_ok && promo_pct > 0) {
// Code discounts don't stack: the customer gets the larger of the
// affiliate code's discount and this promo (lib/promoCodes.js).
const promo_discount = Number((server_subtotal * promo_pct).toFixed(2))
const best = combineCodeDiscounts(server_discount_amount, promo_discount)
if (best.source === 'promo') {
server_discount_amount = best.amount
final_subtotal = Number((server_subtotal - server_discount_amount).toFixed(2))
final_tax_amount = Number(((final_subtotal + (tax_shipping ? server_shipping_amount : 0)) * trusted_tax_rate).toFixed(2))
final_total = Number((final_subtotal + final_tax_amount + server_shipping_amount).toFixed(2))
promo_discount_applied = true
promo_beat_affiliate_discount = true
}
}
}
}
} catch (promoErr) {
console.error('Promo code lookup failed:', promoErr)
}
}
}

// ── Multi-vial discount vs. code discounts: never stacked ─────────────
// 5+ of a product = 20% off that line, 10+ = 30% (lib/bulkDiscount.js).
// The customer gets whichever saves more on the order — the multi-vial
// discount OR their code discount(s) above — never both. Member pricing
// codes (whitelisted, e.g. OWNERS) are exempt and keep member pricing.
// Affiliate attribution is unaffected: the typed/locked affiliate still
// gets credit even when the multi-vial discount replaces their code's
// discount. A one-time promo that loses to the multi-vial discount is NOT
// marked redeemed, so the customer can still use it on a later order.
const bulk = computeBulkDiscount(validated_line_items)
const code_discount_amount = server_discount_amount
const member_pricing = form_typed_raw.length > 0 && Array.isArray(form_email_whitelist) &&
form_email_whitelist.length > 0 && code_discount_amount > 0 && !promo_beat_affiliate_discount
// ── First-order discount (15%, automatic, lib/firstOrder.js) ───────────
// Checked against every earlier order by email, phone AND address, so a
// fresh email at the same house doesn't qualify. Fails closed.
let first_order_eligible = false
try {
first_order_eligible = await isFirstOrder(supabase, {
email: customer_email,
phone: customer_phone,
street: shipping_address?.street,
zip: shipping_address?.zip,
})
} catch (firstOrderErr) {
console.error('First-order check failed (no discount applied):', firstOrderErr?.message || firstOrderErr)
}
const first_order_amount = first_order_eligible ? firstOrderAmount(server_subtotal) : 0
const discount_choice = chooseDiscount({
bulkAmount: bulk.discount_amount,
codeAmount: code_discount_amount,
firstOrderAmount: first_order_amount,
memberPricing: member_pricing,
})
let discount_source = discount_choice === 'none' ? null : discount_choice
let discount_label = null
let code_discount_declined = 0
let promo_blocked_by_bulk = false
if (discount_choice === 'bulk') {
code_discount_declined = code_discount_amount
if (promo_discount_applied) {
promo_discount_applied = false
promo_blocked_by_bulk = true
}
server_discount_amount = bulk.discount_amount
final_subtotal = Number((server_subtotal - server_discount_amount).toFixed(2))
final_tax_amount = Number(((final_subtotal + (tax_shipping ? server_shipping_amount : 0)) * trusted_tax_rate).toFixed(2))
final_total = Number((final_subtotal + final_tax_amount + server_shipping_amount).toFixed(2))
discount_label = BULK_DISCOUNT_LABEL
} else if (discount_choice === 'first_order') {
code_discount_declined = code_discount_amount
if (promo_discount_applied) {
promo_discount_applied = false
promo_blocked_by_bulk = true // same handling: not redeemed, attribution kept
}
server_discount_amount = first_order_amount
final_subtotal = Number((server_subtotal - server_discount_amount).toFixed(2))
final_tax_amount = Number(((final_subtotal + (tax_shipping ? server_shipping_amount : 0)) * trusted_tax_rate).toFixed(2))
final_total = Number((final_subtotal + final_tax_amount + server_shipping_amount).toFixed(2))
discount_label = FIRST_ORDER_LABEL
}
// ── Store credit (single-use dollar credit, e.g. BACK67-T6DVR) ─────────
// Stacks with everything: it comes off LAST, after whichever discount the
// order already gets (FRIENDS, FAMILY, multi-vial...). Rules live in
// lib/storeCredit.js. The code is claimed atomically BEFORE any charge so
// two simultaneous orders can't both use it; every failure path below
// releases the claim. A credit that no longer validates fails the order
// with a clear message rather than silently charging more than the
// customer saw at checkout.
const credit_code_clean = normalizeCreditCode(store_credit_code)
let store_credit_amount = 0
let store_credit_claimed = false
const releaseStoreCredit = async () => {
if (!store_credit_claimed) return
try {
await supabase
.from('store_credits')
.update({ redeemed_at: null, order_number: null, order_id: null })
.eq('code', credit_code_clean)
.eq('order_number', order_number)
store_credit_claimed = false
} catch (releaseErr) {
console.error('Store credit release failed:', releaseErr)
Sentry.captureException(releaseErr, { extra: { credit_code_clean, order_number }, tags: { area: 'orders', failure: 'store-credit-release' } })
}
}
releaseOnFailure = releaseStoreCredit
if (credit_code_clean && !owners_comp) {
const { data: credit_row } = await supabase
.from('store_credits')
.select('code, customer_email, amount, min_order, active, expires_at, redeemed_at')
.eq('code', credit_code_clean)
.maybeSingle()
const credit_check = evaluateStoreCredit(credit_row, {
email: email_lower,
subtotalBeforeDiscount: server_subtotal,
subtotalAfterDiscount: final_subtotal,
})
if (!credit_check.ok) {
return NextResponse.json({ error: credit_check.message, field: 'store_credit_code' }, { status: 400 })
}
const { data: claimed } = await supabase
.from('store_credits')
.update({ redeemed_at: new Date().toISOString(), order_number })
.eq('code', credit_code_clean)
.eq('customer_email', email_lower)
.eq('active', true)
.is('redeemed_at', null)
.select('id')
if (!claimed || claimed.length === 0) {
return NextResponse.json({ error: 'This credit code has already been used.', field: 'store_credit_code' }, { status: 409 })
}
store_credit_claimed = true
store_credit_amount = credit_check.amount
if (store_credit_amount > 0) {
server_discount_amount = Number((server_discount_amount + store_credit_amount).toFixed(2))
final_subtotal = Number((final_subtotal - store_credit_amount).toFixed(2))
final_tax_amount = Number(((final_subtotal + (tax_shipping ? server_shipping_amount : 0)) * trusted_tax_rate).toFixed(2))
final_total = Number((final_subtotal + final_tax_amount + server_shipping_amount).toFixed(2))
}
}

// ── Owners order: nothing to pay, nothing to ship-charge ─────────────
let final_shipping_amount = server_shipping_amount
let effective_payment_method = payment_method
if (owners_comp) {
final_subtotal = 0
final_tax_amount = 0
final_shipping_amount = 0
final_total = 0
effective_payment_method = OWNERS_COMP_PAYMENT_METHOD
discount_source = 'owners_comp'
discount_label = OWNERS_COMP_LABEL
}

const discount_meta = {
discount_source,
...(discount_label ? { discount_label } : {}),
...(bulk.discount_amount > 0 ? { bulk_discount_available: bulk.discount_amount } : {}),
...(code_discount_declined > 0 ? { code_discount_declined } : {}),
...(first_order_eligible ? { first_order_eligible: true, first_order_discount_available: first_order_amount } : {}),
...(store_credit_claimed ? { store_credit_code: credit_code_clean, store_credit_amount } : {}),
...(owners_comp ? { owners_comp: true, owners_comp_shipping_waived: server_shipping_amount } : {}),
}

// ── Charge via Lut Turbo (ACH / Pay by Bank), if that's the chosen method ──
// This happens AFTER server-trusted totals are computed, using final_total
// (never the client-supplied total), and BEFORE the order is written -- a
// failed charge must never leave a phantom paid-looking order behind.
let lut_transaction_id = null
let ach_fee_amount = 0
if (effective_payment_method === 'lut_ach') {
if (!lut_cart_id || !lut_pay_token || !lut_merchant_id) {
await releaseStoreCredit()
return NextResponse.json({ error: 'Missing bank payment details — please link your bank account again.' }, { status: 400 })
}
// Lut Turbo charges us 3.95% + $0.30 per ACH transaction. We pass this
// through to the customer as a surcharge (disclosed on the checkout page
// before they link their bank account) rather than silently absorbing it.
// Computed on the trusted final_total, which already reflects
// discounts/tax/shipping, then folded into final_total so the DB record,
// confirmation email, and the actual bank charge all agree.
ach_fee_amount = Number((final_total * 0.0395 + 0.30).toFixed(2))
final_total = Number((final_total + ach_fee_amount).toFixed(2))

const lutResult = await chargeLutTransaction({
merchantId: lut_merchant_id,
amount: final_total,
cartId: lut_cart_id,
payToken: lut_pay_token,
})
if (!lutResult.ok) {
console.error('Lut Turbo transaction failed:', lutResult.error, lutResult.lutResponseCode)
Sentry.captureException(new Error('Lut Turbo transaction failed'), {
extra: { lut_error: lutResult.error, lut_response_code: lutResult.lutResponseCode, customer_email, order_number },
tags: { area: 'orders', failure: 'lut-transaction' },
})
await releaseStoreCredit()
return NextResponse.json({ error: lutResult.error || 'Bank payment could not be completed. Please try again.' }, { status: 402 })
}
lut_transaction_id = lutResult.transactionId
}

// Insert order into database
const { data, error } = await supabase
.from('orders')
.insert({
order_number,
customer_name,
customer_email,
customer_phone,
customer_dob,
shipping_address: {
...shipping_address_with_tax,
subtotal: final_subtotal,
tax_amount: final_tax_amount,
discount_amount: server_discount_amount,
subtotal_before_discount: server_subtotal_before_discount,
shipping_amount: final_shipping_amount,
...discount_meta,
...(effective_payment_method === 'lut_ach' ? { ach_fee_amount } : {}),
},
payment_method: effective_payment_method,
line_items: validated_line_items,
total: final_total,
payment_status: (effective_payment_method === 'lut_ach' || owners_comp) ? 'paid' : 'pending',
fulfillment_status: 'pending',
affiliate_code: affiliate_code_clean,
affiliate_id,
discount_amount: server_discount_amount,
subtotal_before_discount: server_subtotal_before_discount,
...(promo_code_clean ? { promo_code: promo_code_clean } : {}),
...(owners_comp ? { owners_comp_value: server_subtotal } : {}),
...(effective_payment_method === 'lut_ach' ? {
lut_transaction_id,
lut_cart_id,
ach_account_last4: ach_account_last4 || null,
ach_routing_last4: ach_routing_last4 || null,
} : {}),
})
.select('id')
.single()

if (error) {
await releaseStoreCredit()
// Idempotency: duplicate submission — order already exists, return success
if (error.code === '23505') {
console.warn('Duplicate order submission ignored for order_number:', order_number)
const { data: existing } = await supabase
.from('orders')
.select('id')
.eq('order_number', order_number)
.single()
return NextResponse.json({ orderId: existing?.id, orderNumber: order_number })
}
console.error('Supabase error:', error)
Sentry.captureException(new Error('Supabase order insert failed'), {
extra: {
supabase_error: error,
customer_email,
order_number,
},
tags: { area: 'orders', failure: 'supabase-insert' },
})
return NextResponse.json({ error: 'Failed to create order' }, { status: 500 })
}

// ── Link the redeemed store credit to the saved order ─────────────────
releaseOnFailure = async () => {}
if (store_credit_claimed) {
try {
await supabase.from('store_credits').update({ order_id: data.id }).eq('code', credit_code_clean)
} catch (creditLinkErr) {
console.error('Store credit order link failed:', creditLinkErr)
}
}

// ── Write the sticky attribution row, first time only ─────────────────
// After the order is committed, lock this customer to the resolved
// affiliate. Conflict is impossible because the lookup above would have
// hit it; but we guard with onConflict do-nothing semantics so a race
// can never duplicate-insert.
if (should_write_attribution && email_lower && affiliate_code_clean) {
try {
await supabase
.from('customer_affiliate_attribution')
.upsert({
customer_email: email_lower,
affiliate_code: affiliate_code_clean,
affiliate_id: affiliate_id,
first_order_number: order_number,
}, { onConflict: 'customer_email', ignoreDuplicates: !stale_promo_lock })
} catch (attrErr) {
// Non-fatal; the order is already saved and tagged correctly.
console.error('Sticky attribution write failed:', attrErr)
}
}

// ── Record one-time promo redemption ──────────────────────────────────
// Prevents ALBRIGHT10 (and any future one-time codes) from being reused.
if (promo_discount_applied && promo_one_time && promo_code_clean && email_lower) {
try {
await supabase
.from('promo_code_redemptions')
.upsert({
promo_code: promo_code_clean,
customer_email: email_lower,
order_id: data.id,
}, { onConflict: 'promo_code,customer_email', ignoreDuplicates: true })
} catch (redemptionWriteErr) {
console.error('Promo redemption record failed:', redemptionWriteErr)
}
}

// ── If promo has affiliated_with, lock attribution to that affiliate ───
// ALBRIGHT10 sets affiliated_with = 'ALBRIGHT', so any customer who uses
// the code gets permanently tied to ALBRIGHT for future order attribution.
if ((promo_discount_applied || promo_blocked_by_bulk) && promo_affiliated_with && email_lower) {
try {
const { data: promo_aff_row } = await supabase
.from('affiliates')
.select('id')
.ilike('code', promo_affiliated_with)
.maybeSingle()
await supabase
.from('customer_affiliate_attribution')
.upsert({
customer_email: email_lower,
affiliate_code: promo_affiliated_with,
affiliate_id: promo_aff_row?.id || null,
first_order_number: order_number,
}, { onConflict: 'customer_email', ignoreDuplicates: true })
} catch (promoAttrErr) {
console.error('Promo affiliate attribution write failed:', promoAttrErr)
}
}

const order = {
id: data.id,
order_number,
customer_name,
customer_email,
// Printed on the QBO invoice PDF for the shipping/pharmacy team
// (phone in the Phone custom field; DOB in the customer memo).
customer_phone,
customer_dob,
// Embed AFTER-discount totals + discount fields so email + QBO sync
// both see the right numbers. Without these overrides, downstream
// builds (confirmation email subtotal/tax/total + QBO invoice line
// items + discount line) silently used the pre-discount values.
shipping_address: {
...shipping_address_with_tax,
subtotal: final_subtotal,
tax_amount: final_tax_amount,
discount_amount: server_discount_amount,
subtotal_before_discount: server_subtotal_before_discount,
shipping_amount: final_shipping_amount,
...discount_meta,
...(effective_payment_method === 'lut_ach' ? { ach_fee_amount } : {}),
},
payment_method: effective_payment_method,
line_items: validated_line_items,
subtotal: final_subtotal,
tax_amount: final_tax_amount,
tax_rate: trusted_tax_rate,
shipping_method: trusted_shipping_method,
shipping_amount: final_shipping_amount,
total: final_total,
ach_fee_amount,
affiliate_code: affiliate_code_clean,
discount_amount: server_discount_amount,
subtotal_before_discount: server_subtotal_before_discount,
}

// Fan out independent side effects:
// 1. Customer order confirmation (Resend)
// 2. Admin "order received" alert — fires regardless of QBO health, so we
// never go blind on orders again when token rotation breaks
// 3. QuickBooks invoice sync (which itself sends the PDF email on success)
// 4. Trybe creator-attribution order report (no-op if no visitor id cookie)
// None of these can fail the order — they're all .catch'd to Sentry/console.
const trybe_vid = getTrybeVisitorId(request)
const [confirmResult] = await Promise.all([
sendOrderConfirmationEmail(order).catch(e => { console.error('Customer email failed:', e); return null; }),
sendOrderReceivedAlert(order).catch(e => {
console.error('Admin order-received alert failed:', e)
Sentry.captureException(e, {
extra: { order_number, customer_email },
tags: { area: 'orders', failure: 'admin-alert' },
})
}),
syncToQuickBooks(order).catch(e => {
console.error('QuickBooks sync failed:', { order_number, customer_name, customer_email, error: e?.message, stack: e?.stack, raw: String(e) })
Sentry.captureException(e, {
extra: { order_number, customer_email },
tags: { area: 'orders', failure: 'quickbooks-sync' },
})
}),
broadcastOrderNotification(order).catch(e => {
console.error('Push notification broadcast failed:', e?.message)
// Notification is best-effort — never block or fail the order
}),
syncOrderToKlaviyo(order).catch(e => {
console.error('Klaviyo sync failed:', { order_number, error: e?.message })
Sentry.captureException(e, {
extra: { order_number, customer_email },
tags: { area: 'orders', failure: 'klaviyo-sync' },
})
}),
submitOrderToTrybe(order, trybe_vid).catch(e => {
console.error('Trybe order submission failed:', { order_number, error: e?.message })
Sentry.captureException(e, {
extra: { order_number, customer_email },
tags: { area: 'orders', failure: 'trybe-attribution' },
})
}),
])
// Track whether confirmation email succeeded.
// The Resend SDK (v3.5.0) resolves with { data: { id }, error } rather than
// throwing on API-level failures, and returns the id nested under `data`
// -- not at the top level. Checking `confirmResult?.id` (as this used to)
// is always undefined regardless of outcome, so every order was getting
// mislabeled with confirmation_error even though Resend's own logs show
// the emails were actually delivered (confirmed via the Resend dashboard,
// Aug 2026). Check confirmResult?.data?.id instead, and surface the real
// error message when Resend does report one.
const resendId = confirmResult?.data?.id
await supabase.from('orders').update(
resendId
? { confirmation_sent_at: new Date().toISOString(), confirmation_resend_id: resendId }
: { confirmation_error: confirmResult?.error?.message || 'send failed — check Resend logs' }
).eq('order_number', order_number)

return NextResponse.json({ orderId: data.id, orderNumber: order_number })
} catch (err) {
await releaseOnFailure()
console.error('Order creation error:', err)
Sentry.captureException(err, {
tags: { area: 'orders', failure: 'unhandled' },
})
return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
}
}

export async function GET(request) {
// Admin only: list all orders
const authFail = requireAdmin(request)
if (authFail) return authFail

const supabase = createServerClient()
const { data, error } = await supabase
.from('orders')
.select('*')
.order('created_at', { ascending: false })

if (error) return NextResponse.json({ error: error.message }, { status: 500 })
return NextResponse.json({ orders: data })
}
