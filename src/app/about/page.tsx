import type { Metadata } from 'next'
import Link from 'next/link'
import { Footer } from '@/components/Footer'
import { Navbar } from '@/components/Navbar'

export const metadata: Metadata = {
  title: 'About',
  description:
    'Learn about aayahplay — an interactive multiplayer Surah trivia platform designed for classrooms, study circles, and Muslim families.',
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
              aayahplay brings interactive live trivia to study circles, classrooms, and family gatherings—so learning Surah names, meanings, and context feels engaging, welcoming, and effortless.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-6">
            <h2 className="text-lg font-extrabold text-[#101828]">Built for every room</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              One presenter screen guides the pace while everyone answers on their phone using a 6-digit code or QR. No downloads, no forced sign-ups, and optional Team Mode for larger groups.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-6">
            <h2 className="text-lg font-extrabold text-[#101828]">Learn after every round</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467]">
              Every reveal displays vote distributions alongside concise Surah context—number, revelation type, verse count, and English meaning—so every question reinforces understanding.
            </p>
          </div>
        </div>

        <div className="mt-10 rounded-2xl border border-[#E4E7EC] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-extrabold text-[#101828]">Content review note</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475467]">
            Our built-in 114-Surah index provides structured metadata for quick question generation. Hosts can also author custom clues, edit explanations, or import their own CSV/JSON decks in the{' '}
            <Link href="/create" className="font-bold text-[#196CFF] hover:underline">
              Presentation Builder
            </Link>
            . Please always review custom clues with a knowledgeable teacher before presenting to students.
          </p>
        </div>
      </main>

      <Footer />
    </div>
  )
}
