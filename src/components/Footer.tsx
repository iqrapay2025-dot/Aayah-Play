'use client'

import Link from 'next/link'
import { BrandLogo } from '@/components/BrandLogo'

export function Footer() {
  return (
    <footer className="border-t border-[#E4E7EC] bg-[#FAF9F6]">
      {/* Thin Multi-Color Brand Strip */}
      <div className="flex h-1 w-full">
        <div className="flex-1 bg-[#196CFF]" />
        <div className="flex-1 bg-[#FF5A5F]" />
        <div className="flex-1 bg-[#0F9D7A]" />
        <div className="flex-1 bg-[#F5A623]" />
      </div>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link
              href="/"
              className="inline-flex items-center"
            >
              <BrandLogo size="md" />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#475467]">
              Interactive multiplayer Quran, Hadith, Sahabah &amp; General Quiz platform for classrooms, study circles, and family nights. Live waiting rooms, room chat, and full animated leaderboards.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
            <div>
              <h3 className="text-xs font-bold tracking-wider text-[#101828] uppercase">
                Product
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm font-medium text-[#475467]">
                <li>
                  <Link href="/" className="transition-colors hover:text-[#196CFF]">
                    Overview
                  </Link>
                </li>
                <li>
                  <Link href="/create" className="transition-colors hover:text-[#196CFF]">
                    Host a Quiz
                  </Link>
                </li>
                <li>
                  <Link href="/how-to-play" className="transition-colors hover:text-[#196CFF]">
                    How to Play
                  </Link>
                </li>
                <li>
                  <Link href="/join" className="transition-colors hover:text-[#196CFF]">
                    Join Room
                  </Link>
                </li>
                <li>
                  <span
                    aria-disabled="true"
                    className="inline-flex cursor-not-allowed items-center gap-1.5 text-[#667085]"
                  >
                    <span>Ramadan Quiz League</span>
                    <span className="ramadan-soon-badge rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase">
                      Soon
                    </span>
                  </span>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold tracking-wider text-[#101828] uppercase">
                Resources
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm font-medium text-[#475467]">
                <li>
                  <Link href="/#templates" className="transition-colors hover:text-[#196CFF]">
                    Quiz Decks
                  </Link>
                </li>
                <li>
                  <Link href="/#pricing" className="transition-colors hover:text-[#196CFF]">
                    Pricing
                  </Link>
                </li>
                <li>
                  <Link href="/#faq" className="transition-colors hover:text-[#196CFF]">
                    FAQ
                  </Link>
                </li>
                <li>
                  <Link href="/how-to-play#scoring" className="transition-colors hover:text-[#196CFF]">
                    Scoring Guide
                  </Link>
                </li>
                <li>
                  <Link href="/sponsor" className="transition-colors hover:text-[#196CFF]">
                    Sponsor &amp; Support
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="transition-colors hover:text-[#196CFF]">
                    About
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="transition-colors hover:text-[#196CFF]">
                    Privacy
                  </Link>
                </li>
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <h3 className="text-xs font-bold tracking-wider text-[#101828] uppercase">
                Sessions
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#475467]">
                Up to 1,000 players per room. Free to host with no downloads required.
              </p>
              <a
                href="mailto:aayahplay@gmail.com"
                className="mt-3 inline-block text-sm font-semibold text-[#196CFF] hover:underline"
              >
                aayahplay@gmail.com
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-[#E4E7EC] pt-6 text-xs font-medium text-[#667085] sm:flex-row">
          <p>© {new Date().getFullYear()} aayahplay. All rights reserved.</p>
          <p>
            Built by{' '}
            <a
              href="https://myportfolio-rose-pi-89.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#196CFF] underline-offset-4 hover:underline"
            >
              Ibn Salman
            </a>
          </p>
        </div>
      </div>
    </footer>
  )
}
