import { NextResponse } from 'next/server'
import { createServerClient } from '../../../../lib/supabase'
import { NEWSLETTER_CODE, normalizeEmail, cleanSource, addToKlaviyoNewsletter } from '../../../../lib/newsletter'

// Newsletter signup (popup, footer, /newsletter pages). Saves the subscriber,
// unlocks the one-time NEWS15 code for their email, and adds them to the
// Klaviyo newsletter list. Same answer whether or not they were already
// subscribed, so it can't be used to look up who has signed up.
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const noStore = { 'Cache-Control': 'no-store' }

export async function POST(request) {
  let body
  try { body = await request.json() } catch { return NextResponse.json({ ok: false, error: 'bad_request' }, { status: 400, headers: noStore }) }

  // Honeypot: real visitors never fill this hidden field.
  if (body?.company) return NextResponse.json({ ok: true, code: NEWSLETTER_CODE }, { headers: noStore })

  const email = normalizeEmail(body?.email)
  if (!email) return NextResponse.json({ ok: false, error: 'invalid_email' }, { status: 400, headers: noStore })
  const source = cleanSource(body?.source)

  const supabase = createServerClient()
  const { error: insErr } = await supabase
    .from('newsletter_subscribers')
    .upsert({ email, source, welcome_code: NEWSLETTER_CODE }, { onConflict: 'email', ignoreDuplicates: true })
  if (insErr) {
    console.error('Newsletter signup save failed:', insErr.message)
    return NextResponse.json({ ok: false, error: 'save_failed' }, { status: 500, headers: noStore })
  }

  // Unlock the welcome code for this email (idempotent).
  const { error: wlErr } = await supabase.rpc('add_email_to_promo_whitelist', { p_code: NEWSLETTER_CODE, p_email: email })
  if (wlErr) console.error('NEWS15 whitelist add failed:', wlErr.message)

  // Klaviyo: best effort, recorded on the row.
  try {
    const k = await addToKlaviyoNewsletter(email, { source })
    await supabase.from('newsletter_subscribers')
      .update(k.ok ? { klaviyo_synced_at: new Date().toISOString(), klaviyo_error: null } : { klaviyo_error: k.error })
      .eq('email', email)
  } catch (e) {
    console.error('Klaviyo newsletter add failed:', e?.message || e)
    await supabase.from('newsletter_subscribers').update({ klaviyo_error: String(e?.message || e).slice(0, 300) }).eq('email', email)
  }

  return NextResponse.json({ ok: true, code: wlErr ? null : NEWSLETTER_CODE }, { headers: noStore })
}
