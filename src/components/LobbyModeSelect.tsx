'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { GeneratorMode } from '@/lib/game/surahs'

export type LobbyModeGroup = 'All' | 'Quran' | 'Islamic' | 'General'

export type LobbyModeOption = {
  value: GeneratorMode
  label: string
  group: LobbyModeGroup
}

const GROUP_BADGE_LIGHT: Record<LobbyModeGroup, string> = {
  All: 'bg-[#EEF4FF] text-[#175CD3] border-[#D1E0FF]',
  Quran: 'bg-[#ECFDF3] text-[#067647] border-[#ABEFC6]',
  Islamic: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  General: 'bg-[#EEF2FF] text-[#4338CA] border-[#C7D2FE]',
}

const GROUP_BADGE_DARK: Record<LobbyModeGroup, string> = {
  All: 'bg-[#196CFF]/20 text-[#93C5FD] border-[#196CFF]/40',
  Quran: 'bg-[#0F9D7A]/20 text-[#6EE7B7] border-[#0F9D7A]/40',
  Islamic: 'bg-[#F5A623]/20 text-[#FCD34D] border-[#F5A623]/40',
  General: 'bg-[#6366F1]/20 text-[#C7D2FE] border-[#6366F1]/40',
}

export function LobbyModeSelect({
  id,
  value,
  options,
  onChange,
  disabled = false,
  isDark = false,
}: {
  id?: string
  value: GeneratorMode
  options: LobbyModeOption[]
  onChange: (value: GeneratorMode) => void
  disabled?: boolean
  isDark?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(() =>
    Math.max(0, options.findIndex(o => o.value === value))
  )

  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const listRef = useRef<HTMLUListElement | null>(null)
  const optionRefs = useRef<(HTMLLIElement | null)[]>([])
  const listboxId = useId()

  const selected = options.find(o => o.value === value) ?? options[0]
  const badges = isDark ? GROUP_BADGE_DARK : GROUP_BADGE_LIGHT

  useEffect(() => {
    if (!open) return
    const selectedIdx = options.findIndex(o => o.value === value)
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0)
  }, [open, value, options])

  useEffect(() => {
    if (!open) return
    const el = optionRefs.current[activeIndex]
    el?.scrollIntoView({ block: 'nearest' })
  }, [open, activeIndex])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  const commitSelection = (nextVal: GeneratorMode) => {
    setOpen(false)
    if (nextVal !== value) onChange(nextVal)
    requestAnimationFrame(() => triggerRef.current?.focus())
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        setOpen(true)
      }
      return
    }

    if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
      return
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex(prev => (prev + 1) % options.length)
      return
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(prev => (prev - 1 + options.length) % options.length)
      return
    }

    if (e.key === 'Home') {
      e.preventDefault()
      setActiveIndex(0)
      return
    }

    if (e.key === 'End') {
      e.preventDefault()
      setActiveIndex(options.length - 1)
      return
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const opt = options[activeIndex]
      if (opt) commitSelection(opt.value)
    }
  }

  return (
    <div ref={containerRef} className="relative w-full shrink-0 sm:w-64">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => !disabled && setOpen(prev => !prev)}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors focus:border-[#0F9D7A] focus:outline-none focus:ring-2 focus:ring-[#0F9D7A]/20 disabled:cursor-not-allowed disabled:opacity-60 ${
          isDark
            ? 'border-white/15 bg-white/10 text-white hover:border-white/30'
            : 'border-[#D0D5DD] bg-white text-[#101828] hover:border-[#98A2B3]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{selected?.label ?? 'Select mode'}</span>
          {selected && (
            <span
              className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badges[selected.group]}`}
            >
              {selected.group}
            </span>
          )}
        </span>
        <svg
          className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          } ${isDark ? 'text-white/70' : 'text-[#667085]'}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          tabIndex={-1}
          aria-activedescendant={`${listboxId}-opt-${activeIndex}`}
          onKeyDown={handleKeyDown}
          className={`absolute left-0 top-full z-40 mt-1.5 max-h-72 w-full min-w-[260px] overflow-y-auto rounded-xl border p-1.5 shadow-xl ${
            isDark
              ? 'border-white/15 bg-[#0F172A] text-white'
              : 'border-[#E4E7EC] bg-white text-[#101828]'
          }`}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value
            const isActive = idx === activeIndex
            return (
              <li
                key={opt.value}
                ref={el => {
                  optionRefs.current[idx] = el
                }}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => commitSelection(opt.value)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                  isSelected
                    ? isDark
                      ? 'bg-[#0F9D7A]/20 text-[#6EE7B7]'
                      : 'bg-[#ECFDF3] text-[#047857]'
                    : isActive
                      ? isDark
                        ? 'bg-white/10 text-white'
                        : 'bg-[#F2F4F7] text-[#101828]'
                      : isDark
                        ? 'text-white/85'
                        : 'text-[#344054]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center ${
                      isSelected ? 'opacity-100' : 'opacity-0'
                    }`}
                    aria-hidden="true"
                  >
                    <svg
                      className="h-3.5 w-3.5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                  <span className="truncate">{opt.label}</span>
                </span>
                <span
                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${badges[opt.group]}`}
                >
                  {opt.group}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
