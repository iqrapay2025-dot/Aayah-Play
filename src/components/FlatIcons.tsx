'use client'

import React from 'react'

export type FlatReactionId = 'thumbs-up' | 'heart' | 'clap' | 'flame' | 'wow'

export const FLAT_REACTIONS: { id: FlatReactionId; label: string; color: string }[] = [
  { id: 'thumbs-up', label: 'Like', color: '#196CFF' },
  { id: 'heart', label: 'Love', color: '#FF5A5F' },
  { id: 'clap', label: 'Applause', color: '#0F9D7A' },
  { id: 'flame', label: 'Streak', color: '#F5A623' },
  { id: 'wow', label: 'Wow', color: '#4F46E5' },
]

export const FLAT_CLUE_PALETTE: { key: string; label: string }[] = [
  { key: 'ant', label: 'Ant' },
  { key: 'elephant', label: 'Elephant' },
  { key: 'spider', label: 'Spider' },
  { key: 'bee', label: 'Bee' },
  { key: 'moon', label: 'Moon' },
  { key: 'sun', label: 'Sun' },
  { key: 'mountain', label: 'Mountain' },
  { key: 'wave', label: 'Sea' },
  { key: 'leaf', label: 'Leaf' },
  { key: 'camel', label: 'Camel' },
  { key: 'cow', label: 'Cow' },
  { key: 'bird', label: 'Bird' },
  { key: 'star', label: 'Star' },
  { key: 'book', label: 'Book' },
  { key: 'mosque', label: 'Mosque' },
  { key: 'dawn', label: 'Dawn' },
  { key: 'night', label: 'Night' },
  { key: 'thunder', label: 'Thunder' },
  { key: 'fire', label: 'Fire' },
  { key: 'water', label: 'Water' },
  { key: 'wheat', label: 'Harvest' },
  { key: 'olive', label: 'Olive' },
  { key: 'crown', label: 'Crown' },
  { key: 'scale', label: 'Scale' },
  { key: 'shield', label: 'Shield' },
  { key: 'compass', label: 'Compass' },
  { key: 'hourglass', label: 'Time' },
  { key: 'boat', label: 'Ark' },
  { key: 'cave', label: 'Cave' },
  { key: 'pen', label: 'Pen' },
  { key: 'headphones', label: 'Audio' },
  { key: 'scroll', label: 'Story' },
]

const EMOJI_TO_KEY: Record<string, string> = {
  '🐜': 'ant',
  '🐘': 'elephant',
  '🕷️': 'spider',
  '🕷': 'spider',
  '🕸️': 'spider',
  '🐝': 'bee',
  '🍯': 'drop',
  '🌙': 'moon',
  '☀️': 'sun',
  '☀': 'sun',
  '🌤️': 'sun',
  '⛰️': 'mountain',
  '⛰': 'mountain',
  '🏔️': 'mountain',
  '🪨': 'rock',
  '🌊': 'wave',
  '💧': 'water',
  '🌧️': 'water',
  '🌿': 'leaf',
  '🌱': 'leaf',
  '🌴': 'tree',
  '🌳': 'tree',
  '🐪': 'camel',
  '🐄': 'cow',
  '🐑': 'camel',
  '🐎': 'horse',
  '🐋': 'wave',
  '🕊️': 'bird',
  '🕊': 'bird',
  '🐦': 'bird',
  '🐕': 'dog',
  '⭐': 'star',
  '🌠': 'star',
  '📖': 'book',
  '📜': 'scroll',
  '📰': 'scroll',
  '🕌': 'mosque',
  '🕋': 'kaaba',
  '🏡': 'home',
  '🏘️': 'home',
  '🏙️': 'city',
  '🏛️': 'home',
  '🌅': 'dawn',
  '🌌': 'night',
  '🌃': 'night',
  '🌫️': 'wind',
  '💨': 'wind',
  '🌬️': 'wind',
  '🌩️': 'thunder',
  '🔥': 'fire',
  '🌾': 'wheat',
  '🫒': 'olive',
  '🍇': 'grape',
  '🌸': 'flower',
  '🌹': 'flower',
  '👑': 'crown',
  '⚖️': 'scale',
  '📏': 'scale',
  '🛡️': 'shield',
  '🛡': 'shield',
  '🧭': 'compass',
  '⏳': 'hourglass',
  '⌛': 'hourglass',
  '⛵': 'boat',
  '🕳️': 'cave',
  '🏜️': 'mountain',
  '✒️': 'pen',
  '✍️': 'pen',
  '✍': 'pen',
  '🪶': 'pen',
  '🎧': 'headphones',
  '💡': 'lamp',
  '❤️': 'heart',
  '❤': 'heart',
  '🤲': 'hands',
  '🤝': 'hands',
  '☝️': 'heart',
  '🧎': 'hands',
  '🚪': 'door',
  '🌍': 'globe',
  '🪙': 'coin',
  '🏳️': 'flag',
  '🔒': 'lock',
  '🏺': 'drop',
  '🍽️': 'drop',
  '⚙️': 'shield',
  '💬': 'scroll',
  '🎭': 'scale',
  '🪜': 'mountain',
  '🧥': 'shield',
  '🪓': 'shield',
  '🦯': 'pen',
  '➡️': 'arrow',
  '➡': 'arrow',
  '🔍': 'search',
  '❄️': 'star',
  '🔟': 'book',
}

const REACTION_ALIAS: Record<string, FlatReactionId> = {
  'thumbs-up': 'thumbs-up',
  '👍': 'thumbs-up',
  heart: 'heart',
  '❤️': 'heart',
  '❤': 'heart',
  clap: 'clap',
  '👏': 'clap',
  flame: 'flame',
  '🔥': 'flame',
  wow: 'wow',
  '😮': 'wow',
}

export function normalizeReactionId(value: string): FlatReactionId | null {
  return REACTION_ALIAS[value.trim()] ?? null
}

const DIRECT_CLUE_KEYS = new Set<string>([
  ...FLAT_CLUE_PALETTE.map(p => p.key),
  'arrow',
  'search',
  'lamp',
  'heart',
  'hands',
  'coin',
  'flag',
  'door',
  'globe',
  'lock',
  'drop',
  'rock',
  'tree',
  'horse',
  'dog',
  'kaaba',
  'home',
  'city',
  'wind',
  'grape',
  'flower',
])

function resolveClueKey(clue: string): string | null {
  const trimmed = clue.trim()
  if (DIRECT_CLUE_KEYS.has(trimmed)) return trimmed
  if (EMOJI_TO_KEY[trimmed]) return EMOJI_TO_KEY[trimmed]
  const stripped = trimmed.replace(/\uFE0F/g, '')
  if (EMOJI_TO_KEY[stripped]) return EMOJI_TO_KEY[stripped]
  return null
}

const strokeBase = {
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  fill: 'none',
}

export function FlatClueIcon({
  clue,
  className = 'h-7 w-7',
}: {
  clue: string
  className?: string
}) {
  const key = resolveClueKey(clue)

  if (!key) {
    return (
      <span className="inline-flex items-center justify-center rounded-lg bg-[#EEF4FF] px-2.5 py-1 text-sm font-extrabold tracking-tight text-[#196CFF] tabular-nums">
        {clue}
      </span>
    )
  }

  switch (key) {
    case 'ant':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="6.5" r="2" {...strokeBase} />
          <ellipse cx="12" cy="11.5" rx="2.2" ry="2.6" {...strokeBase} />
          <ellipse cx="12" cy="17.2" rx="3.1" ry="3.2" {...strokeBase} />
          <path d="M9.5 10.5 5 8.5M14.5 10.5 19 8.5M9.5 13 5 13.5M14.5 13 19 13.5M9.5 16 5.5 18.5M14.5 16 18.5 18.5M10.5 4.8 9 3M13.5 4.8 15 3" {...strokeBase} />
        </svg>
      )
    case 'elephant':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 13a6 6 0 0 1 6-6h4a5 5 0 0 1 5 5v2c0 1.4 1 2 2 2" {...strokeBase} />
          <path d="M7 13v6M11 14v5M15 14v5M10 9.5a2.5 2.5 0 0 0 0 4.5" {...strokeBase} />
          <circle cx="15.5" cy="10.2" r="0.8" fill="currentColor" />
        </svg>
      )
    case 'spider':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="9" r="2.2" {...strokeBase} />
          <ellipse cx="12" cy="15" rx="3.4" ry="3.8" {...strokeBase} />
          <path d="M9.8 8.5 5 5.5M14.2 8.5 19 5.5M9 11.5 4 10M15 11.5 20 10M8.6 14 4 15M15.4 14 20 15M9 17.5 5.5 20M15 17.5 18.5 20" {...strokeBase} />
        </svg>
      )
    case 'bee':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <ellipse cx="12" cy="13.5" rx="4.2" ry="5" {...strokeBase} />
          <path d="M8.1 12h7.8M8.3 15h7.4M10 8.5c-2.5-3.2-6-1.5-4.5 1.5M14 8.5c2.5-3.2 6-1.5 4.5 1.5M10.5 7 9.5 4.5M13.5 7l1-2.5" {...strokeBase} />
        </svg>
      )
    case 'moon':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M16.5 4.5a7.8 7.8 0 1 0 3 12.8 6.4 6.4 0 1 1-3-12.8Z" {...strokeBase} />
        </svg>
      )
    case 'sun':
    case 'dawn':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="4" {...strokeBase} />
          <path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" {...strokeBase} />
        </svg>
      )
    case 'mountain':
    case 'rock':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M3 19 9.5 7.5 14 14.5l2.5-3.5L21 19H3Z" {...strokeBase} />
        </svg>
      )
    case 'wave':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M3 9c2.2-2.2 4.4-2.2 6.6 0s4.4 2.2 6.6 0 3-1.8 4.8-1" {...strokeBase} />
          <path d="M3 15c2.2-2.2 4.4-2.2 6.6 0s4.4 2.2 6.6 0 3-1.8 4.8-1" {...strokeBase} />
        </svg>
      )
    case 'leaf':
    case 'tree':
    case 'flower':
    case 'grape':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M19 5C11 5 5.5 9.8 5 19c9-.5 14-6 14-14Z" {...strokeBase} />
          <path d="M6 18 14 10" {...strokeBase} />
        </svg>
      )
    case 'camel':
    case 'cow':
    case 'horse':
    case 'dog':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 18v-5a4 4 0 0 1 4-4h1.5l2-3h2l2 3H17a3 3 0 0 1 3 3v6M8 15h8M17 9l2-2" {...strokeBase} />
        </svg>
      )
    case 'bird':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M3 13c3.5-5 8-6 12-4 1.5-2 3.5-2.5 5-2-1 2-1.5 3.5-2.5 5-1.5 3.5-5 5.5-9.5 5.5-2 0-3.5-.5-5-1.5l2.5-2-2.5-1Z" {...strokeBase} />
        </svg>
      )
    case 'star':
    case 'night':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3.5v17M3.5 12h17M6.5 6.5l11 11M17.5 6.5l-11 11" {...strokeBase} />
        </svg>
      )
    case 'book':
    case 'scroll':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 6.2c2.5 0 5.5.8 8 2.6 2.5-1.8 5.5-2.6 8-2.6v11.6c-2.5 0-5.5.7-8 2.4-2.5-1.7-5.5-2.4-8-2.4V6.2Z" {...strokeBase} />
          <path d="M12 8.8v11.4" {...strokeBase} />
        </svg>
      )
    case 'mosque':
    case 'kaaba':
    case 'home':
    case 'city':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 20v-7a8 8 0 0 1 16 0v7H4Z" {...strokeBase} />
          <path d="M12 2.5V5M9.5 20v-4a2.5 2.5 0 0 1 5 0v4" {...strokeBase} />
        </svg>
      )
    case 'thunder':
    case 'wind':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M6 14h11a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.7-1.2A3.5 3.5 0 0 0 6 14Z" {...strokeBase} />
          <path d="m12.5 14-2 4h3l-2 3.5" {...strokeBase} />
        </svg>
      )
    case 'fire':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3c3 4 6 6.5 6 11a6 6 0 1 1-12 0c0-3 1.5-5.5 3.5-7.5-.2 2 .8 3 2 3.2-.5-2.2 0-4.5.5-6.7Z" {...strokeBase} />
        </svg>
      )
    case 'water':
    case 'drop':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3.5c4 5 6.5 8 6.5 11.2a6.5 6.5 0 1 1-13 0c0-3.2 2.5-6.2 6.5-11.2Z" {...strokeBase} />
        </svg>
      )
    case 'wheat':
    case 'olive':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 20V5M12 9c-3 0-4.5-2-4.5-4 3 0 4.5 2 4.5 4ZM12 9c3 0 4.5-2 4.5-4-3 0-4.5 2-4.5 4ZM12 14c-3.5 0-5-2-5-4 3.5 0 5 2 5 4ZM12 14c3.5 0 5-2 5-4-3.5 0-5 2-5 4Z" {...strokeBase} />
        </svg>
      )
    case 'crown':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M3.5 17.5 5 7l4.5 4.5L12 5.5l2.5 6L19 7l1.5 10.5H3.5ZM4 20h16" {...strokeBase} />
        </svg>
      )
    case 'scale':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 4v16M7 20h10M4 8h16M6 8l-2.5 5.5a3 3 0 0 0 5 0L6 8ZM18 8l-2.5 5.5a3 3 0 0 0 5 0L18 8Z" {...strokeBase} />
        </svg>
      )
    case 'shield':
    case 'lock':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 3.5 19 6.5v5.5c0 4.5-3 7.5-7 8.8-4-1.3-7-4.3-7-8.8V6.5l7-3Z" {...strokeBase} />
        </svg>
      )
    case 'compass':
    case 'globe':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" {...strokeBase} />
          <polygon points="15.8,8.2 13.4,13.4 8.2,15.8 10.6,10.6" {...strokeBase} />
        </svg>
      )
    case 'hourglass':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M6.5 4h11M6.5 20h11M8 4v3.5l4 4.5-4 4.5V20M16 4v3.5L12 12l4 4.5V20" {...strokeBase} />
        </svg>
      )
    case 'boat':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M3 16h18l-2.5 4h-13L3 16ZM12 4v12M12 5l6 7h-6" {...strokeBase} />
        </svg>
      )
    case 'cave':
    case 'door':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 20V11a8 8 0 0 1 16 0v9H4Z" {...strokeBase} />
          <path d="M8.5 20v-6.5a3.5 3.5 0 0 1 7 0V20" {...strokeBase} />
        </svg>
      )
    case 'pen':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="m14.5 5.5 4 4L9 19H5v-4l9.5-9.5ZM12 8l4 4" {...strokeBase} />
        </svg>
      )
    case 'headphones':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M4 14v-2a8 8 0 0 1 16 0v2" {...strokeBase} />
          <rect x="3.5" y="13.5" width="3.8" height="6" rx="1.8" {...strokeBase} />
          <rect x="16.7" y="13.5" width="3.8" height="6" rx="1.8" {...strokeBase} />
        </svg>
      )
    case 'lamp':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1 1.3 1 2.1h5c0-.8.3-1.6 1-2.1A6 6 0 0 0 12 3Z" {...strokeBase} />
        </svg>
      )
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M12 20s-7.5-4.8-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.2 12 20 12 20Z" {...strokeBase} />
        </svg>
      )
    case 'hands':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M5 12v3a4 4 0 0 0 4 4h1V9.5M19 12v3a4 4 0 0 1-4 4h-1V9.5M7.5 12V7M16.5 12V7" {...strokeBase} />
        </svg>
      )
    case 'coin':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8" {...strokeBase} />
          <path d="M12 8v8M9.5 10.5c0-1 1-1.5 2.5-1.5s2.5.6 2.5 1.5-1 1.4-2.5 1.7-2.5.8-2.5 1.7 1 1.6 2.5 1.6 2.5-.6 2.5-1.6" {...strokeBase} />
        </svg>
      )
    case 'flag':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M5 20V4h11l-2 4.5L16 13H5" {...strokeBase} />
        </svg>
      )
    case 'arrow':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" {...strokeBase} />
        </svg>
      )
    case 'search':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" {...strokeBase} />
          <path d="m16 16 4.5 4.5" {...strokeBase} />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="4" {...strokeBase} />
        </svg>
      )
  }
}

export function FlatReactionIcon({
  id,
  className = 'h-4 w-4',
}: {
  id: string
  className?: string
}) {
  const norm = normalizeReactionId(id) ?? 'thumbs-up'
  switch (norm) {
    case 'thumbs-up':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 10v10M7 10l4-6a2 2 0 0 1 3 1.8V10h4.5a2 2 0 0 1 2 2.4l-1.2 6A2 2 0 0 1 17.3 20H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3Z" />
        </svg>
      )
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 20.5s-7.5-4.8-7.5-10.4a4.4 4.4 0 0 1 7.5-3.1 4.4 4.4 0 0 1 7.5 3.1c0 5.6-7.5 10.4-7.5 10.4Z" />
        </svg>
      )
    case 'clap':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 12.5 9.5 6a1.5 1.5 0 0 1 2.7 1.3L10 11.5M10 11.5l4-5a1.5 1.5 0 0 1 2.4 1.8l-3.4 4.7M13 13l4-3.2a1.5 1.5 0 0 1 2 2.2l-5.5 6.5a5 5 0 0 1-7-7L9 8" />
        </svg>
      )
    case 'flame':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M12 2.8c3.2 4 6.2 6.8 6.2 11.4a6.2 6.2 0 1 1-12.4 0c0-3 1.4-5.4 3.4-7.4-.1 1.9.9 2.9 2.1 3.1-.5-2.1 0-4.6.7-7.1Z" />
        </svg>
      )
    case 'wow':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <circle cx="9.2" cy="10" r="0.9" fill="currentColor" />
          <circle cx="14.8" cy="10" r="0.9" fill="currentColor" />
          <ellipse cx="12" cy="15.2" rx="1.8" ry="2.2" />
        </svg>
      )
  }
}

export function FlatCrownIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M3 18 4.8 7.5 9.5 12 12 5.5l2.5 6.5 4.7-4.5L21 18H3Zm1 2h16v1.8H4V20Z" />
    </svg>
  )
}

export function FlatFastIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M13.5 2 5 13h6l-1.5 9L19 10.5h-6L13.5 2Z" />
    </svg>
  )
}

export function FlatUsersIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 18.5a5.5 5.5 0 0 1 11 0M16.5 7.5a2.5 2.5 0 0 1 0 5M17.5 14a4.5 4.5 0 0 1 3 4.5" />
    </svg>
  )
}

export function FlatQrIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="6" height="6" rx="1" />
      <rect x="14.5" y="3.5" width="6" height="6" rx="1" />
      <rect x="3.5" y="14.5" width="6" height="6" rx="1" />
      <path d="M14.5 14.5h2.5v2.5h-2.5zM19 14.5h1.5M14.5 19.5h6M19 17.5v2" />
    </svg>
  )
}

export function FlatSoundIcon({ muted, className = 'h-4 w-4' }: { muted?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10v4h4l5 4V6L8 10H4Z" />
      {muted ? (
        <path d="m17 9.5 4 5M21 9.5l-4 5" />
      ) : (
        <path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11" />
      )}
    </svg>
  )
}

export function FlatFullscreenIcon({ active, className = 'h-4 w-4' }: { active?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {active ? (
        <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
      ) : (
        <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
      )}
    </svg>
  )
}

export function FlatCheckIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  )
}
