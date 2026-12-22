'use client'
import { useEffect, useState } from 'react'

const inputClass = 'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'

export default function AffiliateSetupPage() {
  // The token sits after the # so it never reaches server logs or analytics.
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [code, setCode] = useState('')

  useEffect(() => { setToken(window.location.hash.slice(1)) }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setLoading(true)
    try {
      const res = await fetch('/api/affiliate/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json()
      if (!res.ok) setError(data.error || 'Something went wrong. Try again.')
      else setCode(data.code)
    } catch {
      setError('Something went wrong. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-sm">
        <div className="text-center mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-2">Forge Amino</p>
          <h1 className="text-2xl font-bold text-gray-900">{code ? "You're all set" : 'Create your password'}</h1>
          <p className="text-sm text-gray-500 mt-1">
            {code ? <>Sign in with code <strong>{code}</strong> and your new password.</> : 'For your affiliate portal. At least 10 characters.'}
          </p>
        </div>
        {code ? (
          <a href="/affiliates" className="block text-center w-full bg-black text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-gray-800 transition-colors">
            Go to sign in
          </a>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">New password</label>
              <input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)}
                className={inputClass} required minLength={10} maxLength={200} autoComplete="new-password" />
            </div>
            <div>
              <label htmlFor="confirm" className="block text-sm font-medium text-gray-700 mb-1">Confirm password</label>
              <input id="confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
                className={inputClass} required autoComplete="new-password" />
            </div>
            {error && <p role="alert" className="text-sm text-red-500 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
            <button type="submit" disabled={loading}
              className="w-full bg-black text-white rounded-lg py-2.5 text-sm font-semibold hover:bg-gray-800 disabled:opacity-50 transition-colors mt-2">
              {loading ? 'Saving...' : 'Set password'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
