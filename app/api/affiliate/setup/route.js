import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { hashPassword } from '../../../../lib/affiliate-auth'
import { createServerClient } from '../../../../lib/supabase'

// POST /api/affiliate/setup  { token, password }
//
// Lets an affiliate choose their own portal password from a one-time link
// (/affiliates/setup#<token>). Only the SHA-256 of the token is stored, in
// affiliates.setup_token_hash. The token is matched and cleared in a single
// UPDATE, so a link works once and only before setup_token_expires_at.
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const MIN_LENGTH = 10
const MAX_LENGTH = 200

export async function POST(request) {
  const body = await request.json().catch(() => null)
  const token = body?.token
  const password = body?.password
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return NextResponse.json({ error: 'This setup link is not valid.' }, { status: 400 })
  }
  if (typeof password !== 'string' || password.length < MIN_LENGTH || password.length > MAX_LENGTH) {
    return NextResponse.json({ error: `Password must be at least ${MIN_LENGTH} characters.` }, { status: 400 })
  }

  const { data, error } = await createServerClient()
    .from('affiliates')
    .update({
      password_hash: hashPassword(password),
      setup_token_hash: null,
      setup_token_expires_at: null,
    })
    .eq('setup_token_hash', crypto.createHash('sha256').update(token).digest('hex'))
    .gt('setup_token_expires_at', new Date().toISOString())
    .eq('active', true)
    .select('code')
    .maybeSingle()

  if (error) {
    console.error('Affiliate setup failed:', error.message)
    return NextResponse.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json({ error: 'This setup link has expired or was already used.' }, { status: 410 })
  }
  return NextResponse.json({ ok: true, code: data.code })
}
