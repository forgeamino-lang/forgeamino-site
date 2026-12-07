import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { GET } from '../app/api/tax-rate/route'

const call = (qs) => GET(new Request(`https://forgeamino.com/api/tax-rate?${qs}`)).then(r => r.json())

describe('/api/tax-rate state gating', () => {
  beforeEach(() => { process.env.ZIPTAX_API_KEY = 'test-key' })
  afterEach(() => { vi.restoreAllMocks(); delete process.env.ZIPTAX_API_KEY })

  it('returns $0 tax and skips zip.tax for states we do not collect in', async () => {
    const f = vi.spyOn(globalThis, 'fetch')
    const body = await call('zip=66044&state=KS&city=Lawrence')
    expect(body.combined_rate).toBe('0')
    expect(body.not_collected).toBe(true)
    expect(f).not.toHaveBeenCalled()
  })

  it('looks up the full rate for Oklahoma', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      rCode: 100,
      results: [{ geoPostalCode: '73069', geoState: 'OK', geoCity: 'NORMAN', geoCounty: 'CLEVELAND',
        stateSalesTax: 0.045, countySalesTax: 0, citySalesTax: 0.04125, districtSalesTax: 0, taxSales: 0.08625 }],
    }), { status: 200 }))
    const body = await call('zip=73069&state=OK&city=Norman')
    expect(body.combined_rate).toBe('0.08625')
    expect(body.not_collected).toBeUndefined()
  })

  it('charges no tax when the ZIP resolves to a non-collecting state', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
      rCode: 100,
      results: [{ geoPostalCode: '66044', geoState: 'KS', geoCity: 'LAWRENCE', taxSales: 0.1 }],
    }), { status: 200 }))
    const body = await call('zip=66044&state=TX')
    expect(body.combined_rate).toBe('0')
    expect(body.not_collected).toBe(true)
  })
})
