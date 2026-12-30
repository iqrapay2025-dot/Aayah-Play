'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { BrandLogo } from '@/components/BrandLogo'
import { ThemeToggle } from '@/components/ThemeToggle'
import { formatRoomCode } from '@/lib/game/session'

type NavbarProps = {
  roomCode?: string
  isHost?: boolean
  inRoom?: boolean
  onLeave?: () => void
}

const NAV_LINKS = [
  { href: '/', label: 'Home', desc: 'Overview & live preview' },
  { href: '/create', label: 'Quizzes', desc: 'Pick quiz mode, topic & rules' },
  { href: '/how-to-play', label: 'How to Play', desc: 'Stages & scoring system' },
  { href: '/sponsor', label: 'Sponsor', desc: 'Partner or support aayahplay' },
  { href: '/join', label: 'Join Room', desc: 'Enter code & pick avatar' },
  { href: '/#pricing', label: 'Pricing', desc: 'Free & upcoming Pro plan' },
  { href: '/#faq', label: 'FAQ', desc: 'Common host & player questions' },
]

export function Navbar({ roomCode, isHost, inRoom, onLeave }: NavbarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmEndOpen, setConfirmEndOpen] = useState(false)
  const [drawerCode, setDrawerCode] = useState('')

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen && !confirmEndOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        setConfirmEndOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [menuOpen, confirmEndOpen])

  const handleDrawerJoin = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = drawerCode.replace(/\D/g, '').slice(0, 6)
    setMenuOpen(false)
    router.push(clean ? `/join?code=${clean}` : '/join')
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-1.5 px-3 sm:h-[72px] sm:gap-3 sm:px-6 lg:px-8">
          {/* Lowercase aayahplay wordmark + calligraphy logo */}
          <Link
            href="/"
            className="inline-flex shrink-0 items-center rounded-md transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] focus-visible:ring-offset-2"
          >
            <BrandLogo size="md" />
          </Link>

          {/* Desktop Center Navigation or Active Room Pill */}
          {!inRoom ? (
            <nav aria-label="Primary" className="hidden items-center md:flex md:gap-4 lg:gap-6">
              {NAV_LINKS.slice(0, 4).map(link => {
                const active = pathname === link.href
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    data-active={active ? 'true' : 'false'}
                    className={`nav-link whitespace-nowrap text-[13px] font-semibold transition-colors lg:text-sm ${
                      active ? 'text-[#196CFF]' : 'text-[#475467] hover:text-[#101828]'
                    }`}
                  >
                    {link.label}
                  </Link>
                )
              })}
              <button
                type="button"
                disabled
                aria-disabled="true"
                title="Ramadan Quiz League — Coming Soon"
                className="ramadan-soon-pill inline-flex cursor-not-allowed items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap opacity-95"
              >
                <span>Ramadan League</span>
                <span className="ramadan-soon-badge rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase">
                  Soon
                </span>
              </button>
              <Link
                href="/#pricing"
                className="nav-link hidden whitespace-nowrap text-sm font-semibold text-[#475467] transition-colors hover:text-[#101828] xl:inline-flex"
              >
                Pricing
              </Link>
              <Link
                href="/#faq"
                className="nav-link hidden whitespace-nowrap text-sm font-semibold text-[#475467] transition-colors hover:text-[#101828] xl:inline-flex"
              >
                FAQ
              </Link>
            </nav>
          ) : (
            <div className="hidden items-center gap-2 rounded-full border border-[#D0D5DD] bg-[#FAF9F6] px-4 py-1.5 md:flex">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#0F9D7A]" />
              <span className="text-sm font-extrabold tracking-wider text-[#101828] tabular-nums">
                {roomCode ? formatRoomCode(roomCode) : '------'}
              </span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#196CFF] uppercase">
                {isHost ? 'Host' : 'Player'}
              </span>
            </div>
          )}

          {/* Right Actions + Theme Toggle + MOBILE-ONLY Hamburger (md:hidden) */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <span className={inRoom ? 'hidden sm:inline-flex' : 'inline-flex'}>
              <ThemeToggle />
            </span>
            {!inRoom ? (
              <>
                <Link
                  href="/join"
                  className="btn-slide rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-[#101828] hover:border-[#196CFF] hover:bg-[#EEF4FF] hover:text-[#196CFF] min-[380px]:px-3 min-[380px]:py-2 md:px-3.5 lg:px-4 lg:text-sm"
                >
                  Join
                </Link>
                <Link
                  href="/create"
                  className="btn-slide hidden rounded-lg bg-[#196CFF] px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-[#155EEF] md:inline-flex lg:px-5 lg:text-sm"
                >
                  Host a Game
                </Link>
              </>
            ) : isHost ? (
              <button
                type="button"
                onClick={() => setConfirmEndOpen(true)}
                className="btn-slide rounded-full border border-[#E85D75]/40 bg-[#FFF1F1] px-2.5 py-1.5 text-[11px] font-extrabold whitespace-nowrap text-[#B42318] transition-colors hover:border-[#E85D75] hover:bg-[#E85D75] hover:text-white sm:px-4 sm:py-2 sm:text-sm"
              >
                <span className="sm:hidden">End Quiz</span>
                <span className="hidden sm:inline">End Quiz Session</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onLeave}
                className="btn-slide rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-[#101828] hover:border-[#FF5A5F] hover:bg-[#FFF1F1] hover:text-[#D92D20] sm:px-4 sm:py-2 sm:text-sm"
              >
                Leave
              </button>
            )}

            {/* Mobile-Only Hamburger Button (strictly hidden on desktop md:hidden) */}
            <button
              type="button"
              onClick={() => setMenuOpen(prev => !prev)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-site-drawer"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white text-[#101828] transition-colors hover:border-[#196CFF] hover:bg-[#EEF4FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] min-[380px]:h-9 min-[380px]:w-9 md:hidden"
            >
              <span className="relative flex h-3.5 w-4 flex-col justify-between" aria-hidden="true">
                <span
                  className={`block h-[2px] w-full rounded-full bg-current transition-transform duration-200 ${
                    menuOpen ? 'translate-y-[6px] rotate-45' : ''
                  }`}
                />
                <span
                  className={`block h-[2px] w-full rounded-full bg-current transition-opacity duration-150 ${
                    menuOpen ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`block h-[2px] w-full rounded-full bg-current transition-transform duration-200 ${
                    menuOpen ? '-translate-y-[6px] -rotate-45' : ''
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile-Only Slide-Over Navigation Drawer */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-200 md:hidden ${
          menuOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden={!menuOpen}
      >
        <div
          className="absolute inset-0 bg-[#101828]/40 backdrop-blur-[2px]"
          onClick={() => setMenuOpen(false)}
        />

        <aside
          id="mobile-site-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className={`absolute top-0 right-0 flex h-full w-[min(86vw,320px)] flex-col bg-white pb-[env(safe-area-inset-bottom,16px)] shadow-2xl transition-transform duration-300 ease-out ${
            menuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-[#E4E7EC] px-5">
            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center"
            >
              <BrandLogo size="md" />
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0D5DD] text-lg font-medium text-[#101828] hover:border-[#196CFF] hover:bg-[#EEF4FF]"
            >
              ×
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5">
            {inRoom && (
              <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#0F9D7A]" />
                  <span className="text-xs font-extrabold tracking-wider text-[#101828] tabular-nums">
                    Room {roomCode ? formatRoomCode(roomCode) : '------'}
                  </span>
                </div>
                <span className="rounded-full bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#196CFF] uppercase">
                  {isHost ? 'Host' : 'Player'}
                </span>
              </div>
            )}

            <div className="mb-5 flex items-center justify-between rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] px-3.5 py-2.5">
              <span className="text-xs font-bold text-[#101828]">Appearance</span>
              <ThemeToggle />
            </div>

            <p className="mb-2.5 text-[11px] font-bold tracking-[0.14em] text-[#667085] uppercase">
              Menu
            </p>
            <nav aria-label="Mobile navigation links" className="space-y-1">
              {NAV_LINKS.map(link => {
                const active = pathname === link.href
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-3 transition-colors ${
                      active
                        ? 'bg-[#EEF4FF] text-[#196CFF]'
                        : 'text-[#101828] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-bold">{link.label}</p>
                      <p className="text-xs text-[#667085]">{link.desc}</p>
                    </div>
                    <span aria-hidden="true" className="text-sm font-semibold text-[#196CFF]">
                      →
                    </span>
                  </Link>
                )
              })}
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="ramadan-soon-pill mt-1 flex w-full cursor-not-allowed items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left opacity-95"
              >
                <div>
                  <p className="text-sm font-bold">Ramadan Quiz League</p>
                  <p className="text-xs opacity-80">Weekly Ramadan live quizzes &amp; prizes — anticipate!</p>
                </div>
                <span className="ramadan-soon-badge shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase">
                  Coming Soon
                </span>
              </button>
            </nav>

            <form
              onSubmit={handleDrawerJoin}
              className="mt-6 rounded-xl border border-[#E4E7EC] bg-[#FAF9F6] p-4"
            >
              <label
                htmlFor="drawer-room-code"
                className="block text-[11px] font-bold tracking-wider text-[#475467] uppercase"
              >
                Joining a live game?
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="drawer-room-code"
                  inputMode="numeric"
                  placeholder="Enter code"
                  value={formatRoomCode(drawerCode)}
                  onChange={e => setDrawerCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="min-w-0 flex-1 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-sm font-bold tracking-[0.12em] text-[#101828] tabular-nums placeholder:font-medium placeholder:tracking-normal placeholder:text-[#98A2B3] focus:border-[#196CFF] focus:outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-[#101828] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#1D2939]"
                >
                  Join
                </button>
              </div>
            </form>
          </div>

          <div className="border-t border-[#E4E7EC] p-5">
            <Link
              href="/create"
              onClick={() => setMenuOpen(false)}
              className="btn-slide flex w-full items-center justify-center gap-2 rounded-xl bg-[#196CFF] px-5 py-3 text-sm font-bold text-white hover:bg-[#155EEF]"
            >
              <span>Host a Game</span>
              <span aria-hidden="true" className="btn-arrow">
                →
              </span>
            </Link>
          </div>
        </aside>
      </div>

      {/* Host End Quiz Session Confirmation Modal */}
      {confirmEndOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-session-modal-title"
          onClick={e => {
            if (e.target === e.currentTarget) setConfirmEndOpen(false)
          }}
        >
          <div className="w-full max-w-sm rounded-3xl border border-[#E4E7EC] bg-white p-6 shadow-[0_28px_70px_-28px_rgba(16,24,40,0.4)] sm:p-7">
            <div className="flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFF1F1] text-[#B42318]">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4" />
                  <path d="M12 16h.01" />
                </svg>
              </span>
              <h2
                id="end-session-modal-title"
                className="text-xl font-extrabold tracking-[-0.025em] text-[#101828]"
              >
                Are you sure?
              </h2>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#475467]">
              Ending this quiz session will close the room for all connected players.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmEndOpen(false)}
                className="rounded-full border border-[#E4E7EC] bg-white px-5 py-2.5 text-sm font-bold text-[#101828] transition-colors hover:border-[#3B66F5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmEndOpen(false)
                  onLeave?.()
                }}
                className="btn-slide rounded-full bg-[#E85D75] px-5 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-[#D92D20]"
              >
                End Quiz Session
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
