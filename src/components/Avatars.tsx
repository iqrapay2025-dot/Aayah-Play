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
 * 10 bespoke Scandinavian flat 2D illustrated character avatars on pastel discs.
 * Keeps existing AvatarId keys so server validation, Redis state, and join links
 * remain 100% backwards-compatible. Zero 3D shading or sparkles.
 */
export const AVATARS: AvatarDef[] = [
  { id: 'crescent', label: 'Owl', bg: '#E7E4FF', stroke: '#5B50A8', border: '#D4CEF9' },
  { id: 'compass', label: 'Fox', bg: '#FFEBD4', stroke: '#EA6F2D', border: '#FCD6AD' },
  { id: 'lantern', label: 'Cat', bg: '#FFE6E6', stroke: '#E86D71', border: '#FCC8C9' },
  { id: 'book', label: 'Panda', bg: '#E8EEF5', stroke: '#1F2937', border: '#CBD5E1' },
  { id: 'wave', label: 'Whale', bg: '#DBEAFE', stroke: '#2563EB', border: '#BFDBFE' },
  { id: 'peak', label: 'Deer', bg: '#F5EDE0', stroke: '#7C5432', border: '#E4D2BA' },
  { id: 'arch', label: 'Bunny', bg: '#FCE7F3', stroke: '#EC4899', border: '#FBCFE8' },
  { id: 'palm', label: 'Bird', bg: '#DCFCE7', stroke: '#059669', border: '#A7F3D0' },
  { id: 'shield', label: 'Camel', bg: '#FEF3C7', stroke: '#B45309', border: '#FDE68A' },
  { id: 'dome', label: 'Dove', bg: '#E0F2FE', stroke: '#0284C7', border: '#BAE6FD' },
]

export function getRandomAvatar(): AvatarId {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)].id
}

const AVATAR_SVG_INNER: Record<AvatarId, string> = {
  crescent: `<circle cx="32" cy="32" r="32" fill="#E7E4FF"/><ellipse cx="32" cy="39" rx="16" ry="18" fill="#5B50A8"/><polygon points="18,22 24,13 28,23" fill="#5B50A8"/><polygon points="46,22 40,13 36,23" fill="#5B50A8"/><ellipse cx="32" cy="44" rx="10" ry="11" fill="#C9C4F0"/><circle cx="25" cy="30" r="6.5" fill="#FFFFFF"/><circle cx="39" cy="30" r="6.5" fill="#FFFFFF"/><circle cx="26" cy="30" r="3.2" fill="#1F1B3A"/><circle cx="38" cy="30" r="3.2" fill="#1F1B3A"/><polygon points="32,33 28,38 36,38" fill="#F5A623"/>`,
  compass: `<circle cx="32" cy="32" r="32" fill="#FFEBD4"/><polygon points="16,30 17,11 30,22" fill="#EA6F2D"/><polygon points="48,30 47,11 34,22" fill="#EA6F2D"/><polygon points="19,26 19.5,15.5 26,22" fill="#1F2430"/><polygon points="45,26 44.5,15.5 38,22" fill="#1F2430"/><path d="M14,34 C14,22 50,22 50,34 L32,53 Z" fill="#EA6F2D"/><path d="M14,34 L32,53 L26,34 Z" fill="#FFF7ED"/><path d="M50,34 L32,53 L38,34 Z" fill="#FFF7ED"/><circle cx="24" cy="33" r="2.6" fill="#1F2430"/><circle cx="40" cy="33" r="2.6" fill="#1F2430"/><circle cx="32" cy="49" r="3.4" fill="#1F2430"/>`,
  lantern: `<circle cx="32" cy="32" r="32" fill="#FFE6E6"/><polygon points="16,28 19,12 30,22" fill="#E86D71"/><polygon points="48,28 45,12 34,22" fill="#E86D71"/><polygon points="20,25 21.5,16 27,22" fill="#FFC2C4"/><polygon points="44,25 42.5,16 37,22" fill="#FFC2C4"/><ellipse cx="32" cy="37" rx="18" ry="15" fill="#E86D71"/><ellipse cx="32" cy="42" rx="9" ry="7" fill="#FFF3F3"/><circle cx="24.5" cy="34" r="2.7" fill="#1E1B2E"/><circle cx="39.5" cy="34" r="2.7" fill="#1E1B2E"/><polygon points="32,38.5 29.5,41.5 34.5,41.5" fill="#D44C55"/><path d="M29 44 Q32 47 35 44" stroke="#1E1B2E" stroke-width="1.8" fill="none" stroke-linecap="round"/><line x1="11" y1="38" x2="20" y2="39" stroke="#C65159" stroke-width="1.6" stroke-linecap="round"/><line x1="53" y1="38" x2="44" y2="39" stroke="#C65159" stroke-width="1.6" stroke-linecap="round"/>`,
  book: `<circle cx="32" cy="32" r="32" fill="#E8EEF5"/><circle cx="19" cy="19" r="7.5" fill="#1F2937"/><circle cx="45" cy="19" r="7.5" fill="#1F2937"/><ellipse cx="32" cy="36" rx="18" ry="16" fill="#FFFFFF"/><ellipse cx="23.5" cy="34" rx="5.5" ry="6.2" transform="rotate(-14 23.5 34)" fill="#1F2937"/><ellipse cx="40.5" cy="34" rx="5.5" ry="6.2" transform="rotate(14 40.5 34)" fill="#1F2937"/><circle cx="24.5" cy="33.5" r="2.1" fill="#FFFFFF"/><circle cx="39.5" cy="33.5" r="2.1" fill="#FFFFFF"/><ellipse cx="32" cy="41.5" rx="3.5" ry="2.4" fill="#1F2937"/><path d="M29 45 Q32 48 35 45" stroke="#1F2937" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  wave: `<circle cx="32" cy="32" r="32" fill="#DBEAFE"/><path d="M32 19 C32 14 27 13 26 16" stroke="#60A5FA" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M32 19 C32 14 37 13 38 16" stroke="#60A5FA" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M12,38 C12,24 52,24 52,38 C52,48 42,51 32,51 C22,51 12,48 12,38 Z" fill="#2563EB"/><path d="M16,42 C24,49 40,49 48,42 C46,48 39,51 32,51 C25,51 18,48 16,42 Z" fill="#BFDBFE"/><circle cx="24" cy="36" r="2.4" fill="#FFFFFF"/><circle cx="40" cy="36" r="2.4" fill="#FFFFFF"/><circle cx="24.5" cy="36" r="1.2" fill="#0F172A"/><circle cx="39.5" cy="36" r="1.2" fill="#0F172A"/><path d="M27 42 Q32 45 37 42" stroke="#0F172A" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  peak: `<circle cx="32" cy="32" r="32" fill="#F5EDE0"/><path d="M22 21 L18 11 M19 16 L14 14 M42 21 L46 11 M45 16 L50 14" stroke="#7C5432" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="16" cy="28" rx="6" ry="3.5" transform="rotate(-18 16 28)" fill="#C68B59"/><ellipse cx="48" cy="28" rx="6" ry="3.5" transform="rotate(18 48 28)" fill="#C68B59"/><ellipse cx="32" cy="37" rx="15.5" ry="16" fill="#C68B59"/><ellipse cx="32" cy="44" rx="9" ry="7.5" fill="#F4DEC6"/><circle cx="25" cy="33" r="2.5" fill="#2A1D13"/><circle cx="39" cy="33" r="2.5" fill="#2A1D13"/><ellipse cx="32" cy="42" rx="3.4" ry="2.5" fill="#3B2618"/>`,
  arch: `<circle cx="32" cy="32" r="32" fill="#FCE7F3"/><ellipse cx="24" cy="19" rx="5" ry="13" transform="rotate(-8 24 19)" fill="#FFFFFF"/><ellipse cx="40" cy="19" rx="5" ry="13" transform="rotate(8 40 19)" fill="#FFFFFF"/><ellipse cx="24" cy="20" rx="2.6" ry="9" transform="rotate(-8 24 20)" fill="#F9A8D4"/><ellipse cx="40" cy="20" rx="2.6" ry="9" transform="rotate(8 40 20)" fill="#F9A8D4"/><ellipse cx="32" cy="40" rx="16.5" ry="14" fill="#FFFFFF"/><circle cx="22" cy="41" r="3.4" fill="#FBCFE8"/><circle cx="42" cy="41" r="3.4" fill="#FBCFE8"/><circle cx="26" cy="38" r="2.4" fill="#1F2937"/><circle cx="38" cy="38" r="2.4" fill="#1F2937"/><circle cx="32" cy="42.5" r="2.2" fill="#EC4899"/>`,
  palm: `<circle cx="32" cy="32" r="32" fill="#DCFCE7"/><ellipse cx="32" cy="39" rx="16" ry="15" fill="#10B981"/><path d="M26 24 C26 17 31 15 34 18 C32 20 33 23 32 25" fill="#059669"/><ellipse cx="32" cy="44" rx="10" ry="8.5" fill="#A7F3D0"/><circle cx="25.5" cy="33" r="2.6" fill="#064E3B"/><circle cx="38.5" cy="33" r="2.6" fill="#064E3B"/><polygon points="32,35 27.5,40 36.5,40" fill="#F59E0B"/>`,
  shield: `<circle cx="32" cy="32" r="32" fill="#FEF3C7"/><ellipse cx="18" cy="24" rx="5.5" ry="4" transform="rotate(-15 18 24)" fill="#D99B52"/><ellipse cx="46" cy="24" rx="5.5" ry="4" transform="rotate(15 46 24)" fill="#D99B52"/><path d="M20,24 C20,16 44,16 44,24 L42,46 C42,52 22,52 22,46 Z" fill="#D99B52"/><ellipse cx="32" cy="43" rx="10" ry="7.5" fill="#FDE6B8"/><circle cx="25.5" cy="31" r="2.4" fill="#3B250C"/><circle cx="38.5" cy="31" r="2.4" fill="#3B250C"/><path d="M28.5 41 L30.5 43 M35.5 41 L33.5 43" stroke="#5C3B14" stroke-width="2" stroke-linecap="round"/><path d="M27 46 Q32 49 37 46" stroke="#5C3B14" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  dome: `<circle cx="32" cy="32" r="32" fill="#E0F2FE"/><ellipse cx="32" cy="38" rx="17" ry="14" fill="#FFFFFF"/><path d="M15 36 C12 27 22 26 24 34" fill="#BAE6FD"/><path d="M49 36 C52 27 42 26 40 34" fill="#BAE6FD"/><circle cx="25.5" cy="34" r="2.4" fill="#0F172A"/><circle cx="38.5" cy="34" r="2.4" fill="#0F172A"/><polygon points="32,37 28.5,41.5 35.5,41.5" fill="#F59E0B"/>`,
}

/** Returns a standalone flat 2D character avatar SVG string (for canvas export / share cards). */
export function getAvatarSvgMarkup(avatarId?: string): string {
  const def = AVATARS.find(a => a.id === avatarId) ?? AVATARS[0]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256">${AVATAR_SVG_INNER[def.id]}</svg>`
}

function CharacterAvatarSvg({ id }: { id: AvatarId }) {
  switch (id) {
    case 'crescent': // Owl
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#E7E4FF" />
          <ellipse cx="32" cy="39" rx="16" ry="18" fill="#5B50A8" />
          <polygon points="18,22 24,13 28,23" fill="#5B50A8" />
          <polygon points="46,22 40,13 36,23" fill="#5B50A8" />
          <ellipse cx="32" cy="44" rx="10" ry="11" fill="#C9C4F0" />
          <circle cx="25" cy="30" r="6.5" fill="#FFFFFF" />
          <circle cx="39" cy="30" r="6.5" fill="#FFFFFF" />
          <circle cx="26" cy="30" r="3.2" fill="#1F1B3A" />
          <circle cx="38" cy="30" r="3.2" fill="#1F1B3A" />
          <polygon points="32,33 28,38 36,38" fill="#F5A623" />
        </svg>
      )
    case 'compass': // Fox
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#FFEBD4" />
          <polygon points="16,30 17,11 30,22" fill="#EA6F2D" />
          <polygon points="48,30 47,11 34,22" fill="#EA6F2D" />
          <polygon points="19,26 19.5,15.5 26,22" fill="#1F2430" />
          <polygon points="45,26 44.5,15.5 38,22" fill="#1F2430" />
          <path d="M14,34 C14,22 50,22 50,34 L32,53 Z" fill="#EA6F2D" />
          <path d="M14,34 L32,53 L26,34 Z" fill="#FFF7ED" />
          <path d="M50,34 L32,53 L38,34 Z" fill="#FFF7ED" />
          <circle cx="24" cy="33" r="2.6" fill="#1F2430" />
          <circle cx="40" cy="33" r="2.6" fill="#1F2430" />
          <circle cx="32" cy="49" r="3.4" fill="#1F2430" />
        </svg>
      )
    case 'lantern': // Cat
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#FFE6E6" />
          <polygon points="16,28 19,12 30,22" fill="#E86D71" />
          <polygon points="48,28 45,12 34,22" fill="#E86D71" />
          <polygon points="20,25 21.5,16 27,22" fill="#FFC2C4" />
          <polygon points="44,25 42.5,16 37,22" fill="#FFC2C4" />
          <ellipse cx="32" cy="37" rx="18" ry="15" fill="#E86D71" />
          <ellipse cx="32" cy="42" rx="9" ry="7" fill="#FFF3F3" />
          <circle cx="24.5" cy="34" r="2.7" fill="#1E1B2E" />
          <circle cx="39.5" cy="34" r="2.7" fill="#1E1B2E" />
          <polygon points="32,38.5 29.5,41.5 34.5,41.5" fill="#D44C55" />
          <path d="M29 44 Q32 47 35 44" stroke="#1E1B2E" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <line x1="11" y1="38" x2="20" y2="39" stroke="#C65159" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="53" y1="38" x2="44" y2="39" stroke="#C65159" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'book': // Panda
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#E8EEF5" />
          <circle cx="19" cy="19" r="7.5" fill="#1F2937" />
          <circle cx="45" cy="19" r="7.5" fill="#1F2937" />
          <ellipse cx="32" cy="36" rx="18" ry="16" fill="#FFFFFF" />
          <ellipse cx="23.5" cy="34" rx="5.5" ry="6.2" transform="rotate(-14 23.5 34)" fill="#1F2937" />
          <ellipse cx="40.5" cy="34" rx="5.5" ry="6.2" transform="rotate(14 40.5 34)" fill="#1F2937" />
          <circle cx="24.5" cy="33.5" r="2.1" fill="#FFFFFF" />
          <circle cx="39.5" cy="33.5" r="2.1" fill="#FFFFFF" />
          <ellipse cx="32" cy="41.5" rx="3.5" ry="2.4" fill="#1F2937" />
          <path d="M29 45 Q32 48 35 45" stroke="#1F2937" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      )
    case 'wave': // Whale
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#DBEAFE" />
          <path d="M32 19 C32 14 27 13 26 16" stroke="#60A5FA" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M32 19 C32 14 37 13 38 16" stroke="#60A5FA" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M12,38 C12,24 52,24 52,38 C52,48 42,51 32,51 C22,51 12,48 12,38 Z" fill="#2563EB" />
          <path d="M16,42 C24,49 40,49 48,42 C46,48 39,51 32,51 C25,51 18,48 16,42 Z" fill="#BFDBFE" />
          <circle cx="24" cy="36" r="2.4" fill="#FFFFFF" />
          <circle cx="40" cy="36" r="2.4" fill="#FFFFFF" />
          <circle cx="24.5" cy="36" r="1.2" fill="#0F172A" />
          <circle cx="39.5" cy="36" r="1.2" fill="#0F172A" />
          <path d="M27 42 Q32 45 37 42" stroke="#0F172A" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      )
    case 'peak': // Deer
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#F5EDE0" />
          <path d="M22 21 L18 11 M19 16 L14 14 M42 21 L46 11 M45 16 L50 14" stroke="#7C5432" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="16" cy="28" rx="6" ry="3.5" transform="rotate(-18 16 28)" fill="#C68B59" />
          <ellipse cx="48" cy="28" rx="6" ry="3.5" transform="rotate(18 48 28)" fill="#C68B59" />
          <ellipse cx="32" cy="37" rx="15.5" ry="16" fill="#C68B59" />
          <ellipse cx="32" cy="44" rx="9" ry="7.5" fill="#F4DEC6" />
          <circle cx="25" cy="33" r="2.5" fill="#2A1D13" />
          <circle cx="39" cy="33" r="2.5" fill="#2A1D13" />
          <ellipse cx="32" cy="42" rx="3.4" ry="2.5" fill="#3B2618" />
        </svg>
      )
    case 'arch': // Bunny
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#FCE7F3" />
          <ellipse cx="24" cy="19" rx="5" ry="13" transform="rotate(-8 24 19)" fill="#FFFFFF" />
          <ellipse cx="40" cy="19" rx="5" ry="13" transform="rotate(8 40 19)" fill="#FFFFFF" />
          <ellipse cx="24" cy="20" rx="2.6" ry="9" transform="rotate(-8 24 20)" fill="#F9A8D4" />
          <ellipse cx="40" cy="20" rx="2.6" ry="9" transform="rotate(8 40 20)" fill="#F9A8D4" />
          <ellipse cx="32" cy="40" rx="16.5" ry="14" fill="#FFFFFF" />
          <circle cx="22" cy="41" r="3.4" fill="#FBCFE8" />
          <circle cx="42" cy="41" r="3.4" fill="#FBCFE8" />
          <circle cx="26" cy="38" r="2.4" fill="#1F2937" />
          <circle cx="38" cy="38" r="2.4" fill="#1F2937" />
          <circle cx="32" cy="42.5" r="2.2" fill="#EC4899" />
        </svg>
      )
    case 'palm': // Bird
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#DCFCE7" />
          <ellipse cx="32" cy="39" rx="16" ry="15" fill="#10B981" />
          <path d="M26 24 C26 17 31 15 34 18 C32 20 33 23 32 25" fill="#059669" />
          <ellipse cx="32" cy="44" rx="10" ry="8.5" fill="#A7F3D0" />
          <circle cx="25.5" cy="33" r="2.6" fill="#064E3B" />
          <circle cx="38.5" cy="33" r="2.6" fill="#064E3B" />
          <polygon points="32,35 27.5,40 36.5,40" fill="#F59E0B" />
        </svg>
      )
    case 'shield': // Camel
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#FEF3C7" />
          <ellipse cx="18" cy="24" rx="5.5" ry="4" transform="rotate(-15 18 24)" fill="#D99B52" />
          <ellipse cx="46" cy="24" rx="5.5" ry="4" transform="rotate(15 46 24)" fill="#D99B52" />
          <path d="M20,24 C20,16 44,16 44,24 L42,46 C42,52 22,52 22,46 Z" fill="#D99B52" />
          <ellipse cx="32" cy="43" rx="10" ry="7.5" fill="#FDE6B8" />
          <circle cx="25.5" cy="31" r="2.4" fill="#3B250C" />
          <circle cx="38.5" cy="31" r="2.4" fill="#3B250C" />
          <path d="M28.5 41 L30.5 43 M35.5 41 L33.5 43" stroke="#5C3B14" strokeWidth="2" strokeLinecap="round" />
          <path d="M27 46 Q32 49 37 46" stroke="#5C3B14" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      )
    case 'dome': // Dove
      return (
        <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="32" fill="#E0F2FE" />
          <ellipse cx="32" cy="38" rx="17" ry="14" fill="#FFFFFF" />
          <path d="M15 36 C12 27 22 26 24 34" fill="#BAE6FD" />
          <path d="M49 36 C52 27 42 26 40 34" fill="#BAE6FD" />
          <circle cx="25.5" cy="34" r="2.4" fill="#0F172A" />
          <circle cx="38.5" cy="34" r="2.4" fill="#0F172A" />
          <polygon points="32,37 28.5,41.5 35.5,41.5" fill="#F59E0B" />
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
            ? 'h-14 w-14 sm:h-16 sm:w-16'
            : 'h-20 w-20 sm:h-24 sm:w-24'

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full shadow-sm ${sizeClass} ${className}`}
      style={{ backgroundColor: def.bg }}
      aria-label={def.label}
      title={def.label}
    >
      <CharacterAvatarSvg id={def.id} />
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
      className="grid grid-cols-5 gap-1.5 sm:gap-3"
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
            className={`group flex min-w-0 flex-col items-center gap-1 rounded-xl border p-1 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#196CFF] sm:gap-1.5 sm:p-2.5 ${
              selected
                ? 'border-[#196CFF] bg-[#EEF4FF] ring-1 ring-[#196CFF]'
                : 'border-[#E4E7EC] bg-white hover:border-[#93C5FD] hover:bg-[#FAF9F6]'
            }`}
          >
            <PlayerAvatar
              avatarId={av.id}
              size="md"
              className="transition-transform duration-150 group-hover:scale-105"
            />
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
