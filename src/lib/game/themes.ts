export type PresenterThemeId = 'alabaster' | 'midnight' | 'emerald' | 'gold'

export type PresenterTheme = {
  id: PresenterThemeId
  label: string
  swatch: string
  bg: string
  card: string
  surface: string
  border: string
  text: string
  muted: string
  isDark: boolean
}

export const PRESENTER_THEMES: PresenterTheme[] = [
  {
    id: 'alabaster',
    label: 'Light',
    swatch: '#FAF9F6',
    bg: '#FAF9F6',
    card: '#FFFFFF',
    surface: '#F4F1EA',
    border: '#E4E7EC',
    text: '#101828',
    muted: '#475467',
    isDark: false,
  },
  {
    id: 'midnight',
    label: 'Midnight',
    swatch: '#0F172A',
    bg: '#0B1120',
    card: '#111827',
    surface: '#1E293B',
    border: '#334155',
    text: '#F8FAFC',
    muted: '#CBD5E1',
    isDark: true,
  },
  {
    id: 'emerald',
    label: 'Emerald',
    swatch: '#064E3B',
    bg: '#052E24',
    card: '#083D30',
    surface: '#0C5140',
    border: '#146C55',
    text: '#F0FDF4',
    muted: '#A7F3D0',
    isDark: true,
  },
  {
    id: 'gold',
    label: 'Warm Gold',
    swatch: '#FEF3C7',
    bg: '#FFFBEB',
    card: '#FFFFFF',
    surface: '#FEF3C7',
    border: '#FDE68A',
    text: '#1C1917',
    muted: '#57534E',
    isDark: false,
  },
]

const THEME_MAP = new Map<PresenterThemeId, PresenterTheme>(
  PRESENTER_THEMES.map(t => [t.id, t])
)

export function getTheme(id?: string | null): PresenterTheme {
  return THEME_MAP.get((id as PresenterThemeId) ?? 'alabaster') ?? PRESENTER_THEMES[0]
}

export function isValidTheme(id: unknown): id is PresenterThemeId {
  return typeof id === 'string' && THEME_MAP.has(id as PresenterThemeId)
}
