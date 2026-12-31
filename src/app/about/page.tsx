import type { Metadata } from 'next'
import Link from 'next/link'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'

export const metadata: Metadata = {
  title: 'About',
  description:
    'Learn about aayahplay — an interactive multiplayer Quran, Hadith, Sahabah, and General Quiz platform built for classrooms, study circles, and Muslim families.',
  alternates: {
    canonical: '/about',
  },
}

export default function AboutPage() {
  return (
    <div className="calligraphy-bg flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="overflow-hidden rounded-2xl bg-[#101828]">
          <div className="flex h-1.5 w-full">
            <div className="flex-1 bg-[#196CFF]" />
            <div className="flex-1 bg-[#FF5A5F]" />
            <div className="flex-1 bg-[#0F9D7A]" />
            <div className="flex-1 bg-[#F5A623]" />
          </div>
          <div className="px-6 py-12 sm:px-10">
            <p className="text-xs font-bold tracking-[0.16em] text-[#93C5FD] uppercase">
              About aayahplay
            </p>
            <h1 className="mt-2.5 text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">
              Making Quran learning lively and shared.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#D0D5DD] sm:text-base">
              aayahplay brings interactive live quizzes to study circles, classrooms, and family gatherings—covering all 114 Surahs, Sahih Hadith with Bukhari &amp; Muslim evidence, Companions (RA), and General Knowledge.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-6">
            <h2 className="text-lg font-extrabold text-[#101828]">Built for every room</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              One presenter screen guides the pace while everyone answers on their phone using a 6-digit code or QR. Play Open rooms (up to 1,000), 1v1/2v2/3v3/4v4 duels, let the host join as a player with zero spoilers, and chat in the lobby and post-game screen.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-6">
            <h2 className="text-lg font-extrabold text-[#101828]">Learn after every round</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Every reveal displays vote distributions alongside Surah context or Sahih Hadith citations—plus shareable PNG Result Cards and missed-verse recaps at the end of every session.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-[#101828]">Content review note</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Questions draw from our verified 114-Surah index, live Uthmani Arabic / Sahih International verses via alquran.cloud (cached for speed), authentic Sahih al-Bukhari &amp; Sahih Muslim Hadith citations, Companions (RA) Seerah bank, and General Quiz topics (Math, English &amp; 2026 Current Affairs). Explore every format inside the{' '}
              <Link href="/create" className="font-bold text-[#196CFF] hover:underline">
                Quiz Configurator
              </Link>
              . If you spot any typo or verse nuance, please let us know right away.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
            <h2 className="text-xl font-extrabold text-[#101828]">Contact &amp; Feedback</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Teachers, masjid organizers, and families: reach out to report a question issue, suggest a new quiz mode, or inquire about the upcoming Pro plan.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <a
                href={`https://wa.me/2348155956187?text=${encodeURIComponent(
                  'Assalaamualaykum Warahamatullah!\nMy name is _______________, i would like to give a feedback regarding aayahplay.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-slide inline-flex items-center rounded-full bg-[#0F9D7A] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0D8A6B]"
              >
                WhatsApp: +2348155956187
              </a>
              <a
                href="mailto:aayahplay@gmail.com"
                className="btn-slide inline-flex items-center rounded-full border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-2.5 text-sm font-bold text-[#101828] hover:border-[#196CFF] hover:text-[#196CFF]"
              >
                Email: aayahplay@gmail.com
              </a>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
