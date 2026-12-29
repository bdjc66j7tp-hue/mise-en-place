'use client'
// components/ShareButtons.tsx — Share and Print buttons on a recipe page.
import { useState } from 'react'

const buttonStyle: React.CSSProperties = {
  background: '#5C6B47',
  color: '#F3EDE4',
  padding: '8px 14px',
  borderRadius: '8px',
  fontSize: '12px',
  fontWeight: 500,
  border: '0.5px solid #4A5639',
  cursor: 'pointer',
  fontFamily: 'inherit',
}

export default function ShareButtons({ title, creditName }: { title: string; creditName?: string | null }) {
  const [copied, setCopied] = useState(false)

  async function share() {
    const url = window.location.href
    const text = creditName ? `${title} — original recipe by ${creditName}` : title
    // Phones: open the system share sheet (Messages, WhatsApp, Instagram...).
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url })
        return
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return // they closed the sheet
      }
    }
    // Desktop: copy the link instead.
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link:', url)
    }
  }

  return (
    <>
      <button type="button" onClick={share} style={buttonStyle} aria-label="Share this recipe">
        {copied ? 'Link copied' : 'Share'}
      </button>
      <button type="button" onClick={() => window.print()} style={buttonStyle} aria-label="Print this recipe">
        Print
      </button>
    </>
  )
}
