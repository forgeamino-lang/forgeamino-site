import { describe, it, expect, vi, beforeEach } from 'vitest'

const state = vi.hoisted(() => ({ result: { data: null, error: null }, update: null, filters: [] }))
vi.mock('../lib/supabase', () => ({
  createServerClient: () => {
    const q = {
      from: () => q,
      update: (v) => { state.update = v; return q },
      eq: (...a) => { state.filters.push(['eq', ...a]); return q },
      gt: (...a) => { state.filters.push(['gt', ...a]); return q },
      select: () => q,
      maybeSingle: async () => state.result,
    }
    return q
  },
}))

import crypto from 'crypto'
import { POST } from '../app/api/affiliate/setup/route'
import { verifyPassword } from '../lib/affiliate-auth'

const token = crypto.randomBytes(32).toString('base64url')
const call = (body) => POST(new Request('https://x.test/api/affiliate/setup', { method: 'POST', body: JSON.stringify(body) }))

describe('/api/affiliate/setup', () => {
  beforeEach(() => { state.result = { data: null, error: null }; state.update = null; state.filters = [] })

  it('sets a password the login route can verify, and clears the token', async () => {
    state.result = { data: { code: 'KARSTEN' }, error: null }
    const res = await call({ token, password: 'long enough pw' })
    expect(res.status).toBe(200)
    expect((await res.json()).code).toBe('KARSTEN')
    expect(verifyPassword('long enough pw', state.update.password_hash)).toBe(true)
    expect(state.update.setup_token_hash).toBeNull()
    expect(state.filters).toContainEqual(['eq', 'setup_token_hash', crypto.createHash('sha256').update(token).digest('hex')])
    expect(state.filters.some(f => f[0] === 'gt' && f[1] === 'setup_token_expires_at')).toBe(true)
  })

  it('rejects used or expired links', async () => {
    expect((await call({ token, password: 'long enough pw' })).status).toBe(410)
  })

  it('rejects malformed tokens and short passwords without touching the database', async () => {
    for (const b of [{}, { token: null, password: 'long enough pw' }, { token: '', password: 'long enough pw' }, { token, password: 'short' }]) {
      expect((await call(b)).status).toBe(400)
    }
    expect(state.update).toBeNull()
  })
})
