import { AYAH_BANK, type AyahEntry, MULTI_ICON_COMBOS, PROPHET_STORIES } from '@/lib/game/ayah-bank'

export type Revelation = 'Makki' | 'Madani'

export type QuizType =
  | 'multi-icon'
  | 'ayah-clue'
  | 'audio-guess'
  | 'fill-blank'
  | 'next-ayah'
  | 'makki-madani'
  | 'prophet-story'
  | 'order-number'
  | 'odd-one-out'
  | 'verse-count'
  | 'type-answer'
  | 'general'
  | 'hadith'
  | 'sahabah'

export const QUIZ_TYPE_LABELS: Record<QuizType, string> = {
  'multi-icon': 'Multi-Icon Combo',
  'ayah-clue': 'Ayah & Meaning',
  'audio-guess': 'Audio Recitation',
  'fill-blank': 'Fill in the Blank',
  'next-ayah': 'Next Ayah',
  'makki-madani': 'Makki vs Madani',
  'prophet-story': 'Prophet Story',
  'order-number': 'Surah Order',
  'odd-one-out': 'Odd One Out',
  'verse-count': 'Count & Meaning',
  'type-answer': 'Type Answer',
  general: 'General Quiz',
  hadith: 'Hadith & Evidence',
  sahabah: 'Sahabah Studies',
}

export type SurahMeta = {
  number: number
  name: string
  english: string
  revelation: Revelation
  verses: number
  juz: number
  icon: string
  tags: string[]
}

export type QuizQuestion = {
  key?: string
  type?: QuizType
  clue: string
  clues?: string[]
  prompt?: string
  arabic?: string
  translation?: string
  hint?: string
  audioUrl?: string
  options: string[]
  acceptedAnswers?: string[]
  answer: number
  explanation?: string
}

export function normalizeTypedAnswer(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(surah|surat|sura)\s+/i, '')
    .replace(/^(al|an|as|at|ar|az|ash|adh)[-\s]+/i, '')
    .replace(/^the\s+/i, '')
    .replace(/[^a-z0-9]/g, '')
}

function phoneticNormalize(value: string): string {
  return normalizeTypedAnswer(value)
    .replace(/ph/g, 'f')
    .replace(/dh/g, 'z')
    .replace(/th/g, 's')
    .replace(/q/g, 'k')
    .replace(/([aeiou])\1+/g, '$1')
    .replace(/(.)\1+/g, '$1')
    .replace(/h$/, '')
}

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0) return n
  if (n === 0) return m
  let prev = Array.from({ length: n + 1 }, (_, i) => i)
  let curr = new Array<number>(n + 1)
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    ;[prev, curr] = [curr, prev]
  }
  return prev[n]
}

export function isTypedAnswerMatch(input: string, candidates: string[]): boolean {
  const normIn = normalizeTypedAnswer(input)
  if (!normIn) return false
  const phonIn = phoneticNormalize(input)
  const isNumeric = /^\d+$/.test(normIn)

  for (const raw of candidates) {
    const normCand = normalizeTypedAnswer(raw)
    if (!normCand) continue
    if (normIn === normCand) return true
    if (isNumeric) continue

    const phonCand = phoneticNormalize(raw)
    if (phonIn && phonCand && phonIn === phonCand) return true

    const maxDist = normCand.length >= 8 ? 2 : normCand.length >= 4 ? 1 : 0
    if (maxDist > 0) {
      if (levenshtein(normIn, normCand) <= maxDist) return true
      if (phonIn && phonCand && levenshtein(phonIn, phonCand) <= maxDist) return true
    }
  }
  return false
}

export const CLUE_ICONS: string[] = [
  '🐜', '🐘', '🕷️', '🐝', '🌙', '☀️', '⛰️', '🌊',
  '🌿', '🐪', '🐄', '🕊️', '⭐', '📖', '🕌', '🌅',
  '🌌', '🌩️', '🔥', '💧', '🌾', '🫒', '🍇', '⚖️',
  '🛡️', '🧭', '⏳', '🗝️', '🏺', '⛵', '👑', '🐕',
]

export const SURAHS: SurahMeta[] = [
  { number: 1, name: 'Al-Fatihah', english: 'The Opening', revelation: 'Makki', verses: 7, juz: 1, icon: '📖', tags: ['foundational', 'opening'] },
  { number: 2, name: 'Al-Baqarah', english: 'The Cow', revelation: 'Madani', verses: 286, juz: 1, icon: '🐄', tags: ['animals', 'stories'] },
  { number: 3, name: 'Ali Imran', english: 'Family of Imran', revelation: 'Madani', verses: 200, juz: 3, icon: '🏡', tags: ['prophets', 'stories'] },
  { number: 4, name: 'An-Nisa', english: 'The Women', revelation: 'Madani', verses: 176, juz: 4, icon: '⚖️', tags: ['guidance'] },
  { number: 5, name: 'Al-Maidah', english: 'The Table Spread', revelation: 'Madani', verses: 120, juz: 6, icon: '🍽️', tags: ['stories'] },
  { number: 6, name: 'Al-Anam', english: 'The Cattle', revelation: 'Makki', verses: 165, juz: 7, icon: '🐑', tags: ['animals', 'nature'] },
  { number: 7, name: 'Al-Araf', english: 'The Heights', revelation: 'Makki', verses: 206, juz: 8, icon: '⛰️', tags: ['nature', 'stories'] },
  { number: 8, name: 'Al-Anfal', english: 'The Spoils of War', revelation: 'Madani', verses: 75, juz: 9, icon: '🛡️', tags: ['stories'] },
  { number: 9, name: 'At-Tawbah', english: 'The Repentance', revelation: 'Madani', verses: 129, juz: 10, icon: '🤲', tags: ['guidance'] },
  { number: 10, name: 'Yunus', english: 'Jonah', revelation: 'Makki', verses: 109, juz: 11, icon: '🐋', tags: ['prophets', 'animals'] },
  { number: 11, name: 'Hud', english: 'Hud', revelation: 'Makki', verses: 123, juz: 11, icon: '⛵', tags: ['prophets', 'stories'] },
  { number: 12, name: 'Yusuf', english: 'Joseph', revelation: 'Makki', verses: 111, juz: 12, icon: '🌾', tags: ['prophets', 'stories'] },
  { number: 13, name: 'Ar-Rad', english: 'The Thunder', revelation: 'Madani', verses: 43, juz: 13, icon: '🌩️', tags: ['nature'] },
  { number: 14, name: 'Ibrahim', english: 'Abraham', revelation: 'Makki', verses: 52, juz: 13, icon: '🌴', tags: ['prophets', 'nature'] },
  { number: 15, name: 'Al-Hijr', english: 'The Rocky Tract', revelation: 'Makki', verses: 99, juz: 14, icon: '🪨', tags: ['nature'] },
  { number: 16, name: 'An-Nahl', english: 'The Bee', revelation: 'Makki', verses: 128, juz: 14, icon: '🐝', tags: ['animals', 'nature'] },
  { number: 17, name: 'Al-Isra', english: 'The Night Journey', revelation: 'Makki', verses: 111, juz: 15, icon: '🕌', tags: ['stories'] },
  { number: 18, name: 'Al-Kahf', english: 'The Cave', revelation: 'Makki', verses: 110, juz: 15, icon: '🕳️', tags: ['stories'] },
  { number: 19, name: 'Maryam', english: 'Mary', revelation: 'Makki', verses: 98, juz: 16, icon: '🕊️', tags: ['prophets', 'stories'] },
  { number: 20, name: 'Taha', english: 'Ta-Ha', revelation: 'Makki', verses: 135, juz: 16, icon: '🦯', tags: ['prophets', 'stories'] },
  { number: 21, name: 'Al-Anbiya', english: 'The Prophets', revelation: 'Makki', verses: 112, juz: 17, icon: '🔥', tags: ['prophets', 'stories'] },
  { number: 22, name: 'Al-Hajj', english: 'The Pilgrimage', revelation: 'Madani', verses: 78, juz: 17, icon: '🕋', tags: ['guidance'] },
  { number: 23, name: 'Al-Muminun', english: 'The Believers', revelation: 'Makki', verses: 118, juz: 18, icon: '🧭', tags: ['guidance'] },
  { number: 24, name: 'An-Nur', english: 'The Light', revelation: 'Madani', verses: 64, juz: 18, icon: '💡', tags: ['nature', 'guidance'] },
  { number: 25, name: 'Al-Furqan', english: 'The Criterion', revelation: 'Makki', verses: 77, juz: 18, icon: '📏', tags: ['guidance'] },
  { number: 26, name: 'Ash-Shuara', english: 'The Poets', revelation: 'Makki', verses: 227, juz: 19, icon: '🪶', tags: ['stories'] },
  { number: 27, name: 'An-Naml', english: 'The Ant', revelation: 'Makki', verses: 93, juz: 19, icon: '🐜', tags: ['animals', 'stories'] },
  { number: 28, name: 'Al-Qasas', english: 'The Stories', revelation: 'Makki', verses: 88, juz: 20, icon: '📜', tags: ['stories'] },
  { number: 29, name: 'Al-Ankabut', english: 'The Spider', revelation: 'Makki', verses: 69, juz: 20, icon: '🕷️', tags: ['animals', 'nature'] },
  { number: 30, name: 'Ar-Rum', english: 'The Romans', revelation: 'Makki', verses: 60, juz: 21, icon: '🏛️', tags: ['stories'] },
  { number: 31, name: 'Luqman', english: 'Luqman', revelation: 'Makki', verses: 34, juz: 21, icon: '🌿', tags: ['guidance'] },
  { number: 32, name: 'As-Sajdah', english: 'The Prostration', revelation: 'Makki', verses: 30, juz: 21, icon: '🧎', tags: ['guidance'] },
  { number: 33, name: 'Al-Ahzab', english: 'The Combined Forces', revelation: 'Madani', verses: 73, juz: 21, icon: '🛡️', tags: ['stories'] },
  { number: 34, name: 'Saba', english: 'Sheba', revelation: 'Makki', verses: 54, juz: 22, icon: '🍇', tags: ['nature', 'stories'] },
  { number: 35, name: 'Fatir', english: 'The Originator', revelation: 'Makki', verses: 45, juz: 22, icon: '🌍', tags: ['nature'] },
  { number: 36, name: 'Ya-Sin', english: 'Ya-Sin', revelation: 'Makki', verses: 83, juz: 22, icon: '❤️', tags: ['foundational'] },
  { number: 37, name: 'As-Saffat', english: 'Those Ranged in Ranks', revelation: 'Makki', verses: 182, juz: 23, icon: '🌊', tags: ['prophets', 'stories'] },
  { number: 38, name: 'Sad', english: 'Sad', revelation: 'Makki', verses: 88, juz: 23, icon: '👑', tags: ['prophets', 'stories'] },
  { number: 39, name: 'Az-Zumar', english: 'The Groups', revelation: 'Makki', verses: 75, juz: 23, icon: '🚪', tags: ['guidance'] },
  { number: 40, name: 'Ghafir', english: 'The Forgiver', revelation: 'Makki', verses: 85, juz: 24, icon: '🤲', tags: ['guidance'] },
  { number: 41, name: 'Fussilat', english: 'Explained in Detail', revelation: 'Makki', verses: 54, juz: 24, icon: '📖', tags: ['guidance'] },
  { number: 42, name: 'Ash-Shura', english: 'Consultation', revelation: 'Makki', verses: 53, juz: 25, icon: '🤝', tags: ['guidance'] },
  { number: 43, name: 'Az-Zukhruf', english: 'Ornaments of Gold', revelation: 'Makki', verses: 89, juz: 25, icon: '🪙', tags: ['guidance'] },
  { number: 44, name: 'Ad-Dukhan', english: 'The Smoke', revelation: 'Makki', verses: 59, juz: 25, icon: '🌫️', tags: ['nature'] },
  { number: 45, name: 'Al-Jathiyah', english: 'The Kneeling', revelation: 'Makki', verses: 37, juz: 25, icon: '⏳', tags: ['guidance'] },
  { number: 46, name: 'Al-Ahqaf', english: 'The Sand Dunes', revelation: 'Makki', verses: 35, juz: 26, icon: '🏜️', tags: ['nature'] },
  { number: 47, name: 'Muhammad', english: 'Muhammad', revelation: 'Madani', verses: 38, juz: 26, icon: '🕌', tags: ['prophets'] },
  { number: 48, name: 'Al-Fath', english: 'The Victory', revelation: 'Madani', verses: 29, juz: 26, icon: '🏳️', tags: ['stories'] },
  { number: 49, name: 'Al-Hujurat', english: 'The Private Chambers', revelation: 'Madani', verses: 18, juz: 26, icon: '🏘️', tags: ['guidance'] },
  { number: 50, name: 'Qaf', english: 'Qaf', revelation: 'Makki', verses: 45, juz: 26, icon: '🌳', tags: ['nature'] },
  { number: 51, name: 'Adh-Dhariyat', english: 'The Winnowing Winds', revelation: 'Makki', verses: 60, juz: 26, icon: '💨', tags: ['nature'] },
  { number: 52, name: 'At-Tur', english: 'The Mount', revelation: 'Makki', verses: 49, juz: 27, icon: '🏔️', tags: ['nature'] },
  { number: 53, name: 'An-Najm', english: 'The Star', revelation: 'Makki', verses: 62, juz: 27, icon: '⭐', tags: ['nature'] },
  { number: 54, name: 'Al-Qamar', english: 'The Moon', revelation: 'Makki', verses: 55, juz: 27, icon: '🌙', tags: ['nature'] },
  { number: 55, name: 'Ar-Rahman', english: 'The Most Merciful', revelation: 'Madani', verses: 78, juz: 27, icon: '🌸', tags: ['nature'] },
  { number: 56, name: 'Al-Waqiah', english: 'The Inevitable', revelation: 'Makki', verses: 96, juz: 27, icon: '🌅', tags: ['guidance'] },
  { number: 57, name: 'Al-Hadid', english: 'The Iron', revelation: 'Madani', verses: 29, juz: 27, icon: '⚙️', tags: ['nature'] },
  { number: 58, name: 'Al-Mujadilah', english: 'The Pleading Woman', revelation: 'Madani', verses: 22, juz: 28, icon: '💬', tags: ['guidance'] },
  { number: 59, name: 'Al-Hashr', english: 'The Exile', revelation: 'Madani', verses: 24, juz: 28, icon: '🏔️', tags: ['stories'] },
  { number: 60, name: 'Al-Mumtahanah', english: 'She Who Is Examined', revelation: 'Madani', verses: 13, juz: 28, icon: '🧭', tags: ['guidance'] },
  { number: 61, name: 'As-Saf', english: 'The Ranks', revelation: 'Madani', verses: 14, juz: 28, icon: '🧱', tags: ['guidance'] },
  { number: 62, name: 'Al-Jumuah', english: 'Friday', revelation: 'Madani', verses: 11, juz: 28, icon: '🕌', tags: ['guidance'] },
  { number: 63, name: 'Al-Munafiqun', english: 'The Hypocrites', revelation: 'Madani', verses: 11, juz: 28, icon: '🎭', tags: ['guidance'] },
  { number: 64, name: 'At-Taghabun', english: 'Mutual Disillusion', revelation: 'Madani', verses: 18, juz: 28, icon: '⚖️', tags: ['guidance'] },
  { number: 65, name: 'At-Talaq', english: 'Divorce', revelation: 'Madani', verses: 12, juz: 28, icon: '📜', tags: ['guidance'] },
  { number: 66, name: 'At-Tahrim', english: 'The Prohibition', revelation: 'Madani', verses: 12, juz: 28, icon: '🔒', tags: ['guidance'] },
  { number: 67, name: 'Al-Mulk', english: 'The Sovereignty', revelation: 'Makki', verses: 30, juz: 29, icon: '👑', tags: ['foundational', 'nature'] },
  { number: 68, name: 'Al-Qalam', english: 'The Pen', revelation: 'Makki', verses: 52, juz: 29, icon: '✒️', tags: ['stories'] },
  { number: 69, name: 'Al-Haqqah', english: 'The Inevitable Reality', revelation: 'Makki', verses: 52, juz: 29, icon: '⚖️', tags: ['guidance'] },
  { number: 70, name: 'Al-Maarij', english: 'The Ascending Stairways', revelation: 'Makki', verses: 44, juz: 29, icon: '🪜', tags: ['guidance'] },
  { number: 71, name: 'Nuh', english: 'Noah', revelation: 'Makki', verses: 28, juz: 29, icon: '⛵', tags: ['prophets', 'stories'] },
  { number: 72, name: 'Al-Jinn', english: 'The Jinn', revelation: 'Makki', verses: 28, juz: 29, icon: '🌌', tags: ['stories'] },
  { number: 73, name: 'Al-Muzzammil', english: 'The Enshrouded One', revelation: 'Makki', verses: 20, juz: 29, icon: '🧥', tags: ['prophets'] },
  { number: 74, name: 'Al-Muddaththir', english: 'The Cloaked One', revelation: 'Makki', verses: 56, juz: 29, icon: '🌙', tags: ['prophets'] },
  { number: 75, name: 'Al-Qiyamah', english: 'The Resurrection', revelation: 'Makki', verses: 40, juz: 29, icon: '⏳', tags: ['guidance'] },
  { number: 76, name: 'Al-Insan', english: 'Humankind', revelation: 'Madani', verses: 31, juz: 29, icon: '💧', tags: ['guidance'] },
  { number: 77, name: 'Al-Mursalat', english: 'Those Sent Forth', revelation: 'Makki', verses: 50, juz: 29, icon: '🌬️', tags: ['nature'] },
  { number: 78, name: 'An-Naba', english: 'The Great News', revelation: 'Makki', verses: 40, juz: 30, icon: '📰', tags: ['juz-amma', 'nature'] },
  { number: 79, name: 'An-Naziat', english: 'Those Who Drag Forth', revelation: 'Makki', verses: 46, juz: 30, icon: '🌌', tags: ['juz-amma'] },
  { number: 80, name: 'Abasa', english: 'He Frowned', revelation: 'Makki', verses: 42, juz: 30, icon: '🫒', tags: ['juz-amma', 'nature'] },
  { number: 81, name: 'At-Takwir', english: 'The Overthrowing', revelation: 'Makki', verses: 29, juz: 30, icon: '☀️', tags: ['juz-amma', 'nature'] },
  { number: 82, name: 'Al-Infitar', english: 'The Cleaving', revelation: 'Makki', verses: 19, juz: 30, icon: '🌠', tags: ['juz-amma', 'nature'] },
  { number: 83, name: 'Al-Mutaffifin', english: 'Those Who Give Less', revelation: 'Makki', verses: 36, juz: 30, icon: '⚖️', tags: ['juz-amma', 'guidance'] },
  { number: 84, name: 'Al-Inshiqaq', english: 'The Splitting Asunder', revelation: 'Makki', verses: 25, juz: 30, icon: '🌅', tags: ['juz-amma', 'nature'] },
  { number: 85, name: 'Al-Buruj', english: 'The Constellations', revelation: 'Makki', verses: 22, juz: 30, icon: '🌌', tags: ['juz-amma', 'nature'] },
  { number: 86, name: 'At-Tariq', english: 'The Nightcomer', revelation: 'Makki', verses: 17, juz: 30, icon: '⭐', tags: ['juz-amma', 'nature'] },
  { number: 87, name: 'Al-Ala', english: 'The Most High', revelation: 'Makki', verses: 19, juz: 30, icon: '⛰️', tags: ['juz-amma'] },
  { number: 88, name: 'Al-Ghashiyah', english: 'The Overwhelming', revelation: 'Makki', verses: 26, juz: 30, icon: '🐪', tags: ['juz-amma', 'animals'] },
  { number: 89, name: 'Al-Fajr', english: 'The Dawn', revelation: 'Makki', verses: 30, juz: 30, icon: '🌅', tags: ['juz-amma', 'nature'] },
  { number: 90, name: 'Al-Balad', english: 'The City', revelation: 'Makki', verses: 20, juz: 30, icon: '🏙️', tags: ['juz-amma'] },
  { number: 91, name: 'Ash-Shams', english: 'The Sun', revelation: 'Makki', verses: 15, juz: 30, icon: '☀️', tags: ['juz-amma', 'nature'] },
  { number: 92, name: 'Al-Layl', english: 'The Night', revelation: 'Makki', verses: 21, juz: 30, icon: '🌃', tags: ['juz-amma', 'nature'] },
  { number: 93, name: 'Ad-Duha', english: 'The Morning Brightness', revelation: 'Makki', verses: 11, juz: 30, icon: '🌤️', tags: ['juz-amma', 'nature'] },
  { number: 94, name: 'Ash-Sharh', english: 'The Relief', revelation: 'Makki', verses: 8, juz: 30, icon: '🌱', tags: ['juz-amma'] },
  { number: 95, name: 'At-Tin', english: 'The Fig', revelation: 'Makki', verses: 8, juz: 30, icon: '🫒', tags: ['juz-amma', 'nature'] },
  { number: 96, name: 'Al-Alaq', english: 'The Clot', revelation: 'Makki', verses: 19, juz: 30, icon: '📖', tags: ['juz-amma', 'foundational'] },
  { number: 97, name: 'Al-Qadr', english: 'The Night of Decree', revelation: 'Makki', verses: 5, juz: 30, icon: '🌙', tags: ['juz-amma'] },
  { number: 98, name: 'Al-Bayyinah', english: 'The Clear Proof', revelation: 'Madani', verses: 8, juz: 30, icon: '📜', tags: ['juz-amma'] },
  { number: 99, name: 'Az-Zalzalah', english: 'The Earthquake', revelation: 'Madani', verses: 8, juz: 30, icon: '🌍', tags: ['juz-amma', 'nature'] },
  { number: 100, name: 'Al-Adiyat', english: 'The Coursers', revelation: 'Makki', verses: 11, juz: 30, icon: '🐎', tags: ['juz-amma', 'animals'] },
  { number: 101, name: 'Al-Qariah', english: 'The Striking Hour', revelation: 'Makki', verses: 11, juz: 30, icon: '⏳', tags: ['juz-amma'] },
  { number: 102, name: 'At-Takathur', english: 'Rivalry in Increase', revelation: 'Makki', verses: 8, juz: 30, icon: '🪙', tags: ['juz-amma'] },
  { number: 103, name: 'Al-Asr', english: 'The Time', revelation: 'Makki', verses: 3, juz: 30, icon: '⌛', tags: ['juz-amma', 'foundational'] },
  { number: 104, name: 'Al-Humazah', english: 'The Slanderer', revelation: 'Makki', verses: 9, juz: 30, icon: '🔥', tags: ['juz-amma'] },
  { number: 105, name: 'Al-Fil', english: 'The Elephant', revelation: 'Makki', verses: 5, juz: 30, icon: '🐘', tags: ['juz-amma', 'animals', 'stories'] },
  { number: 106, name: 'Quraysh', english: 'Quraysh', revelation: 'Makki', verses: 4, juz: 30, icon: '🐪', tags: ['juz-amma', 'stories'] },
  { number: 107, name: 'Al-Maun', english: 'Small Kindnesses', revelation: 'Makki', verses: 7, juz: 30, icon: '🏺', tags: ['juz-amma', 'guidance'] },
  { number: 108, name: 'Al-Kawthar', english: 'Abundance', revelation: 'Makki', verses: 3, juz: 30, icon: '💧', tags: ['juz-amma', 'nature'] },
  { number: 109, name: 'Al-Kafirun', english: 'The Disbelievers', revelation: 'Makki', verses: 6, juz: 30, icon: '🛡️', tags: ['juz-amma'] },
  { number: 110, name: 'An-Nasr', english: 'The Divine Support', revelation: 'Madani', verses: 3, juz: 30, icon: '🏳️', tags: ['juz-amma'] },
  { number: 111, name: 'Al-Masad', english: 'The Palm Fiber', revelation: 'Makki', verses: 5, juz: 30, icon: '🔥', tags: ['juz-amma'] },
  { number: 112, name: 'Al-Ikhlas', english: 'Sincerity', revelation: 'Makki', verses: 4, juz: 30, icon: '☝️', tags: ['juz-amma', 'foundational'] },
  { number: 113, name: 'Al-Falaq', english: 'The Daybreak', revelation: 'Makki', verses: 5, juz: 30, icon: '🌅', tags: ['juz-amma', 'nature'] },
  { number: 114, name: 'An-Nas', english: 'Mankind', revelation: 'Makki', verses: 6, juz: 30, icon: '🤲', tags: ['juz-amma', 'foundational'] },
]

export type GeneratorCategory =
  | 'all'
  | 'all-mixed'
  | 'islamic-studies'
  | 'ramadan-fiqh'
  | 'juz-amma'
  | 'animals'
  | 'nature'
  | 'prophets'
  | 'makki'
  | 'madani'
  | 'general-all'
  | 'general-math'
  | 'general-english'
  | 'general-affairs'
  | 'hadith-all'
  | 'hadith-character'
  | 'hadith-worship'
  | 'sahabah-all'
  | 'sahabah-caliphs'
  | 'sahabah-heroes'

export type GeneratorMode = 'mixed' | QuizType

export const QURAN_QUIZ_TYPES: QuizType[] = [
  'multi-icon',
  'ayah-clue',
  'audio-guess',
  'fill-blank',
  'next-ayah',
  'makki-madani',
  'prophet-story',
  'order-number',
  'odd-one-out',
  'verse-count',
  'type-answer',
]

export const ALL_QUIZ_TYPES: QuizType[] = [...QURAN_QUIZ_TYPES, 'general', 'hadith', 'sahabah']

export function getGlobalAyahNumber(surahNumber: number, ayahNumber: number): number {
  let offset = 0
  for (let i = 0; i < SURAHS.length && SURAHS[i].number < surahNumber; i += 1) {
    offset += SURAHS[i].verses
  }
  return offset + ayahNumber
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function pickUniqueStrings(target: string, pool: string[], count: number): string[] {
  const seen = new Set<string>([target])
  const out: string[] = []
  for (const item of shuffle(pool)) {
    if (!seen.has(item)) {
      seen.add(item)
      out.push(item)
      if (out.length >= count) break
    }
  }
  return out
}

function filterPool(sourceList: SurahMeta[], category: GeneratorCategory): SurahMeta[] {
  if (category === 'juz-amma') return sourceList.filter(s => s.juz === 30)
  if (category === 'makki') return sourceList.filter(s => s.revelation === 'Makki')
  if (category === 'madani') return sourceList.filter(s => s.revelation === 'Madani')
  if (category !== 'all') {
    const tagged = sourceList.filter(s => s.tags.includes(category))
    if (tagged.length >= 4) return tagged
  }
  return sourceList
}

type GeneratorState = {
  combos: typeof MULTI_ICON_COMBOS
  ayahs: typeof AYAH_BANK
  nextAyahs: typeof AYAH_BANK
  prophets: typeof PROPHET_STORIES
  pool: SurahMeta[]
  anchors: number[]
  madani: SurahMeta[]
  nonJuz30: SurahMeta[]
  nonAnimals: SurahMeta[]
  cursors: Record<string, number>
  usedSurahs: Set<number>
  usedAyahs: Set<string>
}

function prioritizeUnseen<T>(
  items: T[],
  getKey: (item: T) => string,
  excludeSet: Set<string>
): T[] {
  if (excludeSet.size === 0) return shuffle(items)
  const unseen: T[] = []
  const seen: T[] = []
  for (const item of items) {
    if (excludeSet.has(getKey(item))) seen.push(item)
    else unseen.push(item)
  }
  return [...shuffle(unseen), ...shuffle(seen)]
}

function createGeneratorState(
  pool: SurahMeta[],
  allSurahs: SurahMeta[],
  excludeSet: Set<string>,
  extraAyahs: AyahEntry[] = []
): GeneratorState {
  const poolNums = new Set(pool.map(s => s.number))
  const seenAyahIds = new Set<string>()
  const mergedAyahs: AyahEntry[] = []
  for (const a of [...extraAyahs, ...AYAH_BANK]) {
    const id = `${a.surahNumber}:${a.ayahNumber}`
    if (!seenAyahIds.has(id)) {
      seenAyahIds.add(id)
      mergedAyahs.push(a)
    }
  }
  const combosInPool = MULTI_ICON_COMBOS.filter(c => poolNums.has(c.surahNumber))
  const ayahsInPool = mergedAyahs.filter(a => poolNums.has(a.surahNumber))
  const nextAll = mergedAyahs.filter(
    a => a.nextTranslation && a.nextDistractors && a.nextDistractors.length >= 3
  )
  const nextInPool = nextAll.filter(a => poolNums.has(a.surahNumber))
  const prophetsInPool = PROPHET_STORIES.filter(p => poolNums.has(p.surahNumber))

  const anchorIndices = Array.from({ length: Math.max(0, allSurahs.length - 1) }, (_, i) => i)

  const surahIsExcluded = (s: SurahMeta) =>
    excludeSet.has(`makki-madani:${s.number}`) ||
    excludeSet.has(`order-number:num:${s.number}`) ||
    excludeSet.has(`verse-count:count:${s.number}`) ||
    excludeSet.has(`verse-count:meaning:${s.number}`)

  const ayahIsExcluded = (a: AyahEntry) =>
    excludeSet.has(`ayah-clue:${a.surahNumber}:${a.ayahNumber}`) ||
    excludeSet.has(`audio-guess:${a.surahNumber}:${a.ayahNumber}`) ||
    excludeSet.has(`fill-blank:${a.surahNumber}:${a.ayahNumber}`)

  return {
    combos: prioritizeUnseen(
      combosInPool.length > 0 ? combosInPool : MULTI_ICON_COMBOS,
      c => `multi-icon:${c.surahNumber}`,
      excludeSet
    ),
    ayahs: prioritizeUnseen(
      ayahsInPool.length > 0 ? ayahsInPool : mergedAyahs,
      a => (ayahIsExcluded(a) ? '__seen__' : `ayah:${a.surahNumber}:${a.ayahNumber}`),
      new Set(['__seen__'])
    ),
    nextAyahs: prioritizeUnseen(
      nextInPool.length > 0 ? nextInPool : nextAll,
      a => `next-ayah:${a.surahNumber}:${a.ayahNumber}`,
      excludeSet
    ),
    prophets: prioritizeUnseen(
      prophetsInPool.length > 0 ? prophetsInPool : PROPHET_STORIES,
      p => `prophet-story:${p.surahNumber}`,
      excludeSet
    ),
    pool: prioritizeUnseen(
      pool,
      s => (surahIsExcluded(s) ? '__seen__' : `surah:${s.number}`),
      new Set(['__seen__'])
    ),
    anchors: prioritizeUnseen(
      anchorIndices,
      aIdx => `order-number:after:${allSurahs[aIdx].number}`,
      excludeSet
    ),
    madani: prioritizeUnseen(
      allSurahs.filter(s => s.revelation === 'Madani'),
      s => `odd-one-out:0:${s.number}`,
      excludeSet
    ),
    nonJuz30: prioritizeUnseen(
      allSurahs.filter(s => s.juz < 28),
      s => `odd-one-out:1:${s.number}`,
      excludeSet
    ),
    nonAnimals: prioritizeUnseen(
      allSurahs.filter(s => !s.tags.includes('animals')),
      s => `odd-one-out:2:${s.number}`,
      excludeSet
    ),
    cursors: {},
    usedSurahs: new Set<number>(),
    usedAyahs: new Set<string>(),
  }
}

function takeFromPool<T>(
  state: GeneratorState,
  key: string,
  list: T[],
  isUsed?: (item: T) => boolean
): T {
  const start = state.cursors[key] ?? 0
  if (isUsed) {
    for (let offset = 0; offset < list.length; offset += 1) {
      const idx = (start + offset) % list.length
      const item = list[idx]
      if (!isUsed(item)) {
        state.cursors[key] = (idx + 1) % list.length
        return item
      }
    }
  }
  const item = list[start % list.length]
  state.cursors[key] = (start + 1) % list.length
  return item
}

function buildQuestionForMode(
  mode: QuizType,
  idx: number,
  state: GeneratorState,
  allSurahs: SurahMeta[],
  avoidCrossModeSurahDupes: boolean
): QuizQuestion {
  const byNumber = (n: number) => allSurahs.find(s => s.number === n)
  const formatCtx = (s?: SurahMeta) =>
    s ? `Surah ${s.name} (${s.number}) · ${s.revelation} · ${s.verses} verses — "${s.english}" (Juz ${s.juz}).` : undefined

  if (mode === 'multi-icon') {
    const picked = takeFromPool(
      state,
      'combos',
      state.combos,
      avoidCrossModeSurahDupes ? c => state.usedSurahs.has(c.surahNumber) : undefined
    )
    state.usedSurahs.add(picked.surahNumber)
    const target = byNumber(picked.surahNumber)
    const distractors = pickUniqueStrings(
      picked.surahName,
      allSurahs.map(s => s.name),
      3
    )
    const options = shuffle([picked.surahName, ...distractors])
    return {
      key: `multi-icon:${picked.surahNumber}`,
      type: 'multi-icon',
      clue: picked.clues.join(' '),
      clues: [...picked.clues],
      prompt: 'Combine the clues — which Surah is this?',
      hint: picked.hint,
      options,
      answer: options.indexOf(picked.surahName),
      explanation: formatCtx(target),
    }
  }

  if (mode === 'ayah-clue') {
    const picked = takeFromPool(state, 'ayahs', state.ayahs, a =>
      state.usedAyahs.has(`${a.surahNumber}:${a.ayahNumber}`) ||
      (avoidCrossModeSurahDupes && state.usedSurahs.has(a.surahNumber))
    )
    state.usedAyahs.add(`${picked.surahNumber}:${picked.ayahNumber}`)
    state.usedSurahs.add(picked.surahNumber)
    const target = byNumber(picked.surahNumber)
    const distractors = pickUniqueStrings(
      picked.surahName,
      allSurahs.map(s => s.name),
      3
    )
    const options = shuffle([picked.surahName, ...distractors])
    return {
      key: `ayah-clue:${picked.surahNumber}:${picked.ayahNumber}`,
      type: 'ayah-clue',
      clue: 'book',
      prompt: 'Which Surah is this Ayah from?',
      arabic: picked.arabic,
      translation: picked.translation,
      hint: picked.hint,
      options,
      answer: options.indexOf(picked.surahName),
      explanation: `Ayah ${picked.surahNumber}:${picked.ayahNumber} — ${formatCtx(target)}`,
    }
  }

  if (mode === 'audio-guess') {
    const picked = takeFromPool(state, 'audio', state.ayahs, a =>
      state.usedAyahs.has(`${a.surahNumber}:${a.ayahNumber}`) ||
      (avoidCrossModeSurahDupes && state.usedSurahs.has(a.surahNumber))
    )
    state.usedAyahs.add(`${picked.surahNumber}:${picked.ayahNumber}`)
    state.usedSurahs.add(picked.surahNumber)
    const globalNum = getGlobalAyahNumber(picked.surahNumber, picked.ayahNumber)
    const target = byNumber(picked.surahNumber)
    const distractors = pickUniqueStrings(
      picked.surahName,
      allSurahs.map(s => s.name),
      3
    )
    const options = shuffle([picked.surahName, ...distractors])
    return {
      key: `audio-guess:${picked.surahNumber}:${picked.ayahNumber}`,
      type: 'audio-guess',
      clue: 'headphones',
      prompt: 'Listen to the recitation — which Surah is it?',
      hint: picked.hint,
      audioUrl: `https://cdn.islamic.network/quran/audio/64/ar.alafasy/${globalNum}.mp3`,
      options,
      answer: options.indexOf(picked.surahName),
      explanation: `${picked.arabic} — "${picked.translation}" (${picked.surahNumber}:${picked.ayahNumber}, ${target?.revelation ?? ''}).`,
    }
  }

  if (mode === 'fill-blank') {
    const picked = takeFromPool(state, 'fill', state.ayahs, a =>
      state.usedAyahs.has(`${a.surahNumber}:${a.ayahNumber}`) ||
      (avoidCrossModeSurahDupes && state.usedSurahs.has(a.surahNumber))
    )
    state.usedAyahs.add(`${picked.surahNumber}:${picked.ayahNumber}`)
    state.usedSurahs.add(picked.surahNumber)
    const options = shuffle([picked.blankAnswer, ...picked.blankDistractors.slice(0, 3)])
    return {
      key: `fill-blank:${picked.surahNumber}:${picked.ayahNumber}`,
      type: 'fill-blank',
      clue: 'pen',
      prompt: 'Fill in the missing word from this Ayah:',
      translation: picked.blankPrompt,
      hint: `From Surah ${picked.surahName} (${picked.surahNumber}:${picked.ayahNumber})`,
      options,
      answer: options.indexOf(picked.blankAnswer),
      explanation: `"${picked.translation}" — Surah ${picked.surahName} (${picked.surahNumber}:${picked.ayahNumber}).`,
    }
  }

  if (mode === 'next-ayah') {
    const picked = takeFromPool(state, 'next', state.nextAyahs, a =>
      state.usedAyahs.has(`${a.surahNumber}:${a.ayahNumber}`) ||
      (avoidCrossModeSurahDupes && state.usedSurahs.has(a.surahNumber))
    )
    state.usedAyahs.add(`${picked.surahNumber}:${picked.ayahNumber}`)
    state.usedSurahs.add(picked.surahNumber)
    const options = shuffle([picked.nextTranslation!, ...picked.nextDistractors!.slice(0, 3)])
    return {
      key: `next-ayah:${picked.surahNumber}:${picked.ayahNumber}`,
      type: 'next-ayah',
      clue: 'arrow',
      prompt: 'Which Ayah comes immediately next?',
      arabic: picked.arabic,
      translation: `"${picked.translation}"`,
      hint: `Surah ${picked.surahName} (${picked.surahNumber}:${picked.ayahNumber})`,
      options,
      answer: options.indexOf(picked.nextTranslation!),
      explanation: `Next verse (${picked.surahNumber}:${picked.ayahNumber + 1}): ${picked.nextArabic ?? ''} — "${picked.nextTranslation}".`,
    }
  }

  if (mode === 'makki-madani') {
    const target = takeFromPool(state, 'pool', state.pool, s => state.usedSurahs.has(s.number))
    state.usedSurahs.add(target.number)
    const options = ['Makki', 'Madani']
    return {
      key: `makki-madani:${target.number}`,
      type: 'makki-madani',
      clue: target.icon,
      prompt: `Was Surah ${target.name} revealed as Makki or Madani?`,
      hint: `Surah #${target.number} · ${target.verses} verses · "${target.english}"`,
      options,
      answer: target.revelation === 'Makki' ? 0 : 1,
      explanation: formatCtx(target),
    }
  }

  if (mode === 'prophet-story') {
    const picked = takeFromPool(
      state,
      'prophets',
      state.prophets,
      avoidCrossModeSurahDupes ? p => state.usedSurahs.has(p.surahNumber) : undefined
    )
    state.usedSurahs.add(picked.surahNumber)
    const distractors = pickUniqueStrings(
      picked.surahName,
      allSurahs.map(s => s.name),
      3
    )
    const options = shuffle([picked.surahName, ...distractors])
    return {
      key: `prophet-story:${picked.surahNumber}`,
      type: 'prophet-story',
      clue: picked.clue,
      prompt: picked.prompt,
      options,
      answer: options.indexOf(picked.surahName),
      explanation: picked.explanation,
    }
  }

  if (mode === 'order-number') {
    const askAfter = idx % 2 === 0
    if (askAfter) {
      const anchorIdx = takeFromPool(state, 'anchors', state.anchors, aIdx =>
        state.usedSurahs.has(allSurahs[aIdx + 1].number)
      )
      const anchor = allSurahs[anchorIdx]
      const nextSurah = allSurahs[anchorIdx + 1]
      state.usedSurahs.add(nextSurah.number)
      const distractors = pickUniqueStrings(
        nextSurah.name,
        allSurahs.map(s => s.name),
        3
      )
      const options = shuffle([nextSurah.name, ...distractors])
      return {
        key: `order-number:after:${anchor.number}`,
        type: 'order-number',
        clue: `#${anchor.number} → ?`,
        prompt: `Which Surah comes immediately after ${anchor.name} (#${anchor.number})?`,
        hint: `Look at Juz ${nextSurah.juz}`,
        options,
        answer: options.indexOf(nextSurah.name),
        explanation: `${nextSurah.name} is Surah #${nextSurah.number} ("${nextSurah.english}"), right after ${anchor.name} (#${anchor.number}).`,
      }
    }
    const target = takeFromPool(state, 'pool', state.pool, s => state.usedSurahs.has(s.number))
    state.usedSurahs.add(target.number)
    const distractors = pickUniqueStrings(
      target.name,
      allSurahs.map(s => s.name),
      3
    )
    const options = shuffle([target.name, ...distractors])
    return {
      key: `order-number:num:${target.number}`,
      type: 'order-number',
      clue: `#${target.number}`,
      prompt: `Which Surah is number ${target.number} in the Mushaf?`,
      hint: `${target.revelation} · ${target.verses} verses`,
      options,
      answer: options.indexOf(target.name),
      explanation: formatCtx(target),
    }
  }

  if (mode === 'odd-one-out') {
    const variant = idx % 3
    if (variant === 0) {
      const makki = shuffle(allSurahs.filter(s => s.revelation === 'Makki')).slice(0, 3)
      const madani = takeFromPool(state, 'madani', state.madani, s => state.usedSurahs.has(s.number))
      state.usedSurahs.add(madani.number)
      const options = shuffle([...makki.map(s => s.name), madani.name])
      return {
        key: `odd-one-out:0:${madani.number}`,
        type: 'odd-one-out',
        clue: 'scale',
        prompt: 'Odd One Out: Which Surah is revealed differently from the other three?',
        hint: 'Think Makki vs. Madani',
        options,
        answer: options.indexOf(madani.name),
        explanation: `${madani.name} is Madani, while ${makki.map(s => s.name).join(', ')} are all Makki.`,
      }
    }
    if (variant === 1) {
      const juz30 = shuffle(allSurahs.filter(s => s.juz === 30)).slice(0, 3)
      const other = takeFromPool(state, 'nonJuz30', state.nonJuz30, s => state.usedSurahs.has(s.number))
      state.usedSurahs.add(other.number)
      const options = shuffle([...juz30.map(s => s.name), other.name])
      return {
        key: `odd-one-out:1:${other.number}`,
        type: 'odd-one-out',
        clue: 'compass',
        prompt: 'Odd One Out: Which Surah is NOT in Juz Amma (Juz 30)?',
        options,
        answer: options.indexOf(other.name),
        explanation: `${other.name} is in Juz ${other.juz}, while ${juz30.map(s => s.name).join(', ')} are all in Juz 30.`,
      }
    }
    const animals = shuffle(allSurahs.filter(s => s.tags.includes('animals'))).slice(0, 3)
    const nonAnimal = takeFromPool(state, 'nonAnimals', state.nonAnimals, s => state.usedSurahs.has(s.number))
    state.usedSurahs.add(nonAnimal.number)
    const options = shuffle([...animals.map(s => s.name), nonAnimal.name])
    return {
      key: `odd-one-out:2:${nonAnimal.number}`,
      type: 'odd-one-out',
      clue: 'search',
      prompt: 'Odd One Out: Which Surah is NOT named after an animal/creature?',
      options,
      answer: options.indexOf(nonAnimal.name),
      explanation: `${nonAnimal.name} means "${nonAnimal.english}", while the other three are named after creatures.`,
    }
  }

  if (mode === 'type-answer') {
    const picked = takeFromPool(
      state,
      'combos',
      state.combos,
      avoidCrossModeSurahDupes ? c => state.usedSurahs.has(c.surahNumber) : undefined
    )
    state.usedSurahs.add(picked.surahNumber)
    const target = byNumber(picked.surahNumber)
    const bareName = picked.surahName.replace(/^(Al|An|As|At|Ar|Az|Ash|Adh)-/i, '')
    const accepted = Array.from(
      new Set([
        picked.surahName,
        picked.surahName.replace(/-/g, ' '),
        bareName,
        String(picked.surahNumber),
        ...(target ? [target.english] : []),
      ])
    )
    return {
      key: `type-answer:${picked.surahNumber}`,
      type: 'type-answer',
      clue: picked.clues.join(' '),
      clues: [...picked.clues],
      prompt: 'Type the Surah name, English meaning, or number:',
      hint: picked.hint,
      options: [picked.surahName],
      acceptedAnswers: accepted,
      answer: 0,
      explanation: formatCtx(target),
    }
  }

  // verse-count (alternates between verse count & English meaning)
  const target = takeFromPool(state, 'pool', state.pool, s => state.usedSurahs.has(s.number))
  state.usedSurahs.add(target.number)
  if (idx % 2 === 0) {
    const offsets = shuffle([-12, -5, -2, 2, 4, 7, 11, 15]).filter(o => target.verses + o > 1)
    const wrongCounts = offsets.slice(0, 3).map(o => `${target.verses + o} verses`)
    const correctLabel = `${target.verses} verses`
    const options = shuffle([correctLabel, ...wrongCounts])
    return {
      key: `verse-count:count:${target.number}`,
      type: 'verse-count',
      clue: `${target.icon}`,
      prompt: `How many verses (ayahs) are in Surah ${target.name}?`,
      hint: `Surah #${target.number} · "${target.english}"`,
      options,
      answer: options.indexOf(correctLabel),
      explanation: formatCtx(target),
    }
  }

  const distractors = pickUniqueStrings(
    target.english,
    allSurahs.map(s => s.english),
    3
  )
  const options = shuffle([target.english, ...distractors])
  return {
    key: `verse-count:meaning:${target.number}`,
    type: 'verse-count',
    clue: target.icon,
    prompt: `What is the English meaning of Surah ${target.name}?`,
    hint: `Surah #${target.number} · ${target.verses} verses`,
    options,
    answer: options.indexOf(target.english),
    explanation: formatCtx(target),
  }
}

export function generateQuestions({
  count = 10,
  category = 'all',
  mode = 'mixed',
  sourceList = SURAHS,
  excludeKeys = [],
  extraAyahs = [],
}: {
  count?: number
  category?: GeneratorCategory
  mode?: GeneratorMode
  sourceList?: SurahMeta[]
  excludeKeys?: string[]
  extraAyahs?: AyahEntry[]
}): QuizQuestion[] {
  const safeCount = Math.max(1, Math.min(50, Math.floor(count)))
  const pool = filterPool(sourceList, category)
  const excludeSet = new Set(excludeKeys)
  const state = createGeneratorState(pool, sourceList, excludeSet, extraAyahs)
  const results: QuizQuestion[] = []
  const sessionKeys = new Set<string>()
  const avoidCrossModeSurahDupes = mode === 'mixed'

  const fallbackModes: QuizType[] = [
    'makki-madani',
    'order-number',
    'verse-count',
    'odd-one-out',
    'multi-icon',
    'ayah-clue',
    'audio-guess',
    'fill-blank',
    'prophet-story',
    'next-ayah',
    'type-answer',
  ]

  for (let i = 0; i < safeCount; i += 1) {
    const primaryMode: QuizType =
      mode === 'mixed' ? QURAN_QUIZ_TYPES[i % QURAN_QUIZ_TYPES.length] : mode

    let picked: QuizQuestion | null = null
    // Try primary mode a few times to get a strictly unique key within this deck
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = buildQuestionForMode(
        primaryMode,
        i + attempt,
        state,
        sourceList,
        avoidCrossModeSurahDupes
      )
      const cKey = candidate.key ?? `${candidate.type}:${candidate.prompt}`
      if (!sessionKeys.has(cKey)) {
        picked = candidate
        sessionKeys.add(cKey)
        break
      }
    }

    // If a narrow mode's pool is exhausted, fall back seamlessly to unseen questions from other modes
    if (!picked) {
      for (const fbMode of fallbackModes) {
        for (let attempt = 0; attempt < 16; attempt += 1) {
          const candidate = buildQuestionForMode(
            fbMode,
            i + attempt,
            state,
            sourceList,
            false
          )
          const cKey = candidate.key ?? `${candidate.type}:${candidate.prompt}`
          if (!sessionKeys.has(cKey)) {
            picked = candidate
            sessionKeys.add(cKey)
            break
          }
        }
        if (picked) break
      }
    }

    if (picked) {
      results.push(picked)
    }
  }

  return results
}

const normalizeSurahKey = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, '')

export function lookupSurahContext(
  surahName: string
): (SurahMeta & { summary: string }) | null {
  const target = normalizeSurahKey(surahName)
  if (!target) return null
  const match = SURAHS.find(s => normalizeSurahKey(s.name) === target)
  if (!match) return null
  return {
    ...match,
    summary: `Surah ${match.name} (${match.number}) · ${match.revelation} · ${match.verses} verses — "${match.english}" (Juz ${match.juz}).`,
  }
}
