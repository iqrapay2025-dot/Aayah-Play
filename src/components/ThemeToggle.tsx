'use client'

import { useEffect, useState } from 'react'
import { FlatClueIcon } from '@/components/FlatIcons'

const STORAGE_KEY = 'aayahplay_color_mode'

export function ThemeToggle() {
  const [dark, setDark] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const sync = () => setDark(document.documentElement.classList.contains('dark'))
    sync()
    setMounted(true)
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
    return () => observer.disconnect()
  }, [])

  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light')
    } catch {
      // Ignore storage access errors
    }
  }

  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={dark}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D0D5DD] bg-white text-[#101828] transition-colors hover:border-[#196CFF] hover:bg-[#EEF4FF] hover:text-[#196CFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] min-[380px]:h-9 min-[380px]:w-9"
    >
      <FlatClueIcon clue={mounted && dark ? 'sun' : 'moon'} className="h-4.5 w-4.5" />
    </button>
  )
}
