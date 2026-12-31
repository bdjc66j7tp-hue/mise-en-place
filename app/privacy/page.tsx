// app/privacy/page.tsx
//
// Published Dec 30, 2026. A lawyer review is still recommended.
// Keep it true: if a new service is added (analytics, email provider, error
// monitoring), add it to "Services that help run the site" below.
import Link from 'next/link'
import type { Metadata } from 'next'
import LegalPage, { SUPPORT_EMAIL, linkStyle } from '@/components/LegalPage'

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What Mise en Place collects, why, who helps us run the site, and how to see or delete your information.',
}

const email = <a href={`mailto:${SUPPORT_EMAIL}`} style={linkStyle}>{SUPPORT_EMAIL}</a>

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy policy"
      updated="December 30, 2026"
      intro={
        <>
          Mise en Place (&ldquo;we&rdquo;, &ldquo;us&rdquo;) is a recipe site run from Vancouver, British Columbia, Canada.
          This policy explains what we collect when you use miseenplacerecipes.com, why, and the choices you have.
          The short version: we collect what we need to run your account and your cookbook, we don&rsquo;t sell your
          information, and you can ask us to delete it at any time.
        </>
      }
      sections={[
        {
          heading: 'What we collect',
          body: (
            <ul style={{ margin: 0, paddingLeft: '18px' }}>
              <li><strong>Your account.</strong> Your email address. If you sign in with another account (such as an email or social login), that service also shares your name and profile photo with us. We never see your password for that account.</li>
              <li><strong>What you add.</strong> Recipes you import or write, photos you upload, the links you import from, comments, favourites, and your profile details (display name, bio, banner and profile photos, and whether your profile is public).</li>
              <li><strong>Waitlist and email sign-ups.</strong> If you join a waitlist or mailing list, the email address you give us.</li>
              <li><strong>Usage of paid features.</strong> A simple count of how often your account uses recipe import and the meal planner, so we can apply fair daily limits.</li>
              <li><strong>Visit statistics.</strong> Anonymous information about visits so we can see how the site is used: pages viewed, time on site, the website you came from, device type, and approximate location (country, region and city, worked out from your connection). We keep a random visit id in your browser to count returning visitors. We don&rsquo;t store your name, email or IP address with these statistics, and if your browser&rsquo;s &ldquo;Do Not Track&rdquo; setting is on, we don&rsquo;t count your visits.</li>
              <li><strong>Technical logs.</strong> Our hosting providers keep standard server logs (such as IP address and time of request) for security and troubleshooting.</li>
            </ul>
          ),
        },
        {
          heading: 'How we use it',
          body: (
            <ul style={{ margin: 0, paddingLeft: '18px' }}>
              <li>To run your account and show you your recipes, favourites and profile.</li>
              <li>To show public recipes, profiles and comments to other visitors, always with a credit link to the original creator.</li>
              <li>To turn a link, pasted text or photo into a formatted recipe, and to build meal plans when you ask.</li>
              <li>To send you emails you&rsquo;ve asked for (such as sign-in links, waitlist updates or a newsletter you joined). Every marketing email has an unsubscribe link.</li>
              <li>To keep the site safe, prevent abuse, and understand which features people use so we can improve them.</li>
              <li>To help you with your account. Our site administrators can see member accounts and, when you ask for help or to keep the community safe, can make changes such as fixing a recipe, changing what&rsquo;s public, or removing a comment. These changes are recorded.</li>
            </ul>
          ),
        },
        {
          heading: 'What is public',
          body: (
            <>
              Recipes you mark public, your public profile (if you choose to make it public), and comments you post can be seen by anyone.
              Private and draft recipes are visible only to you. Your favourites and your email address are never shown to other members.
            </>
          ),
        },
        {
          heading: 'Services that help run the site',
          body: (
            <>
              We don&rsquo;t sell or rent your information. Like most websites, we use a small number of trusted service providers to run Mise en Place,
              and they receive only what they need to do their job:
              <ul style={{ margin: '8px 0 0', paddingLeft: '18px' }}>
                <li><strong>Hosting and storage</strong>: to run the website and keep your account and recipes safe.</li>
                <li><strong>Sign-in</strong>: to let you sign in securely, including with an account you already have.</li>
                <li><strong>Recipe tools</strong>: to read a recipe from a link, text or photo you give us, and to suggest meal plans. These receive the recipe or request you submit, not your account details.</li>
                <li><strong>Music</strong>: the song picks on recipe pages are played by an embedded music player.</li>
                <li><strong>Error reporting</strong>: when something on the site breaks, a technical report (the page, browser type and what went wrong) is sent so we can fix it. It doesn&rsquo;t include your name, email or IP address.</li>
              </ul>
              <p style={{ marginTop: '8px', marginBottom: 0 }}>
                These providers are bound to use your information only to provide their service to us. Some of them store data outside Canada,
                including in the United States. We may also disclose information if the law requires it.
                If you&rsquo;d like the names of our providers, email {email} and we&rsquo;ll tell you.
              </p>
            </>
          ),
        },
        {
          heading: 'Cookies and browser storage',
          body: (
            <>
              We use cookies that are needed to keep you signed in, and we keep a random visit id in your browser&rsquo;s storage for the anonymous visit statistics described above.
              We don&rsquo;t use advertising cookies or tracking from other companies.
              Embedded content, such as the music player on recipe pages, may set its own cookies under that provider&rsquo;s policy.
            </>
          ),
        },
        {
          heading: 'How long we keep it',
          body: (
            <>
              We keep your account information and the recipes you add for as long as your account is open. Usage counts are kept for a short period for limits and abuse prevention.
              If you delete your account, we delete your personal information and private recipes within 30 days, except where we need to keep something for legal reasons.
            </>
          ),
        },
        {
          heading: 'Your choices and rights',
          body: (
            <>
              You can edit or delete your recipes and profile at any time. You can also ask us for a copy of your information, ask us to correct it, or ask us to delete your account,
              by emailing {email}. We&rsquo;ll respond within 30 days. If you&rsquo;re not satisfied with our answer, you can contact the
              Office of the Information and Privacy Commissioner for British Columbia or the Office of the Privacy Commissioner of Canada.
            </>
          ),
        },
        {
          heading: 'Children',
          body: <>Mise en Place is not meant for children under 13, and we don&rsquo;t knowingly collect information from them. If you believe a child has signed up, email {email} and we&rsquo;ll remove the account.</>,
        },
        {
          heading: 'Changes and contact',
          body: (
            <>
              If we change this policy we&rsquo;ll update the date at the top, and for significant changes we&rsquo;ll let members know by email or on the site.
              Questions? Email {email}. See also our <Link href="/terms" style={linkStyle}>terms of use</Link>.
            </>
          ),
        },
      ]}
    />
  )
}
