'use client'

import { useState } from 'react'
import Link from 'next/link'
import { rememberPromo } from './useHolidayOffer'

// Email signup for the Research Brief. Used by the popup, the footer and the
// /newsletter pages. On success shows the NEWS15 code and saves it so it
// fills in at checkout.
//   variant: 'dark' (navy/green backgrounds) | 'light'
export const SUBSCRIBED_KEY = 'fa-news-subscribed'

export default function NewsletterSignup({ source = 'other', variant = 'light', compact = false, onDone }) {
  const [email, setEmail] = useState('')
  const [company, setCompany] = useState('') // honeypot
  const [state, setState] = useState({ status: 'idle', code: null, error: '' })
  const dark = variant === 'dark'

  async function submit(e) {
    e.preventDefault()
    if (state.status === 'sending') return
    setState({ status: 'sending', code: null, error: '' })
    try {
      const r = await fetch('/api/newsletter/subscribe', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
        body: JSON.stringify({ email, source, company }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.ok) {
        setState({ status: 'error', code: null, error: j.error === 'invalid_email' ? 'Please enter a valid email address.' : 'Something went wrong. Please try again.' })
        return
      }
      try { localStorage.setItem(SUBSCRIBED_KEY, String(Date.now())) } catch {}
      if (j.code) rememberPromo(j.code)
      setState({ status: 'done', code: j.code, error: '' })
      onDone?.(j.code)
    } catch {
      setState({ status: 'error', code: null, error: 'Something went wrong. Please try again.' })
    }
  }

  if (state.status === 'done') {
    return (
      <div className={dark ? 'text-white' : 'text-[#0d1b2a]'} aria-live="polite">
        <p className="font-bold">You&apos;re on the list.</p>
        {state.code ? (
          <>
            <p className={`text-sm mt-1 ${dark ? 'text-white/80' : 'text-gray-600'}`}>Your one-time 15% code:</p>
            <p className={`inline-block mt-2 font-black tracking-[0.2em] text-lg px-4 py-1.5 rounded border-2 border-dashed ${dark ? 'border-white/60' : 'border-[#2196f3] text-[#2196f3]'}`}>{state.code}</p>
            <p className={`text-xs mt-2 leading-relaxed ${dark ? 'text-white/70' : 'text-gray-500'}`}>
              It&apos;s saved and fills in at checkout. It works once, with this email.
              New customer? Your first order already gets 15% off automatically, so the code stays ready for your next one.
            </p>
          </>
        ) : (
          <p className={`text-sm mt-1 ${dark ? 'text-white/80' : 'text-gray-600'}`}>
            Your 15% code didn&apos;t load just now. <Link href="/contact" className="underline">Contact us</Link> and we&apos;ll add it to your email.
          </p>
        )}
        <Link href="/newsletter" className={`inline-block mt-3 text-sm font-bold underline underline-offset-2 ${dark ? 'text-white' : 'text-[#2196f3]'}`}>
          Read this week&apos;s issue →
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <div className={`flex ${compact ? 'flex-col sm:flex-row' : 'flex-col sm:flex-row'} gap-2`}>
        <label htmlFor={`news-email-${source}`} className="sr-only">Email address</label>
        <input
          id={`news-email-${source}`}
          type="email" inputMode="email" autoComplete="email" required
          value={email} onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
          className={`flex-1 min-w-0 px-4 py-3 rounded-lg text-sm focus:outline-none focus:ring-2 ${dark
            ? 'bg-white/10 border border-white/30 text-white placeholder-white/50 focus:ring-white/60'
            : 'bg-white border-2 border-gray-200 text-[#0d1b2a] focus:border-[#2196f3] focus:ring-transparent'}`}
        />
        <input type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" value={company} onChange={e => setCompany(e.target.value)}
          className="absolute -left-[9999px] w-px h-px opacity-0" name="company" />
        <button type="submit" disabled={state.status === 'sending'}
          className={`px-5 py-3 rounded-lg text-sm font-bold tracking-wider uppercase whitespace-nowrap transition-colors disabled:opacity-60 ${dark
            ? 'bg-white text-[#0d1b2a] hover:bg-gray-100'
            : 'bg-[#2196f3] text-white hover:bg-[#1976d2]'}`}>
          {state.status === 'sending' ? 'Signing up…' : 'Get my 15% code'}
        </button>
      </div>
      {state.error && <p className={`text-xs mt-2 ${dark ? 'text-red-200' : 'text-red-500'}`} aria-live="polite">{state.error}</p>}
      <p className={`text-[11px] mt-2 leading-relaxed ${dark ? 'text-white/60' : 'text-gray-400'}`}>
        Weekly research breakdowns, free. 15% off one order, one use per email; doesn&apos;t combine with other code discounts. Unsubscribe anytime.
      </p>
    </form>
  )
}
