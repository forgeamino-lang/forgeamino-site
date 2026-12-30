// Seasonal site theme (decoration only, no discount), stored in site_config
// under the key `site_theme` as JSON:
//   { "theme": "first-light",               (required; one of SITE_THEMES)
//     "starts_at": "2026-12-01T14:30:00Z",  (optional)
//     "ends_at":   "2027-01-01T05:59:59Z",  (optional; theme comes down after this)
//     "active": true }                      (optional; false switches it off)
// Separate from offer_slide, so a sale code can run with or without a theme.
// Anything malformed, switched off, not started or expired returns null.
export const SITE_THEMES = new Set(['christmas', 'first-light'])

export function parseSiteTheme(raw, now = new Date()) {
  if (!raw) return null
  let o = raw
  if (typeof raw === 'string') {
    try { o = JSON.parse(raw) } catch { return null }
  }
  if (!o || typeof o !== 'object') return null
  if (o.active === false || o.active === 'false') return null
  if (!SITE_THEMES.has(o.theme)) return null
  const t = now.getTime()
  if (o.starts_at) { const s = new Date(o.starts_at).getTime(); if (Number.isFinite(s) && t < s) return null }
  if (o.ends_at) { const e = new Date(o.ends_at).getTime(); if (Number.isFinite(e) && t >= e) return null }
  return o.theme
}
