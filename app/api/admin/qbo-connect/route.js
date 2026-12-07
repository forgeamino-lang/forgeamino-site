import { NextResponse } from 'next/server'
import { requireAdmin } from '../../../../lib/adminAuth'
import { getAuthUrl } from '../../../../lib/quickbooks'

// Starts the QuickBooks OAuth flow: sends the admin to Intuit's consent
// screen, where they pick the company to connect. Intuit then redirects to
// /api/auth/quickbooks/callback, which saves the new refresh token to
// Supabase and shows the company's realm ID for QBO_REALM_ID in Vercel.
//
// GET /api/admin/qbo-connect?key=<ADMIN_PASSWORD>
// (or Authorization: Bearer <ADMIN_PASSWORD>)
export const dynamic = 'force-dynamic'

export async function GET(request) {
  const unauthorized = requireAdmin(request)
  if (unauthorized) return unauthorized

  if (!process.env.QBO_CLIENT_ID || !process.env.QBO_REDIRECT_URI) {
    return NextResponse.json(
      { error: 'QBO_CLIENT_ID or QBO_REDIRECT_URI is not set in Vercel env' },
      { status: 500 }
    )
  }

  return NextResponse.redirect(getAuthUrl(), 302)
}
