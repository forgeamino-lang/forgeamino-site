import { describe, it, expect } from 'vitest'
import { parseSiteTheme } from '../lib/siteTheme'

const cfg = { theme: 'christmas', starts_at: '2026-12-01T14:30:00Z', ends_at: '2027-01-01T05:59:59Z' }

describe('parseSiteTheme', () => {
  it('is on inside the window', () => {
    expect(parseSiteTheme(JSON.stringify(cfg), new Date('2026-12-15T12:00:00Z'))).toBe('christmas')
  })
  it('is off before starts_at and from ends_at on', () => {
    expect(parseSiteTheme(cfg, new Date('2026-12-01T14:29:59Z'))).toBeNull()
    expect(parseSiteTheme(cfg, new Date('2027-01-01T05:59:58Z'))).toBe('christmas')
    expect(parseSiteTheme(cfg, new Date('2027-01-01T05:59:59Z'))).toBeNull()
  })
  it('supports the New Year first-light theme', () => {
    const ny = { theme: 'first-light', ends_at: '2027-02-01T05:59:59Z' }
    expect(parseSiteTheme(ny, new Date('2027-01-15T12:00:00Z'))).toBe('first-light')
    expect(parseSiteTheme(ny, new Date('2027-02-01T05:59:59Z'))).toBeNull()
  })
  it('respects active=false, unknown themes and bad JSON', () => {
    expect(parseSiteTheme({ ...cfg, active: false }, new Date('2026-12-15T12:00:00Z'))).toBeNull()
    expect(parseSiteTheme({ theme: 'easter' })).toBeNull()
    expect(parseSiteTheme('{not json')).toBeNull()
    expect(parseSiteTheme(null)).toBeNull()
  })
})
