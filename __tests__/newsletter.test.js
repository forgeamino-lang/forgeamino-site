import { describe, it, expect, vi } from 'vitest'
import { normalizeEmail, cleanSource, addToKlaviyoNewsletter, KLAVIYO_NEWSLETTER_LIST_ID } from '../lib/newsletter'
import { ISSUES } from '../lib/newsletterIssues'
import { getProductBySlug } from '../lib/products'

describe('newsletter helpers', () => {
  it('normalizes and validates emails', () => {
    expect(normalizeEmail('  Sean@Example.COM ')).toBe('sean@example.com')
    expect(normalizeEmail('nope')).toBeNull()
    expect(normalizeEmail('a@b')).toBeNull()
    expect(normalizeEmail('')).toBeNull()
  })
  it('limits sources', () => {
    expect(cleanSource('popup')).toBe('popup')
    expect(cleanSource('<script>')).toBe('other')
  })
  it('skips Klaviyo without a key', async () => {
    expect(await addToKlaviyoNewsletter('a@b.co', { env: {} })).toEqual({ ok: false, error: 'no api key' })
  })
  it('imports the profile then adds it to the newsletter list', async () => {
    const calls = []
    const fetchImpl = vi.fn(async (url, opts) => {
      calls.push([url, JSON.parse(opts.body)])
      if (url.endsWith('/profile-import')) return { ok: true, status: 200, json: async () => ({ data: { id: 'P1' } }) }
      return { ok: true, status: 204, json: async () => ({}) }
    })
    const r = await addToKlaviyoNewsletter('a@b.co', { source: 'popup', env: { KLAVIYO_PRIVATE_API_KEY: 'k' }, fetchImpl })
    expect(r).toEqual({ ok: true, profileId: 'P1' })
    expect(calls[0][1].data.attributes.properties.newsletter_signup_source).toBe('popup')
    expect(calls[1][0]).toContain(`/lists/${KLAVIYO_NEWSLETTER_LIST_ID}/relationships/profiles`)
  })
})

describe('newsletter issues', () => {
  it('every issue links real, public, in-stock products', () => {
    for (const issue of ISSUES) {
      for (const slug of [issue.product, ...issue.related.map(r => r.slug)]) {
        const p = getProductBySlug(slug)
        expect(p, slug).toBeTruthy()
        expect(p.hidden, slug).toBeFalsy()
      }
    }
  })
  it('slugs are unique', () => {
    expect(new Set(ISSUES.map(i => i.slug)).size).toBe(ISSUES.length)
  })
})
