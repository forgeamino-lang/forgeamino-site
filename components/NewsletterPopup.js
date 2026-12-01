'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import NewsletterSignup, { SUBSCRIBED_KEY } from './NewsletterSignup'

// Newsletter signup popup. Appears once the 21+ age gate is passed, after
// 15 seconds on the site or a 40% scroll (whichever comes first). Never on
// checkout, cart, account, admin or affiliate pages, or on /newsletter (which
// has its own form). Closing it hides it for 14 days; signing up hides it for good.
// Preview it any time with ?newsletter=1.

const DISMISSED_KEY = 'fa-news-dismissed'
const HIDE_DAYS = 14
const SKIP = ['/checkout', '/cart', '/account', '/admin', '/affiliates', '/order', '/newsletter']

function ls(key) { try { return localStorage.getItem(key) } catch { return null } }

export default function NewsletterPopup() {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const dialogRef = useRef(null)

  useEffect(() => {
    const path = window.location.pathname
    const force = new URLSearchParams(window.location.search).get('newsletter') === '1'
    if (!force) {
      if (SKIP.some(p => path === p || path.startsWith(p + '/'))) return
      if (ls(SUBSCRIBED_KEY)) return
      const d = Number(ls(DISMISSED_KEY) || 0)
      if (d && Date.now() - d < HIDE_DAYS * 864e5) return
    }
    let shown = false
    let timer = null
    const show = () => {
      if (shown) return
      // Age gate still up: try again in a couple of seconds.
      if (ls('fa-age-verified') !== 'true') { clearTimeout(timer); timer = setTimeout(show, 2000); return }
      shown = true
      setOpen(true)
      cleanup()
    }
    const onScroll = () => {
      const h = document.documentElement
      if ((h.scrollTop + window.innerHeight) / h.scrollHeight >= 0.4) show()
    }
    timer = setTimeout(show, force ? 300 : 15000)
    window.addEventListener('scroll', onScroll, { passive: true })
    function cleanup() {
      clearTimeout(timer)
      window.removeEventListener('scroll', onScroll)
    }
    return cleanup
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = e => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    dialogRef.current?.querySelector('input[type=email]')?.focus()
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function close() {
    if (!done) { try { localStorage.setItem(DISMISSED_KEY, String(Date.now())) } catch {} }
    setOpen(false)
  }

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4" role="presentation">
      <button aria-label="Close" className="absolute inset-0 bg-black/50 cursor-default" onClick={close} tabIndex={-1} />
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="news-popup-title"
        className="news-popup relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div className="news-popup-head relative bg-[#0d1b2a] text-white px-6 pt-6 pb-5">
          <button onClick={close} aria-label="Close" className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10">
            <X size={18} />
          </button>
          <p className="text-[11px] font-bold tracking-[0.25em] uppercase text-[#4fc3f7] news-popup-eyebrow">Forge Amino · Research Brief</p>
          <h2 id="news-popup-title" className="text-2xl font-black leading-tight mt-2 pr-8">Get 15% off one order</h2>
          <p className="text-sm text-white/80 mt-2 leading-relaxed">
            Join the free weekly Research Brief: one compound per issue, the published studies behind it, and the COAs.
          </p>
        </div>
        <div className="px-6 py-5">
          <NewsletterSignup source="popup" onDone={() => setDone(true)} />
        </div>
      </div>
    </div>
  )
}
