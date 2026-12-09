import { describe, test, expect, vi, beforeEach } from 'vitest'

// ── Mocks: everything outside the pricing logic ─────────────────────────
const AFFILIATES = {
  FRIENDS: { id: 'a1', code: 'FRIENDS', discount_pct: 0.1, discount_to_cost: false, discount_to_fixed_price: false, product_prices: null, email_whitelist: null },
  FAMILY: { id: 'a2', code: 'FAMILY', discount_pct: 0, discount_to_cost: false, discount_to_fixed_price: true, product_prices: { 'BPC-157': 45, 'TB-500': 45 }, email_whitelist: null },
  OWNERS: { id: 'a3', code: 'OWNERS', discount_pct: 0, discount_to_cost: false, discount_to_fixed_price: true, product_prices: { 'BPC-157': 25, 'TB-500': 25 }, email_whitelist: ['owner@x.com'], comp_orders: true },
  OPENCOMP: { id: 'a6', code: 'OPENCOMP', discount_pct: 0, comp_orders: true, email_whitelist: null },
  PROMO10: { id: 'a4', code: 'PROMO10', discount_pct: 0.1, one_time_per_customer: true, affiliated_with: 'REP', email_whitelist: null },
  REP: { id: 'a5', code: 'REP', discount_pct: 0, linked_promo_code: 'PROMO10', email_whitelist: null },
}
let inserted = null
let upserts = []

function builder(table) {
  const q = { table, filters: {} }
  const self = {
    select: () => self, eq: (k, v) => { q.filters[k] = v; return self }, or: () => self,
    ilike: (k, v) => { q.filters[k] = String(v).toUpperCase(); return self },
    maybeSingle: async () => {
      if (table === 'affiliates') return { data: AFFILIATES[q.filters.code] || (q.filters.id ? Object.values(AFFILIATES).find(a => a.id === q.filters.id) : null) || null }
      return { data: null }
    },
    single: async () => ({ data: { id: 'order-1' }, error: null }),
    insert: (row) => { inserted = row; return self },
    upsert: async (row) => { upserts.push({ table, row }); return { data: null } },
    update: () => self,
    then: (resolve) => resolve({ data: null, error: null }),
  }
  return self
}

vi.mock('../lib/supabase', () => ({
  createServerClient: () => ({ from: (t) => builder(t) }),
  generateOrderNumber: async () => 'FA-TEST1',
}))
vi.mock('../lib/email', () => ({ sendOrderConfirmationEmail: vi.fn(async () => ({})), sendOrderReceivedAlert: vi.fn(async () => ({})) }))
vi.mock('../lib/quickbooks', () => ({ syncToQuickBooks: vi.fn(async () => ({})), checkInvoiceDocNumberExists: vi.fn(async () => false), getAccessToken: vi.fn(async () => 't'), fetchQboItems: vi.fn(async () => new Map()) }))
vi.mock('../lib/pushNotify', () => ({ broadcastOrderNotification: vi.fn(async () => ({})) }))
vi.mock('../lib/adminAuth', () => ({ requireAdmin: vi.fn() }))
vi.mock('../lib/labAuth', () => ({ verifyLabCookie: () => false }))
vi.mock('../lib/lut', () => ({ chargeLutTransaction: vi.fn() }))
vi.mock('../lib/trybe', () => ({ submitOrderToTrybe: vi.fn(async () => ({})), getTrybeVisitorId: () => null }))
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))

const { POST } = await import('../app/api/orders/route.js')

async function placeOrder({ items, affiliate_code = null, promo_code = null, email = 'buyer@x.com', payment_method = 'venmo', tax_rate = 0, store_credit_code = null }) {
  inserted = null; upserts = []
  const req = new Request('http://x/api/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      customer_name: 'Test Buyer', customer_email: email, customer_phone: '5555555555',
      shipping_address: { line1: '1 Main', city: 'Norman', state: 'OK', zip: '73069' },
      payment_method, shipping_method: 'fedex_2day', tax_rate, store_credit_code,
      line_items: items, affiliate_code, promo_code,
    }),
  })
  const res = await POST(req)
  return { status: res.status, order: inserted }
}

const bpc = q => ({ slug: 'bpc-157', quantity: q })   // $70

describe('orders API — owners orders are free', () => {
  test('whitelisted OWNERS order: $0 product, tax and shipping; retail value recorded', async () => {
    const { status, order } = await placeOrder({ items: [bpc(2)], affiliate_code: 'OWNERS', email: 'Owner@X.com', tax_rate: 0.0875 })
    expect(status).toBe(200)
    expect(order.total).toBe(0)
    expect(order.discount_amount).toBe(140)
    expect(order.owners_comp_value).toBe(140)
    expect(order.payment_method).toBe('owners')
    expect(order.payment_status).toBe('paid')
    expect(order.affiliate_code).toBe('OWNERS')
    expect(order.shipping_address.subtotal).toBe(0)
    expect(order.shipping_address.tax_amount).toBe(0)
    expect(order.shipping_address.shipping_amount).toBe(0)
    expect(order.shipping_address.owners_comp).toBe(true)
    expect(order.shipping_address.owners_comp_shipping_waived).toBe(12)
    expect(order.shipping_address.discount_source).toBe('owners_comp')
  })

  test('owner choosing ACH is still $0 with no charge and no ACH fee', async () => {
    const { order } = await placeOrder({ items: [bpc(1)], affiliate_code: 'OWNERS', email: 'owner@x.com', payment_method: 'lut_ach' })
    expect(order.total).toBe(0)
    expect(order.payment_method).toBe('owners')
    expect(order.shipping_address.ach_fee_amount).toBeUndefined()
  })

  test('bulk-sized owners order is still fully free', async () => {
    const { order } = await placeOrder({ items: [bpc(10)], affiliate_code: 'OWNERS', email: 'owner@x.com' })
    expect(order.total).toBe(0)
    expect(order.owners_comp_value).toBe(700)
  })

  test('promo codes are ignored on owners orders (not redeemed)', async () => {
    const { order } = await placeOrder({ items: [bpc(1)], affiliate_code: 'OWNERS', promo_code: 'PROMO10', email: 'owner@x.com' })
    expect(order.total).toBe(0)
    expect(upserts.some(u => u.table === 'promo_code_redemptions')).toBe(false)
  })

  test('non-owner email typing OWNERS pays retail', async () => {
    const { order } = await placeOrder({ items: [bpc(2)], affiliate_code: 'OWNERS', email: 'someone@else.com' })
    expect(order.total).toBe(152) // 140 + 12 shipping
    expect(order.owners_comp_value).toBeUndefined()
    expect(order.payment_method).toBe('venmo')
    expect(order.payment_status).toBe('pending')
  })

  test('a comp code with no whitelist never comps anything', async () => {
    const { order } = await placeOrder({ items: [bpc(1)], affiliate_code: 'OPENCOMP' })
    expect(order.total).toBe(82)
    expect(order.owners_comp_value).toBeUndefined()
  })
})
