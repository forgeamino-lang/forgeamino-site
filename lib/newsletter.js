// Newsletter ("Research Brief") signups.
//
// A signup:
//   1. is saved to Supabase newsletter_subscribers (one row per email),
//   2. adds the email to the NEWS15 welcome code's whitelist, so the code
//      works once, for that email only (orders API + checkout preview),
//   3. adds the profile to the Klaviyo newsletter list.
// Steps 2 and 3 never block the signup; failures are logged on the row.

export const NEWSLETTER_CODE = 'NEWS15'
export const NEWSLETTER_PCT = 0.15
// Klaviyo list "Newsletter — Research Brief (website signups)"
export const KLAVIYO_NEWSLETTER_LIST_ID = 'RC7Jzu'

const SOURCES = new Set(['popup', 'footer', 'newsletter_page', 'issue'])

export function normalizeEmail(raw) {
  const e = String(raw || '').trim().toLowerCase()
  if (e.length < 6 || e.length > 254) return null
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return null
  return e
}

export function cleanSource(raw) {
  const s = String(raw || '').trim()
  return SOURCES.has(s) ? s : 'other'
}

const API = 'https://a.klaviyo.com/api'
const REVISION = '2024-10-15'

// Upserts the profile (with signup properties) and adds it to the newsletter
// list. Adding to a list doesn't override an unsubscribe or suppression.
export async function addToKlaviyoNewsletter(email, { source, env = process.env, fetchImpl = fetch } = {}) {
  const key = env.KLAVIYO_PRIVATE_API_KEY
  if (!key) return { ok: false, error: 'no api key' }
  const headers = {
    Authorization: `Klaviyo-API-Key ${key}`,
    revision: REVISION,
    accept: 'application/vnd.api+json',
    'content-type': 'application/vnd.api+json',
  }
  const imp = await fetchImpl(`${API}/profile-import`, {
    method: 'POST', headers,
    body: JSON.stringify({
      data: {
        type: 'profile',
        attributes: {
          email,
          properties: {
            newsletter_subscriber: true,
            newsletter_signup_source: source || 'other',
            newsletter_signup_at: new Date().toISOString(),
            newsletter_welcome_code: NEWSLETTER_CODE,
          },
        },
      },
    }),
  })
  const json = await imp.json().catch(() => ({}))
  const profileId = json?.data?.id
  if (!profileId) return { ok: false, error: `profile-import ${imp.status}` }
  const rel = await fetchImpl(`${API}/lists/${KLAVIYO_NEWSLETTER_LIST_ID}/relationships/profiles`, {
    method: 'POST', headers,
    body: JSON.stringify({ data: [{ type: 'profile', id: profileId }] }),
  })
  if (!rel.ok && rel.status !== 204) return { ok: false, error: `list add ${rel.status}`, profileId }
  return { ok: true, profileId }
}
