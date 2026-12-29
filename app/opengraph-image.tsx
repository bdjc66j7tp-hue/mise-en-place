// The default link-preview image (Instagram, iMessage, Facebook, Slack...)
// for pages that don't have a recipe photo of their own.
import { ImageResponse } from 'next/og'

export const alt = 'Mise en Place — your recipes, saved and credited'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '80px',
          background: '#27500A',
          color: '#EAF3DE',
        }}
      >
        <div style={{ fontSize: 34, color: '#97C459', letterSpacing: 6, textTransform: 'uppercase' }}>
          Everything in its place
        </div>
        <div style={{ fontSize: 110, fontStyle: 'italic', marginTop: 16, color: '#C0DD97' }}>Mise en Place</div>
        <div style={{ fontSize: 40, marginTop: 28, maxWidth: 950, lineHeight: 1.3 }}>
          Save recipes from Instagram, TikTok and any website — always credited to the cook who made them.
        </div>
      </div>
    ),
    size
  )
}
