// components/admin/AdminHelpBanner.tsx
// Shown when a site admin is editing a member's recipe or profile for them.
export default function AdminHelpBanner({ what }: { what: string }) {
  return (
    <div role="status" style={{ background: '#FFF4D6', border: '1px solid #E2B94B', borderRadius: '10px', padding: '12px 16px', marginBottom: '20px', fontSize: '13px', color: '#5A4310', lineHeight: 1.5 }}>
      <strong>Admin help mode.</strong> You&rsquo;re editing a member&rsquo;s {what} on their behalf.
      Your changes are saved to their account and recorded in the admin log.
    </div>
  )
}
