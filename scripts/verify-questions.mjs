import fs from 'node:fs'
import { registerHooks } from 'node:module'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const STORE_MOCK_URL = 'data:text/javascript,export function getStore(){return{get:async()=>null,set:async()=>{}}}'

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/lib/game/store') {
      return { url: STORE_MOCK_URL, shortCircuit: true }
    }
    if (specifier.startsWith('@/')) {
      const target = path.join(ROOT, 'src', specifier.slice(2))
      for (const candidate of [target, `${target}.ts`, `${target}.tsx`, path.join(target, 'index.ts')]) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { url: pathToFileURL(candidate).href, shortCircuit: true }
        }
      }
    }
    return nextResolve(specifier, context)
  },
})

const norm = s =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

const optNorm = s => norm(s)

const errors = []
const globalKeys = new Map()

function registerKey(key, source) {
  if (!key || typeof key !== 'string' || !key.trim()) {
    errors.push(`[${source}] Missing/empty key`)
    return
  }
  if (globalKeys.has(key)) {
    errors.push(`[${source}] Duplicate key "${key}" (already in ${globalKeys.get(key)})`)
    return
  }
  globalKeys.set(key, source)
}

function validateMcqBank(entries, name) {
  const prompts = new Map()
  for (let i = 0; i < entries.length; i += 1) {
    const e = entries[i]
    const label = `${name}[${i}]:${e?.key ?? 'unknown'}`
    registerKey(e?.key, name)

    if (!e?.prompt || !String(e.prompt).trim()) {
      errors.push(`[${label}] Missing prompt`)
    } else {
      const pBase = norm(e.prompt)
      const isGenericStem =
        pBase === 'which word is spelled correctly?' ||
        pBase === 'which spelling is correct?' ||
        pBase === 'choose the correct sentence:'
      const p = isGenericStem && Array.isArray(e.options)
        ? `${pBase}::${[...e.options].map(optNorm).sort().join('|')}`
        : pBase
      if (prompts.has(p)) {
        errors.push(`[${label}] Duplicate prompt (matches ${prompts.get(p)})`)
      } else {
        prompts.set(p, label)
      }
    }

    if (!Array.isArray(e?.options) || e.options.length !== 4) {
      errors.push(`[${label}] Must have exactly 4 options`)
    } else {
      const seenOpts = new Set()
      for (const opt of e.options) {
        const cleaned = optNorm(opt)
        if (!cleaned) errors.push(`[${label}] Empty option`)
        if (seenOpts.has(cleaned)) errors.push(`[${label}] Duplicate option "${opt}"`)
        seenOpts.add(cleaned)
      }
    }

    if (!Number.isInteger(e?.answer) || e.answer < 0 || e.answer > 3) {
      errors.push(`[${label}] Invalid answer index: ${e?.answer}`)
    }

    if (!e?.explanation || !String(e.explanation).trim()) {
      errors.push(`[${label}] Missing explanation`)
    }
  }
}

const { SURAHS } = await import('@/lib/game/surahs')
const { MULTI_ICON_COMBOS, AYAH_BANK, PROPHET_STORIES } = await import('@/lib/game/ayah-bank')
const { HADITH_BANK, RAMADAN_FIQH_BANK, SAHABAH_BANK } = await import('@/lib/game/islamic-studies')
const { ENGLISH_BANK, CURRENT_AFFAIRS_BANK } = await import('@/lib/game/general-questions')

const surahByNum = new Map(SURAHS.map(s => [s.number, s.name]))
if (SURAHS.length !== 114) {
  errors.push(`[SURAHS] Expected 114 surahs, found ${SURAHS.length}`)
}

// Validate MCQ banks
validateMcqBank(HADITH_BANK, 'HADITH_BANK')
validateMcqBank(SAHABAH_BANK, 'SAHABAH_BANK')
validateMcqBank(ENGLISH_BANK, 'ENGLISH_BANK')
validateMcqBank(CURRENT_AFFAIRS_BANK, 'CURRENT_AFFAIRS_BANK')

// Validate MULTI_ICON_COMBOS
const comboSurahs = new Set()
for (let i = 0; i < MULTI_ICON_COMBOS.length; i += 1) {
  const c = MULTI_ICON_COMBOS[i]
  const expectedName = surahByNum.get(c.surahNumber)
  if (!expectedName) {
    errors.push(`[MULTI_ICON_COMBOS[${i}]] Invalid surahNumber ${c.surahNumber}`)
  } else if (c.surahName !== expectedName) {
    errors.push(
      `[MULTI_ICON_COMBOS[${i}]] Name mismatch for #${c.surahNumber}: "${c.surahName}" !== "${expectedName}"`
    )
  }
  if (comboSurahs.has(c.surahNumber)) {
    errors.push(`[MULTI_ICON_COMBOS[${i}]] Duplicate surahNumber ${c.surahNumber}`)
  }
  comboSurahs.add(c.surahNumber)
  if (!Array.isArray(c.clues) || c.clues.length < 2) {
    errors.push(`[MULTI_ICON_COMBOS[${i}]] Needs at least 2 emoji clues`)
  }
}

// Validate AYAH_BANK
const ayahPairs = new Set()
for (let i = 0; i < AYAH_BANK.length; i += 1) {
  const a = AYAH_BANK[i]
  const expectedName = surahByNum.get(a.surahNumber)
  const label = `AYAH_BANK[${i}] (${a.surahNumber}:${a.ayahNumber})`
  if (!expectedName) {
    errors.push(`[${label}] Invalid surahNumber ${a.surahNumber}`)
  } else if (a.surahName !== expectedName) {
    errors.push(`[${label}] Name mismatch: "${a.surahName}" !== "${expectedName}"`)
  }
  const pair = `${a.surahNumber}:${a.ayahNumber}`
  if (ayahPairs.has(pair)) {
    errors.push(`[${label}] Duplicate (surahNumber, ayahNumber) pair ${pair}`)
  }
  ayahPairs.add(pair)
  if (!a.arabic?.trim() || !a.translation?.trim() || !a.blankPrompt?.trim() || !a.blankAnswer?.trim()) {
    errors.push(`[${label}] Missing arabic/translation/blankPrompt/blankAnswer`)
  }
  if (!Array.isArray(a.blankDistractors) || a.blankDistractors.length !== 3) {
    errors.push(`[${label}] Must have exactly 3 blankDistractors`)
  } else {
    const allBlank = [a.blankAnswer, ...a.blankDistractors].map(norm)
    if (new Set(allBlank).size !== 4) {
      errors.push(`[${label}] blankAnswer + blankDistractors must be 4 unique choices`)
    }
  }
}

// Validate PROPHET_STORIES
const storyPrompts = new Set()
for (let i = 0; i < PROPHET_STORIES.length; i += 1) {
  const p = PROPHET_STORIES[i]
  const expectedName = surahByNum.get(p.surahNumber)
  const label = `PROPHET_STORIES[${i}] (${p.surahNumber} ${p.surahName})`
  if (!expectedName) {
    errors.push(`[${label}] Invalid surahNumber ${p.surahNumber}`)
  } else if (p.surahName !== expectedName) {
    errors.push(`[${label}] Name mismatch: "${p.surahName}" !== "${expectedName}"`)
  }
  const np = norm(p.prompt)
  if (storyPrompts.has(np)) {
    errors.push(`[${label}] Duplicate prompt`)
  }
  storyPrompts.add(np)
  if (!p.explanation?.trim()) {
    errors.push(`[${label}] Missing explanation`)
  }
}

const totalCurated =
  MULTI_ICON_COMBOS.length +
  AYAH_BANK.length +
  PROPHET_STORIES.length +
  HADITH_BANK.length +
  SAHABAH_BANK.length +
  ENGLISH_BANK.length +
  CURRENT_AFFAIRS_BANK.length

console.log('\n=== Aayah Play Question Bank Verification ===')
console.table([
  { Bank: 'Surahs (dynamic base)', Count: SURAHS.length },
  { Bank: 'MULTI_ICON_COMBOS', Count: MULTI_ICON_COMBOS.length },
  { Bank: 'AYAH_BANK (curated)', Count: AYAH_BANK.length },
  { Bank: 'PROPHET_STORIES', Count: PROPHET_STORIES.length },
  { Bank: 'HADITH_BANK (incl. Ramadan/Fiqh)', Count: HADITH_BANK.length },
  { Bank: '  └─ RAMADAN_FIQH_BANK subset', Count: RAMADAN_FIQH_BANK.length },
  { Bank: 'SAHABAH_BANK', Count: SAHABAH_BANK.length },
  { Bank: 'ENGLISH_BANK', Count: ENGLISH_BANK.length },
  { Bank: 'CURRENT_AFFAIRS_BANK', Count: CURRENT_AFFAIRS_BANK.length },
  { Bank: 'TOTAL CURATED (non-Surah)', Count: totalCurated },
])

if (errors.length > 0) {
  console.error(`\nFAILED with ${errors.length} error(s):`)
  for (const err of errors) console.error(' -', err)
  process.exit(1)
}

console.log(`PASS — ${totalCurated} curated entries validated with 0 errors.`)
