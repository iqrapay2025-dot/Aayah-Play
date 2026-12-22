'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ThemeToggle } from '@/components/ThemeToggle'
import { formatRoomCode, writeSession } from '@/lib/game/session'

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
  { href: '/join', label: 'Join Room', desc: 'Enter code & pick avatar' },
  { href: '/#pricing', label: 'Pricing', desc: 'Free & upcoming Pro plan' },
  { href: '/#faq', label: 'FAQ', desc: 'Common host & player questions' },
]

export function Navbar({ roomCode, isHost, inRoom, onLeave }: NavbarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [drawerCode, setDrawerCode] = useState('')

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  const handleHost = async () => {
    if (creating) return
    setCreating(true)
    try {
      const res = await fetch('/api/game', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create' }),
      })
      if (!res.ok) return
      const d = (await res.json()) as { code: string; host: string }
      writeSession(d.code, { host: d.host })
      setMenuOpen(false)
      router.push(`/play/${d.code}`)
    } finally {
      setCreating(false)
    }
  }

  const handleDrawerJoin = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = drawerCode.replace(/\D/g, '').slice(0, 6)
    setMenuOpen(false)
    router.push(clean ? `/join?code=${clean}` : '/join')
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E4E7EC] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-[72px] sm:px-6 lg:px-8">
          {/* Lowercase aayahplay wordmark */}
          <Link
            href="/"
            className="inline-flex shrink-0 items-baseline rounded-md text-[22px] font-extrabold tracking-[-0.045em] text-[#101828] transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] focus-visible:ring-offset-2 sm:text-[24px]"
          >
            <span>aayah</span>
            <span className="text-[#196CFF]">play</span>
          </Link>

          {/* Desktop Center Navigation or Active Room Pill */}
          {!inRoom ? (
            <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
              {NAV_LINKS.slice(0, 4).map(link => {
                const active = pathname === link.href
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    data-active={active ? 'true' : 'false'}
                    className={`nav-link text-sm font-semibold whitespace-nowrap transition-colors ${
                      active ? 'text-[#196CFF]' : 'text-[#475467] hover:text-[#101828]'
                    }`}
                  >
                    {link.label}
                  </Link>
                )
              })}
              <Link
                href="/#pricing"
                className="nav-link text-sm font-semibold whitespace-nowrap text-[#475467] transition-colors hover:text-[#101828]"
              >
                Pricing
              </Link>
              <Link
                href="/#faq"
                className="nav-link text-sm font-semibold whitespace-nowrap text-[#475467] transition-colors hover:text-[#101828]"
              >
                FAQ
              </Link>
            </nav>
          ) : (
            <div className="flex items-center gap-1.5 rounded-full border border-[#D0D5DD] bg-[#FAF9F6] px-2.5 py-1 sm:gap-2 sm:px-4 sm:py-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0F9D7A]" />
              <span className="text-xs font-extrabold tracking-wider text-[#101828] tabular-nums sm:text-sm">
                {roomCode ? formatRoomCode(roomCode) : '------'}
              </span>
              <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#196CFF] uppercase sm:px-2">
                {isHost ? 'Host' : 'Player'}
              </span>
            </div>
          )}

          {/* Right Actions + Theme Toggle + MOBILE-ONLY Hamburger (md:hidden) */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <ThemeToggle />
            {!inRoom ? (
              <>
                <Link
                  href="/join"
                  className="btn-slide rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-[#101828] hover:border-[#196CFF] hover:bg-[#EEF4FF] hover:text-[#196CFF] sm:px-4 sm:text-sm"
                >
                  Join
                </Link>
                <Link
                  href="/create"
                  className="btn-slide hidden rounded-lg bg-[#196CFF] px-4 py-2 text-sm font-semibold whitespace-nowrap text-white hover:bg-[#155EEF] md:inline-flex md:px-5"
                >
                  Host a Game
                </Link>
              </>
            ) : (
              <button
                type="button"
                onClick={onLeave}
                className="btn-slide rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-[#101828] hover:border-[#FF5A5F] hover:bg-[#FFF1F1] hover:text-[#D92D20] sm:px-4 sm:py-2 sm:text-sm"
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
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white text-[#101828] transition-colors hover:border-[#196CFF] hover:bg-[#EEF4FF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] md:hidden"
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
          className={`absolute top-0 right-0 flex h-full w-[86%] max-w-xs flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
            menuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-[#E4E7EC] px-5">
            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className="text-[20px] font-extrabold tracking-[-0.045em] text-[#101828]"
            >
              aayah<span className="text-[#196CFF]">play</span>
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
    </>
  )
}
