'use client'
// Shown if the whole app crashes. Reports the error and offers a way back.
import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { Sentry.captureException(error) }, [error])
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#F3EDE4', fontFamily: 'Georgia, serif', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div style={{ textAlign: 'center', maxWidth: '420px' }}>
          <h1 style={{ fontWeight: 400, fontSize: '28px', color: '#21201D', marginBottom: '10px' }}>Something went wrong in the kitchen</h1>
          <p style={{ fontFamily: 'Arial, sans-serif', fontSize: '14px', color: '#5A564D', lineHeight: 1.6, marginBottom: '20px' }}>
            We&rsquo;ve been notified and will look into it. Try again, or head back to the recipes.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button onClick={() => reset()} style={{ background: '#5C6B47', color: '#F3EDE4', border: 'none', borderRadius: '8px', padding: '10px 18px', fontSize: '13px', cursor: 'pointer' }}>Try again</button>
            <a href="/recipes" style={{ background: 'white', color: '#5C6B47', border: '0.5px solid #C9C4B8', borderRadius: '8px', padding: '10px 18px', fontSize: '13px', textDecoration: 'none' }}>Recipes</a>
          </div>
        </div>
      </body>
    </html>
  )
}
