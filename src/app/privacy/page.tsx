import type { Metadata } from 'next'
import Link from 'next/link'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'How aayahplay handles room data, player nicknames, local browser storage, and privacy-respecting product analytics.',
  alternates: {
    canonical: '/privacy',
  },
}

export default function PrivacyPage() {
  return (
    <div className="calligraphy-bg flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="border-b border-[#E4E7EC] pb-6">
          <p className="text-xs font-bold tracking-[0.16em] text-[#196CFF] uppercase">
            Legal
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.04em] text-[#101828] sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-[#667085]">
            Last updated: December 2026
          </p>
        </div>

        <div className="mt-8 space-y-8 text-sm leading-relaxed text-[#475467]">
          <section>
            <h2 className="text-lg font-extrabold text-[#101828]">1. No Accounts Required</h2>
            <p className="mt-2">
              Participants can join and play without creating an account or providing an email address, phone number, or password. Players only enter a short display nickname and pick an avatar for their live session.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-[#101828]">2. Temporary Live Game Rooms</h2>
            <p className="mt-2">
              Live room codes, participant nicknames, answers, scores, and reactions are stored temporarily (automatically expiring after 2 hours). We also save your room session token inside your browser&apos;s local/session storage so you can reconnect smoothly if you refresh your phone mid-game.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-[#101828]">3. Saved Decks</h2>
            <p className="mt-2">
              Decks saved in the Presentation Builder are stored for up to 30 days in the configured application store (Upstash Redis in production) so hosts can reload and present them again. Avoid entering sensitive or personal information into quiz slides.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-[#101828]">4. Analytics (PostHog &amp; Vercel Analytics)</h2>
            <p className="mt-2">
              When enabled by the site operator, aayahplay uses PostHog and Vercel Analytics to measure aggregate usage such as page views, room creation counts, question accuracy, and completion rates. We never sell personal data or display third-party advertising trackers.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-extrabold text-[#101828]">5. Questions &amp; Contact</h2>
            <p className="mt-2">
              Message us on{' '}
              <a
                href={`https://wa.me/2348155956187?text=${encodeURIComponent(
                  'Assalaamualaykum Warahamatullah!\nMy name is _______________, i would like to give a feedback regarding aayahplay.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#0F9D7A] hover:underline"
              >
                WhatsApp (+2348155956187)
              </a>
              {' '}or email us at{' '}
              <a
                href="mailto:aayahplay@gmail.com"
                className="font-bold text-[#196CFF] hover:underline"
              >
                aayahplay@gmail.com
              </a>
              , return to the{' '}
              <Link href="/" className="font-bold text-[#196CFF] hover:underline">
                homepage
              </Link>
              , or read{' '}
              <Link href="/about" className="font-bold text-[#196CFF] hover:underline">
                About aayahplay
              </Link>{' '}
              to learn more about the platform.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
