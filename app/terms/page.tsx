// app/terms/page.tsx
//
// DRAFT written for Steve to review, ideally with a lawyer, before it goes live.
import Link from 'next/link'
import type { Metadata } from 'next'
import LegalPage, { SUPPORT_EMAIL, linkStyle } from '@/components/LegalPage'

export const metadata: Metadata = {
  title: 'Terms of use',
  description: 'The rules for using Mise en Place, including how we credit recipe creators and how to ask for a recipe to be removed.',
}

const email = <a href={`mailto:${SUPPORT_EMAIL}`} style={linkStyle}>{SUPPORT_EMAIL}</a>

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms of use"
      updated="January 2027"
      intro={
        <>
          These terms apply when you use miseenplacerecipes.com. By creating an account or using the site, you agree to them.
          Please also read our <Link href="/privacy" style={linkStyle}>privacy policy</Link>.
        </>
      }
      sections={[
        {
          heading: 'Credit belongs to the creator',
          body: (
            <>
              Mise en Place exists to help people save and cook recipes they love, and to send cooks back to the people who made them.
              Every recipe imported from a website or social post keeps a visible link to the original, and that link can&rsquo;t be removed.
              We don&rsquo;t claim ownership of other people&rsquo;s recipes, photos or videos.
            </>
          ),
        },
        {
          heading: 'Your account',
          body: (
            <>
              You need to be at least 13 to use Mise en Place. You&rsquo;re responsible for what happens under your account, so keep your sign-in secure.
              We may suspend or close accounts that break these terms.
            </>
          ),
        },
        {
          heading: 'What you add',
          body: (
            <>
              You keep ownership of the recipes, photos and comments you create. By making something public, you give us permission to show it on the site and in
              previews of the site (for example when a recipe link is shared), and to make the formatting changes needed to display it.
              Only add content you have the right to share. When you import someone else&rsquo;s recipe, keep it for your own cooking or share it with the credit link intact.
            </>
          ),
        },
        {
          heading: 'Community rules',
          body: (
            <ul style={{ margin: 0, paddingLeft: '18px' }}>
              <li>Be kind. No harassment, hate, threats or personal attacks.</li>
              <li>No spam, scams, or advertising disguised as recipes or comments.</li>
              <li>Don&rsquo;t post anything illegal, sexually explicit, or anyone&rsquo;s private information.</li>
              <li>Don&rsquo;t try to break, overload or scrape the site, or get around usage limits.</li>
            </ul>
          ),
        },
        {
          heading: 'Creators: asking for removal',
          body: (
            <>
              If you created a recipe, photo or post shown on Mise en Place and want it taken down or changed, email {email} with the page link and the original.
              We aim to act within a few business days, and we&rsquo;ll remove copyrighted content when we receive a valid notice.
            </>
          ),
        },
        {
          heading: 'AI-generated content',
          body: (
            <>
              Recipe formatting, tags, techniques, nutrition estimates and meal plans are produced with the help of AI and may contain mistakes.
              Always check ingredients, quantities, cooking temperatures and allergens yourself, especially if you or someone you&rsquo;re cooking for has a food allergy or dietary need.
              Nutrition figures are estimates, not medical or dietary advice.
            </>
          ),
        },
        {
          heading: 'Free features, limits and changes',
          body: (
            <>
              Mise en Place is currently free during beta. To keep the site running for everyone, some features (such as recipe import and the meal planner) have daily limits.
              We may change, add or remove features, and if we introduce paid plans we&rsquo;ll explain the price before you&rsquo;re charged anything.
            </>
          ),
        },
        {
          heading: 'No warranty',
          body: (
            <>
              The site is provided &ldquo;as is&rdquo; during beta. We work hard to keep it running and your recipes safe, but we can&rsquo;t promise it will always be available or error-free.
              To the extent the law allows, we aren&rsquo;t liable for indirect or consequential losses arising from your use of the site.
            </>
          ),
        },
        {
          heading: 'Law and contact',
          body: (
            <>
              These terms are governed by the laws of British Columbia and the federal laws of Canada that apply there. If we update them we&rsquo;ll change the date at the top
              and let members know about significant changes. Questions? Email {email}.
            </>
          ),
        },
      ]}
    />
  )
}
