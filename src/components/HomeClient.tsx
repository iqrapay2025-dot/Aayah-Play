'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { FlatClueIcon } from '@/components/FlatIcons'
import { Footer } from '@/components/Footer'
import { MentimeterHeroShowcase } from '@/components/MentimeterHeroShowcase'
import { Navbar } from '@/components/Navbar'
import { PartnersMarquee } from '@/components/PartnersMarquee'
import { RevealOnScroll } from '@/components/RevealOnScroll'
import { readRecentQuestionKeys, recordRecentQuestionKeys } from '@/lib/game/history'
import {
  LastActiveRoom,
  clearSession,
  formatRoomCode,
  readLastActiveRoom,
  readSession,
  writeSession,
} from '@/lib/game/session'

const TEMPLATES = [
  {
    title: 'Multi-Icon Combos',
    meta: '8 questions · 20s · Speed scoring',
    desc: 'Combine sequences of 3 story icons to guess the exact Surah from its key themes.',
    accent: 'bg-[#196CFF]',
    badge: 'bg-[#EEF4FF] text-[#196CFF]',
    tag: 'Popular',
    mode: 'multi-icon',
    count: 8,
    settings: { seconds: 20 as const, speedScoring: true, showLeaderboard: true },
  },
  {
    title: 'Ayah & Audio Challenge',
    meta: '8 questions · 30s · Fixed pts',
    desc: 'Read Arabic & English Ayah clues or listen to recitations and identify the Surah.',
    accent: 'bg-[#0F9D7A]',
    badge: 'bg-[#D1FAE5] text-[#047857]',
    tag: 'Audio + Text',
    mode: 'ayah-clue',
    count: 8,
    settings: { seconds: 30 as const, speedScoring: false, showLeaderboard: true },
  },
  {
    title: 'Makki vs. Madani Blitz',
    meta: '10 questions · 15s · Speed scoring',
    desc: 'High-energy 2-button speed rounds testing Surah revelation classification.',
    accent: 'bg-[#FF5A5F]',
    badge: 'bg-[#FFE4DE] text-[#D92D20]',
    tag: 'Fast Blitz',
    mode: 'makki-madani',
    count: 10,
    settings: { seconds: 15 as const, speedScoring: true, showLeaderboard: true },
  },
  {
    title: 'All 14 Quiz Modes Mixed',
    meta: '10 questions · 20s · Full mix',
    desc: 'Experience every format in one live session: Quran Surahs, Recitation, Type Answer, Sahih Hadith, Sahabah & General Quiz.',
    accent: 'bg-[#F5A623]',
    badge: 'bg-[#FEF3C7] text-[#92400E]',
    tag: 'Full Variety',
    mode: 'mixed',
    count: 10,
    settings: { seconds: 20 as const, speedScoring: true, showLeaderboard: true },
  },
]

const FAQS = [
  {
    q: 'Do players need an account or app to join?',
    a: 'No. Players open the join link, scan the host QR code, or enter the 6-digit room code in any mobile or desktop browser.',
  },
  {
    q: 'Can the host customize the timer, topic, and scoring mode?',
    a: 'Yes. Directly inside the waiting room (including after Play Again), hosts can change the Quiz Mode, Topic/Scope, Question Count (1–50), Match Format (Open, 1v1, 2v2, 3v3, 4v4), timer (10s, 15s, 20s, or 30s), and speed vs. fixed scoring.',
  },
  {
    q: 'Can the host also play, and how does Room Chat work?',
    a: 'Yes. Click Join as Player in the waiting room to compete in 1v1, 2v2, or Open sessions — the server automatically hides the answer key while you play. Room Chat stays open only in the waiting room and after the game so nobody can spoil live answers.',
  },
  {
    q: 'How do live reactions work during a game?',
    a: 'Players and hosts can send flat icon reactions (Like, Love, Applause, Streak, Wow) inside the waiting room and answer reveal stages. Reactions float across every connected screen in real time.',
  },
  {
    q: 'What happens if everyone answers or some players are inactive?',
    a: 'When everyone answers, the round moves immediately to Answer Reveal. Once 80% of players answer, a 10-second grace timer closes the round automatically — then auto-flow moves smoothly from Reveal to Leaderboard and into the next question (with host Pause/Resume).',
  },
  {
    q: 'Can I present on a projector or TV with keyboard shortcuts?',
    a: 'Yes. Hosts can toggle fullscreen mode directly from the top bar and press Enter to advance from the waiting room through each reveal and leaderboard slide.',
  },
]

export function HomeClient() {
  const router = useRouter()
  const [joinCode, setJoinCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [resumeRoom, setResumeRoom] = useState<LastActiveRoom | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const legacy = params.get('code')?.replace(/\D/g, '').slice(0, 6)
    if (legacy) {
      router.replace(`/join?code=${legacy}`)
      return
    }

    const last = readLastActiveRoom()
    if (last) {
      fetch(`/api/game?code=${last.code}&meta=1`, { cache: 'no-store' })
        .then(async res => {
          if (res.status === 404 || res.status === 410) {
            clearSession(last.code)
            return
          }
          if (!res.ok) return
          const meta = (await res.json()) as { phase?: string }
          if (meta.phase === 'finished') {
            clearSession(last.code)
            return
          }
          setResumeRoom(last)
        })
        .catch(() => {})
    }
  }, [router])

  const hostGame = async (preset?: {
    title?: string
    mode?: string
    count?: number
    seconds: 15 | 20 | 30
    speedScoring: boolean
    showLeaderboard: boolean
  }) => {
    if (busy) return
    setBusy(true)
    setErr('')
    try {
      let generatedQuestions: unknown[] | undefined
      let generatedKeys: string[] = []
      if (preset?.mode) {
        const gRes = await fetch('/api/questions/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            count: preset.count ?? 10,
            category: 'all',
            mode: preset.mode,
            excludeKeys: readRecentQuestionKeys(),
          }),
        })
        if (gRes.ok) {
          const gData = await gRes.json().catch(() => ({}))
          if (Array.isArray(gData.questions)) {
            generatedQuestions = gData.questions
          }
          if (Array.isArray(gData.questionKeys)) {
            generatedKeys = gData.questionKeys
          }
        }
      }

      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          ...(preset?.title ? { title: preset.title } : {}),
          ...(generatedQuestions ? { questions: generatedQuestions } : {}),
          ...(preset
            ? {
                settings: {
                  seconds: preset.seconds,
                  speedScoring: preset.speedScoring,
                  showLeaderboard: preset.showLeaderboard,
                },
              }
            : {}),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErr(data.error ?? 'Could not create a room.')
        return
      }
      if (generatedKeys.length > 0) {
        recordRecentQuestionKeys(generatedKeys)
      }
      writeSession(data.code, { host: data.host })
      router.push(`/play/${data.code}`)
    } catch {
      setErr('Network error. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const handleUtilityJoin = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = joinCode.replace(/\D/g, '').slice(0, 6)
    if (clean.length === 6) {
      const existing = readSession(clean)
      if (existing && (existing.id || existing.host)) {
        router.push(`/play/${clean}`)
        return
      }
    }
    router.push(clean ? `/join?code=${clean}` : '/join')
  }

  return (
    <div className="calligraphy-bg flex min-h-screen flex-col bg-[#FAF9F6] text-[#101828]">
      <Navbar />

      {/* Mentimeter-Style Top Quick-Join Strip */}
      <div className="border-b border-[#E4E7EC] bg-[#FAF9F6]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2.5 px-4 py-2.5 sm:flex-row sm:px-6 lg:px-8">
          <p className="text-center text-xs font-semibold text-[#475467] sm:text-left sm:text-[13px]">
            Joining a live game? Enter your 6-digit code to jump right in.
          </p>
          <form onSubmit={handleUtilityJoin} className="flex w-full items-center gap-2 sm:w-auto">
            <label htmlFor="quick-join-code" className="sr-only">
              6-digit game code
            </label>
            <input
              id="quick-join-code"
              inputMode="numeric"
              autoComplete="off"
              placeholder="482 910"
              value={formatRoomCode(joinCode)}
              onChange={e => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="min-w-0 flex-1 rounded-full border border-[#D0D5DD] bg-white px-4 py-2 text-xs font-bold tracking-[0.16em] text-[#101828] tabular-nums placeholder:font-medium placeholder:tracking-normal placeholder:text-[#98A2B3] focus:border-[#196CFF] focus:outline-none sm:w-36"
            />
            <button
              type="submit"
              className="btn-slide shrink-0 rounded-full bg-[#1D2939] px-5 py-2 text-xs font-bold text-white hover:bg-[#101828]"
            >
              Join
            </button>
          </form>
        </div>
      </div>

      <main className="flex-1">
        {/* 1. Asymmetric Mentimeter Editorial Collage Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-20 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy Column */}
            <div className="lg:col-span-6">
              <h1
                className="menti-hero-rise text-[1.95rem] leading-[1.06] font-extrabold tracking-[-0.04em] text-[#101828] min-[380px]:text-[2.3rem] sm:text-[3.4rem] lg:text-[3.75rem]"
                style={{ '--hero-delay': '0ms' } as React.CSSProperties}
              >
                Listen, learn, and play.{' '}
                <span className="text-[#196CFF]">Together.</span>
              </h1>

              <p
                className="menti-hero-rise mt-5 max-w-lg text-base leading-relaxed text-[#475467] sm:text-lg"
                style={{ '--hero-delay': '70ms' } as React.CSSProperties}
              >
                Get every participant answering from their phone in seconds. Launch live waiting rooms, customize timers and scoring, share reactions, and climb the animated leaderboard.
              </p>

              <div
                className="menti-hero-rise mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
                style={{ '--hero-delay': '140ms' } as React.CSSProperties}
              >
                {resumeRoom && (
                  <Link
                    href={`/play/${resumeRoom.code}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#6EE7B7] bg-[#D1FAE5] px-4 py-2 text-xs font-extrabold text-[#065F46] transition-colors hover:bg-[#A7F3D0] sm:w-auto"
                  >
                    <span className="menti-pulse-dot h-2 w-2 rounded-full bg-[#0F9D7A] text-[#0F9D7A]" />
                    <span>
                      Game in progress · Resume Room {formatRoomCode(resumeRoom.code)}
                      {resumeRoom.name ? ` (${resumeRoom.name})` : ''} →
                    </span>
                  </Link>
                )}
                <Link
                  href="/create"
                  className="btn-slide flex w-full items-center justify-center gap-2 rounded-full bg-[#196CFF] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#155EEF] active:scale-[0.98] sm:w-auto sm:text-[15px]"
                >
                  <span>Host a Game</span>
                  <span aria-hidden="true" className="btn-arrow">
                    →
                  </span>
                </Link>
                <Link
                  href="/join"
                  className="btn-slide flex w-full items-center justify-center rounded-full border border-[#D0D5DD] bg-white px-6 py-3.5 text-sm font-bold text-[#101828] hover:border-[#196CFF] hover:bg-[#EEF4FF] hover:text-[#196CFF] active:scale-[0.98] sm:w-auto sm:text-[15px]"
                >
                  Join with Code
                </Link>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="ramadan-soon-pill inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-full border px-5 py-3.5 text-sm font-bold sm:w-auto"
                >
                  <span>Ramadan Quiz League</span>
                  <span className="ramadan-soon-badge rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase">
                    Coming Soon
                  </span>
                </button>
              </div>

              {err && (
                <p role="alert" className="mt-3 text-sm font-semibold text-[#D92D20]">
                  {err}
                </p>
              )}

              <div
                className="menti-hero-rise mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#667085]"
                style={{ '--hero-delay': '210ms' } as React.CSSProperties}
              >
                <span>Up to 1,000 players</span>
                <span className="h-1 w-1 rounded-full bg-[#D0D5DD]" />
                <span>No app required</span>
                <span className="h-1 w-1 rounded-full bg-[#D0D5DD]" />
                <span>Free to host</span>
              </div>
            </div>

            {/* Right Verified Muslim Editorial Photo + Flat Overlapping Result Card */}
            <div
              className="menti-hero-rise relative lg:col-span-6"
              style={{ '--hero-delay': '140ms' } as React.CSSProperties}
            >
              <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-[#F4F1EA]">
                <img
                  src="/images/hero-group.jpg"
                  alt="Four smiling Muslim friends wearing modest attire and hijabs playing a live trivia quiz together around a sunlit wooden table"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                />
              </div>

              {/* Clean Flat Overlapping Poll Card */}
              <div className="menti-float-gentle mt-3 rounded-xl border border-[#D0D5DD] bg-white p-4 shadow-[0_18px_40px_-24px_rgba(16,24,40,0.28)] lg:absolute lg:-bottom-6 lg:-left-6 lg:mt-0 lg:w-64">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5 text-[#0F9D7A] uppercase">
                    <span className="menti-pulse-dot h-2 w-2 rounded-full bg-[#0F9D7A] text-[#0F9D7A]" />
                    <span>Live Result</span>
                  </span>
                  <span className="text-[#667085] tabular-nums">18 votes</span>
                </div>
                <p className="mt-1 flex items-center gap-2 text-sm font-extrabold text-[#101828]">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#D1FAE5] text-[#0F9D7A]">
                    <FlatClueIcon clue="ant" className="h-4 w-4" />
                  </span>
                  <span>An-Naml</span>
                </p>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F4F1EA]">
                  <div
                    className="menti-hbar-grow h-full w-[78%] rounded-full bg-[#0F9D7A]"
                    style={{ '--bar-delay': '350ms' } as React.CSSProperties}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold text-[#475467]">
                  <span>78% answered right</span>
                  <span className="font-bold text-[#196CFF] tabular-nums">+940 pts</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 1b. Auto-Moving Partners Marquee */}
        <PartnersMarquee />

        {/* 2. Interactive 4-Stage Presenter Studio */}
        <section className="warm-dots border-y border-[#E4E7EC] py-14 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-[0.14em] text-[#196CFF] uppercase">
                Interactive Preview
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
                Every stage of a live quiz, built in
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475467] sm:text-base">
                Click through the four live stages below and tap a reaction to preview how every participant experiences a session.
              </p>
            </div>

            <RevealOnScroll className="mt-9 sm:mt-11">
              <MentimeterHeroShowcase />
            </RevealOnScroll>
          </div>
        </section>

        {/* 3. Ready-to-Play Templates / Decks Gallery */}
        <section id="templates" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold tracking-[0.14em] text-[#FF5A5F] uppercase">
                Quiz Formats
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
                Start with a ready-made preset
              </h2>
            </div>
            <Link
              href="/how-to-play"
              className="group inline-flex items-center gap-1.5 text-sm font-bold text-[#196CFF] hover:text-[#155EEF]"
            >
              <span>See scoring rules</span>
              <span aria-hidden="true" className="btn-arrow">
                →
              </span>
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TEMPLATES.map((tpl, idx) => (
              <RevealOnScroll key={tpl.title} delayMs={idx * 70} className="flex">
                <article className="card-hover flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white">
                  <div className={`h-2 w-full ${tpl.accent}`} />
                  <div className="flex flex-1 flex-col p-5">
                    <span className={`w-fit rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tpl.badge}`}>
                      {tpl.tag}
                    </span>
                    <h3 className="mt-3 text-lg font-extrabold tracking-[-0.02em] text-[#101828]">
                      {tpl.title}
                    </h3>
                    <p className="mt-1 text-xs font-semibold text-[#667085]">{tpl.meta}</p>
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[#475467]">
                      {tpl.desc}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        hostGame({
                          title: tpl.title,
                          mode: tpl.mode,
                          count: tpl.count,
                          ...tpl.settings,
                        })
                      }
                      disabled={busy}
                      className="btn-slide mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-2.5 text-xs font-bold text-[#101828] hover:border-[#196CFF] hover:bg-[#EEF4FF] hover:text-[#196CFF] disabled:opacity-60"
                    >
                      <span>Host Preset</span>
                      <span aria-hidden="true" className="btn-arrow">
                        →
                      </span>
                    </button>
                  </div>
                </article>
              </RevealOnScroll>
            ))}
          </div>
        </section>

        {/* 4. Audience Use-Case Splits with Real Editorial Photography */}
        <section className="border-y border-[#E4E7EC] bg-[#FAF9F6] py-14 sm:py-20">
          <div className="mx-auto max-w-6xl space-y-14 px-4 sm:space-y-20 sm:px-6 lg:px-8">
            {/* Classroom Split */}
            <RevealOnScroll>
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white lg:col-span-6">
                  <img
                    src="/images/classroom-session.jpg"
                    alt="Muslim instructor in hijab leading a live study circle quiz with smiling students holding smartphones in a bright sunlit classroom"
                    className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                  />
                </div>
              <div className="lg:col-span-6">
                <span className="inline-flex rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#047857]">
                  Education &amp; Study Circles
                </span>
                <h2 className="mt-4 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
                  Keep every student actively involved
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#475467] sm:text-base">
                  Switch between speed scoring for energizing reviews or fixed 1,000-point rounds when you want thoughtful accuracy without rushing learners.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm font-medium text-[#344054]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#0F9D7A]" />
                    <span>Instant QR code joining gets the whole room ready in seconds.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#196CFF]" />
                    <span>Vote distribution bars highlight common mix-ups immediately.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F5A623]" />
                    <span>Fullscreen presenter mode and Enter-key progression keep focus on the room.</span>
                  </li>
                </ul>
              </div>
              </div>
            </RevealOnScroll>

            {/* Family Night Split */}
            <RevealOnScroll>
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="order-2 lg:order-1 lg:col-span-6">
                <span className="inline-flex rounded-full bg-[#FFE4DE] px-3 py-1 text-xs font-bold text-[#D92D20]">
                  Family Nights &amp; Gatherings
                </span>
                <h2 className="mt-4 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
                  Friendly competition across every age group
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#475467] sm:text-base">
                  From kids to grandparents, everyone chooses their own flat geometric avatar, sends live reactions between questions, and watches the leaderboard shift after every round.
                </p>
                <ul className="mt-5 space-y-2.5 text-sm font-medium text-[#344054]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#FF5A5F]" />
                    <span>Live floating emoji reactions keep the living room energized.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F5A623]" />
                    <span>Customizable 10s, 15s, 20s, and 30s round timers fit any group pace.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#196CFF]" />
                    <span>Clean top-three podium and full rankings wrap up every game.</span>
                  </li>
                </ul>
              </div>
              <div className="order-1 overflow-hidden rounded-2xl border border-[#E4E7EC] bg-white lg:order-2 lg:col-span-6">
                <img
                  src="/images/family-night.jpg"
                  alt="Smiling multigenerational Muslim family with women and girls in hijabs playing a live trivia game together on smartphones in a sunlit living room"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                />
              </div>
            </div>
            </RevealOnScroll>
          </div>
        </section>

        {/* 5. Interactive FAQ Accordion */}
        <section id="faq" className="mx-auto max-w-4xl scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold tracking-[0.14em] text-[#196CFF] uppercase">
              FAQ
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
              Frequently asked questions
            </h2>
          </div>

          <RevealOnScroll>
            <div className="mt-9 divide-y divide-[#E4E7EC] rounded-2xl border border-[#E4E7EC] bg-white">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#FAF9F6] sm:px-6 sm:py-5"
                  >
                    <span className="text-sm font-bold text-[#101828] sm:text-base">
                      {item.q}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D0D5DD] text-base font-medium text-[#196CFF] transition-transform duration-200 ${
                        isOpen ? 'rotate-45 border-[#196CFF] bg-[#EEF4FF]' : ''
                      }`}
                    >
                      +
                    </span>
                  </button>
                  <div
                    className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                      isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-5 pb-4 text-sm leading-relaxed text-[#475467] sm:px-6 sm:pb-5">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
          </RevealOnScroll>
        </section>

        {/* 5.5 Free & Pro Plans */}
        <section id="pricing" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-extrabold tracking-[0.16em] text-[#196CFF] uppercase">
              Plans &amp; Pricing
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-[#101828] sm:text-4xl">
              All features are free right now
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#475467] sm:text-base">
              Host unlimited live Quran, Hadith, Sahabah &amp; General quizzes for classrooms, study circles, and families at zero cost. Pro tools for large organizations are coming soon.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Free Plan */}
            <RevealOnScroll className="flex">
            <div className="card-hover flex flex-1 flex-col justify-between rounded-2xl border-2 border-[#196CFF] bg-white p-6 shadow-[0_20px_50px_-34px_rgba(25,108,255,0.28)] sm:p-8">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-extrabold text-[#101828]">Free</h3>
                  <span className="rounded-full bg-[#D1FAE5] px-3 py-1 text-xs font-bold text-[#047857]">
                    All Features Free Now
                  </span>
                </div>
                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold tracking-tight text-[#101828]">$0</span>
                  <span className="text-sm font-semibold text-[#667085]">/ forever</span>
                </p>
                <p className="mt-2 text-sm text-[#475467]">
                  Everything you need to run engaging live Quran, Hadith, Sahabah &amp; General Knowledge sessions today.
                </p>

                <ul className="mt-6 space-y-2.5 text-sm font-medium text-[#344054]">
                  {[
                    'All 14 verified quiz modes (Quran, Sahih Hadith, Sahabah & General Quiz)',
                    '1v1, 2v2, 3v3, 4v4 & Open rooms (up to 1,000 players) — Host can also play',
                    'Custom teams (2–12), custom questions (1–50) & live lobby mode switching',
                    'Fast preloaded audio, spelling-flexible Type Answer & 80% auto-flow timer',
                    'Lobby & post-game Room Chat, Mentimote remote & fullscreen presenter mode',
                    'Full leaderboard (all players), shareable PNG Result Cards & CSV export',
                  ].map(item => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D1FAE5] text-[11px] font-extrabold text-[#047857]">
                        ✓
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/create"
                className="btn-slide mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-[#196CFF] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#155EEF]"
              >
                <span>Start Hosting Free</span>
                <span aria-hidden="true" className="btn-arrow">→</span>
              </Link>
            </div>
            </RevealOnScroll>

            {/* Pro Plan (Coming Soon) */}
            <RevealOnScroll delayMs={90} className="flex">
            <div className="card-hover flex flex-1 flex-col justify-between rounded-2xl border border-[#E4E7EC] bg-[#FAF9F6] p-6 sm:p-8">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-extrabold text-[#101828]">Pro</h3>
                  <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92400E]">
                    Coming Soon
                  </span>
                </div>
                <p className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold tracking-tight text-[#101828]">Soon</span>
                  <span className="text-sm font-semibold text-[#667085]">· schools &amp; masjids</span>
                </p>
                <p className="mt-2 text-sm text-[#475467]">
                  All features are currently free — Pro will add extra scale and organization tools soon.
                </p>

                <ul className="mt-6 space-y-2.5 text-sm font-medium text-[#475467]">
                  {[
                    'Custom private quiz builder & CSV/JSON deck uploads',
                    '1,000+ players per live room for conferences & events',
                    'Custom masjid or school branding, colors & logo',
                    'Persistent class folders & cross-session progress analytics',
                    'Dedicated tournament brackets & multi-round leagues',
                    'Priority support for educators and event hosts',
                  ].map(item => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[11px] font-extrabold text-[#92400E]">
                        +
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 flex w-full items-center justify-center rounded-xl border border-[#D0D5DD] bg-white px-6 py-3.5 text-sm font-bold text-[#667085]">
                Coming Soon — Everything Is Free Today
              </div>
            </div>
            </RevealOnScroll>
          </div>
        </section>

        {/* 6. Vibrant Bottom CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
          <RevealOnScroll>
          <div className="overflow-hidden rounded-2xl bg-[#101828]">
            <div className="flex h-1 w-full">
              <div className="flex-1 bg-[#3B66F5]" />
              <div className="flex-1 bg-[#E85D75]" />
              <div className="flex-1 bg-[#00A88F]" />
              <div className="flex-1 bg-[#F4A62A]" />
            </div>
            <div className="flex flex-col items-center justify-between gap-6 px-6 py-10 text-center sm:px-12 sm:py-14 md:flex-row md:text-left">
              <div className="max-w-xl">
                <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl">
                  Ready to host your first room?
                </h2>
                <p className="mt-2 text-sm font-medium text-[#D0D5DD] sm:text-base">
                  Generate a 6-digit code and QR waiting room in one click. No account required.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link
                  href="/create"
                  className="btn-slide rounded-full bg-[#196CFF] px-7 py-3.5 text-center text-sm font-bold text-white hover:bg-[#155EEF]"
                >
                  Host a Game
                </Link>
                <Link
                  href="/join"
                  className="btn-slide rounded-full border border-white/30 bg-white/10 px-7 py-3.5 text-center text-sm font-bold text-white hover:bg-white/20"
                >
                  Join Room
                </Link>
              </div>
            </div>
          </div>
          </RevealOnScroll>
        </section>
      </main>

      <Footer />
    </div>
  )
}
