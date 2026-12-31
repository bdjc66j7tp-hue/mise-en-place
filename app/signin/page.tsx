'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-browser'
import { detectInAppBrowser, openInChromeHref, type InAppBrowser } from '@/lib/inAppBrowser'

function SignInForm() {
  const searchParams = useSearchParams()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState('')
  const [inApp, setInApp] = useState<InAppBrowser>(null)
  const [linkCopied, setLinkCopied] = useState(false)

  // Inside Instagram, TikTok, Facebook etc. Google sign-in is blocked by Google.
  useEffect(() => { setInApp(detectInAppBrowser(navigator.userAgent)) }, [])

  async function copyPageLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 2500)
    } catch {
      window.prompt('Copy this link and open it in Safari or Chrome:', window.location.href)
    }
  }

  useEffect(() => {
    const prefill = searchParams.get('email')
    if (prefill) setEmail(prefill)
  }, [searchParams])

  async function handleGoogleSignIn() {
    setGoogleLoading(true)
    setError('')
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    })
    if (error) {
      setError(friendlyError(error.message))
      setGoogleLoading(false)
    }
    // If no error, browser is redirecting to Google — no need to reset loading
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSending(true)
    setError('')

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`
      }
    })

    if (error) {
      setError(friendlyError(error.message))
    } else {
      setSent(true)
    }
    setSending(false)
  }

  return (
    <div style={{ minHeight: '100vh', background: '#F3EDE4', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
      <div style={{ background: 'white', borderRadius: '14px', padding: '32px', border: '0.5px solid #E4DACB', maxWidth: '420px', width: '100%' }}>
        <h1 style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '26px', color: '#21201D', fontWeight: '400', marginBottom: '8px', textAlign: 'center' }}>
          Welcome to Mise en Place
        </h1>
        <p style={{ fontSize: '13px', color: '#7A7468', textAlign: 'center', marginBottom: '24px', lineHeight: '1.5' }}>
          Sign in to start saving recipes. No password needed.
        </p>

        {sent ? (
          <div style={{ background: '#F3EDE4', borderRadius: '10px', padding: '20px', textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '16px', color: '#21201D', marginBottom: '6px' }}>Check your email</div>
            <div style={{ fontSize: '12px', color: '#7A7468', lineHeight: '1.5' }}>We sent a sign-in link to <strong>{email}</strong>. Click it to sign in.</div>
          </div>
        ) : (
          <>
            {inApp && (
              <div role="note" style={{ background: '#FFF4D6', border: '1px solid #E2B94B', borderRadius: '10px', padding: '14px 16px', marginBottom: '18px', fontSize: '13px', color: '#5A4310', lineHeight: 1.55, textAlign: 'left' }}>
                <strong>You&rsquo;re browsing inside {inApp.app}.</strong> Google sign-in doesn&rsquo;t work in {inApp.app}&rsquo;s browser, so enter your email below and we&rsquo;ll send you a sign-in link.
                <div style={{ marginTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {inApp.android ? (
                    <a href={openInChromeHref(window.location.href)} style={{ background: '#5C6B47', color: '#F3EDE4', borderRadius: '8px', padding: '7px 12px', fontSize: '12px', fontWeight: 500, textDecoration: 'none' }}>
                      Open in Chrome instead
                    </a>
                  ) : (
                    <span style={{ fontSize: '12px' }}>Prefer Google? Tap <strong>•••</strong> or the share icon and choose <strong>Open in {inApp.ios ? 'Safari' : 'browser'}</strong>.</span>
                  )}
                  <button type="button" onClick={copyPageLink} style={{ background: 'white', color: '#5A4310', border: '1px solid #E2B94B', borderRadius: '8px', padding: '6px 12px', fontSize: '12px', cursor: 'pointer', fontFamily: 'inherit' }}>
                    {linkCopied ? 'Link copied' : 'Copy link'}
                  </button>
                </div>
              </div>
            )}

            {!inApp && (<>
            {/* Google sign-in */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || sending}
              style={{
                width: '100%', background: 'white', color: '#21201D',
                border: '1px solid #E4DACB', borderRadius: '8px',
                padding: '12px', fontSize: '14px', fontWeight: '500',
                cursor: googleLoading ? 'wait' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: '10px', marginBottom: '16px'
              }}
            >
              <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
                <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" fill="#4285F4"/>
                <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z" fill="#34A853"/>
                <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
                <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
              </svg>
              {googleLoading ? 'Connecting...' : 'Continue with Google'}
            </button>

            {/* Divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <div style={{ flex: 1, height: '1px', background: '#E4DACB' }} />
              <span style={{ fontSize: '11px', color: '#7A7468' }}>or</span>
              <div style={{ flex: 1, height: '1px', background: '#E4DACB' }} />
            </div>
            </>)}

            {/* Magic link form */}
            <form onSubmit={handleSubmit}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                disabled={sending || googleLoading}
                style={{ width: '100%', padding: '12px 14px', fontSize: '14px', border: '0.5px solid #E4DACB', borderRadius: '8px', marginBottom: '12px', boxSizing: 'border-box', fontFamily: 'inherit' }}
              />
              <button
                type="submit"
                disabled={sending || googleLoading || !email}
                style={{ width: '100%', background: '#5C6B47', color: '#F3EDE4', border: 'none', borderRadius: '8px', padding: '12px', fontSize: '14px', fontWeight: '500', cursor: sending ? 'wait' : 'pointer' }}
              >
                {sending ? 'Sending...' : 'Send sign-in link'}
              </button>
            </form>

            {error && <div style={{ fontSize: '12px', color: '#B33', marginTop: '12px', textAlign: 'center' }}>{error}</div>}

            <p style={{ fontSize: '11px', color: '#7A7468', marginTop: '16px', textAlign: 'center', lineHeight: 1.6 }}>
              By continuing you agree to our{' '}
              <Link href="/terms" style={{ color: '#5C6B47' }}>terms</Link> and{' '}
              <Link href="/privacy" style={{ color: '#5C6B47' }}>privacy policy</Link>.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

// Turn sign-in errors into plain language for visitors.
function friendlyError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('rate limit') || m.includes('too many')) {
    return "We're sending a lot of sign-in emails right now. Try Continue with Google, or try again in a little while."
  }
  if (m.includes('invalid') && m.includes('email')) return 'That email address doesn\u2019t look right. Please check it and try again.'
  if (m.includes('network') || m.includes('fetch')) return 'Couldn\u2019t reach the server. Check your connection and try again.'
  return 'Something went wrong signing you in. Please try again, or use Continue with Google.'
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#F3EDE4' }} />}>
      <SignInForm />
    </Suspense>
  )
}