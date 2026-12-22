'use client'

import React from 'react'

export type AvatarId =
  | 'crescent'
  | 'compass'
  | 'lantern'
  | 'book'
  | 'wave'
  | 'peak'
  | 'arch'
  | 'palm'
  | 'shield'
  | 'dome'

export type AvatarDef = {
  id: AvatarId
  label: string
  bg: string
  stroke: string
  border: string
}

/**
 * Multi-color flat 2D monoline avatars matching the brand palette:
 * Cobalt, Coral, Emerald Teal, Warm Marigold, Deep Ink, and Soft Pastels.
 * Zero 3D shading or gradients.
 */
export const AVATARS: AvatarDef[] = [
  { id: 'crescent', label: 'Crescent', bg: '#101828', stroke: '#FFFFFF', border: '#101828' },
  { id: 'compass', label: 'Compass', bg: '#196CFF', stroke: '#FFFFFF', border: '#196CFF' },
  { id: 'lantern', label: 'Lantern', bg: '#FF5A5F', stroke: '#FFFFFF', border: '#FF5A5F' },
  { id: 'book', label: 'Book', bg: '#0F9D7A', stroke: '#FFFFFF', border: '#0F9D7A' },
  { id: 'wave', label: 'Wave', bg: '#F5A623', stroke: '#101828', border: '#E29612' },
  { id: 'peak', label: 'Peak', bg: '#DBEAFE', stroke: '#196CFF', border: '#BFDBFE' },
  { id: 'arch', label: 'Arch', bg: '#FFE4DE', stroke: '#D92D20', border: '#FECACA' },
  { id: 'palm', label: 'Leaf', bg: '#D1FAE5', stroke: '#047857', border: '#A7F3D0' },
  { id: 'shield', label: 'Shield', bg: '#FEF3C7', stroke: '#B45309', border: '#FDE68A' },
  { id: 'dome', label: 'Dome', bg: '#4F46E5', stroke: '#FFFFFF', border: '#4F46E5' },
]

export function getRandomAvatar(): AvatarId {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)].id
}

function FlatAvatarIcon({ id, color }: { id: AvatarId; color: string }) {
  const strokeProps = {
    stroke: color,
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  }

  switch (id) {
    case 'crescent':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M16.2 4.8a7.4 7.4 0 1 0 3.2 12.2A6.1 6.1 0 1 1 16.2 4.8Z" {...strokeProps} />
        </svg>
      )
    case 'compass':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <circle cx="12" cy="12" r="8" {...strokeProps} />
          <polygon points="15.5,8.5 13.2,13.2 8.5,15.5 10.8,10.8" {...strokeProps} />
        </svg>
      )
    case 'lantern':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M9.5 4.5h5M12 4.5V7" {...strokeProps} />
          <rect x="8" y="7" width="8" height="10" rx="3" {...strokeProps} />
          <path d="M9 20h6" {...strokeProps} />
        </svg>
      )
    case 'book':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M4.5 6.5c2.2 0 5.3.7 7.5 2.4 2.2-1.7 5.3-2.4 7.5-2.4v10.8c-2.3 0-5.2.6-7.5 2.2-2.3-1.6-5.2-2.2-7.5-2.2V6.5Z" {...strokeProps} />
          <path d="M12 8.9v10.6" {...strokeProps} />
        </svg>
      )
    case 'wave':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M4 9.5c2-2.2 4-2.2 6 0s4 2.2 6 0 2.5-1.7 4-1" {...strokeProps} />
          <path d="M4 14.5c2-2.2 4-2.2 6 0s4 2.2 6 0 2.5-1.7 4-1" {...strokeProps} />
        </svg>
      )
    case 'peak':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M4 17.5 10 7.5l4 6.2 2-2.7 4 6.5H4Z" {...strokeProps} />
        </svg>
      )
    case 'arch':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M5.5 19V11.2C5.5 7.4 8.5 5 12 4c3.5 1 6.5 3.4 6.5 7.2V19H5.5Z" {...strokeProps} />
          <path d="M9.5 19v-5.2c0-1.5 1.1-2.6 2.5-3.2 1.4.6 2.5 1.7 2.5 3.2V19" {...strokeProps} />
        </svg>
      )
    case 'palm':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M18.5 5.5C11 5.5 6 10 5.5 18.5c8.5-.5 13-5.5 13-13Z" {...strokeProps} />
          <path d="M6.5 17.5 13.5 10.5" {...strokeProps} />
        </svg>
      )
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M12 4 19 6.8v5c0 4.3-3 7.2-7 8.5-4-1.3-7-4.2-7-8.5v-5L12 4Z" {...strokeProps} />
          <path d="M9.2 12.2 11.2 14.2 15 10.2" {...strokeProps} />
        </svg>
      )
    case 'dome':
      return (
        <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" aria-hidden="true">
          <path d="M5 17.5v-2a7 7 0 0 1 14 0v2H5Z" {...strokeProps} />
          <path d="M12 5v3.5M4 17.5h16" {...strokeProps} />
        </svg>
      )
  }
}

export function PlayerAvatar({
  avatarId,
  size = 'md',
  className = '',
}: {
  avatarId?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  const def = AVATARS.find(a => a.id === avatarId) ?? AVATARS[0]
  const sizeClass =
    size === 'xs'
      ? 'h-7 w-7'
      : size === 'sm'
        ? 'h-9 w-9'
        : size === 'md'
          ? 'h-10 w-10 sm:h-11 sm:w-11'
          : size === 'lg'
            ? 'h-12 w-12 sm:h-14 sm:w-14'
            : 'h-16 w-16'

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border ${sizeClass} ${className}`}
      style={{ backgroundColor: def.bg, borderColor: def.border }}
      aria-label={def.label}
      title={def.label}
    >
      <FlatAvatarIcon id={def.id} color={def.stroke} />
    </span>
  )
}

export function AvatarPicker({
  value,
  onChange,
}: {
  value: string
  onChange: (id: AvatarId) => void
}) {
  return (
    <div
      className="grid grid-cols-5 gap-2 sm:gap-3"
      role="radiogroup"
      aria-label="Choose your avatar"
    >
      {AVATARS.map(av => {
        const selected = value === av.id
        return (
          <button
            key={av.id}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={av.label}
            onClick={() => onChange(av.id)}
            className={`group flex flex-col items-center gap-1 rounded-xl border p-1.5 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] sm:gap-1.5 sm:p-2.5 ${
              selected
                ? 'border-[#196CFF] bg-[#EEF4FF] ring-1 ring-[#196CFF]'
                : 'border-[#E4E7EC] bg-white hover:border-[#93C5FD] hover:bg-[#FAF9F6]'
            }`}
          >
            <PlayerAvatar avatarId={av.id} size="md" />
            <span
              className={`hidden text-[10px] font-semibold leading-none sm:inline ${
                selected ? 'text-[#196CFF]' : 'text-[#667085]'
              }`}
            >
              {av.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}
