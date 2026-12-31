import { EXTRA_AFFAIRS_BANK, EXTRA_ENGLISH_BANK } from '@/lib/game/banks/general-extra'
import { EXTRA_AFFAIRS_BANK_P2, EXTRA_ENGLISH_BANK_P2 } from '@/lib/game/banks/general-p2'
import { getStore } from '@/lib/game/store'
import type { QuizQuestion } from '@/lib/game/surahs'

export const CURRENT_AFFAIRS_YEAR = 2026

export type GeneralTopic =
  | 'general-all'
  | 'general-math'
  | 'general-english'
  | 'general-affairs'

export type CuratedEntry = {
  key: string
  prompt: string
  hint?: string
  options: string[]
  answer: number
  explanation: string
  year?: number
}

const TRIVIA_CACHE_KEY = 'general:trivia-api:v1'
const TRIVIA_CACHE_TTL_SEC = 60 * 60 * 12 // 12 hours

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function makeNumericOptions(correct: number, spreads: number[]): string[] {
  const seen = new Set<number>([correct])
  const out: number[] = [correct]
  for (const d of shuffle(spreads)) {
    const cand = correct + d
    if (cand >= 0 && !seen.has(cand)) {
      seen.add(cand)
      out.push(cand)
      if (out.length === 4) break
    }
  }
  let step = 1
  while (out.length < 4) {
    const cand = correct + step
    if (!seen.has(cand)) {
      seen.add(cand)
      out.push(cand)
    }
    step += 1
  }
  return shuffle(out.map(n => String(n)))
}

function buildMathQuestion(seedIdx: number): QuizQuestion {
  const variant = (seedIdx + Math.floor(Math.random() * 14)) % 14

  if (variant === 0) {
    const a = 14 + Math.floor(Math.random() * 65)
    const b = 12 + Math.floor(Math.random() * 48)
    const ans = a + b
    const options = makeNumericOptions(ans, [-10, -4, -2, 2, 4, 10, 12])
    return {
      key: `general:math:add:${a}:${b}`,
      type: 'general',
      clue: 'scale',
      prompt: `What is ${a} + ${b}?`,
      hint: 'Simple Math · Addition',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `${a} + ${b} = ${ans}.`,
    }
  }

  if (variant === 1) {
    const a = 55 + Math.floor(Math.random() * 75)
    const b = 13 + Math.floor(Math.random() * 40)
    const ans = a - b
    const options = makeNumericOptions(ans, [-10, -5, -2, 2, 5, 10])
    return {
      key: `general:math:sub:${a}:${b}`,
      type: 'general',
      clue: 'scale',
      prompt: `What is ${a} − ${b}?`,
      hint: 'Simple Math · Subtraction',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `${a} − ${b} = ${ans}.`,
    }
  }

  if (variant === 2) {
    const a = 6 + Math.floor(Math.random() * 12)
    const b = 4 + Math.floor(Math.random() * 9)
    const ans = a * b
    const options = makeNumericOptions(ans, [-a, -b, -2, 2, b, a, 10])
    return {
      key: `general:math:mul:${a}:${b}`,
      type: 'general',
      clue: 'scale',
      prompt: `What is ${a} × ${b}?`,
      hint: 'Simple Math · Multiplication',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `${a} × ${b} = ${ans}.`,
    }
  }

  if (variant === 3) {
    const divisor = 3 + Math.floor(Math.random() * 10)
    const ans = 4 + Math.floor(Math.random() * 15)
    const dividend = divisor * ans
    const options = makeNumericOptions(ans, [-4, -2, -1, 1, 2, 3, 5])
    return {
      key: `general:math:div:${dividend}:${divisor}`,
      type: 'general',
      clue: 'scale',
      prompt: `What is ${dividend} ÷ ${divisor}?`,
      hint: 'Simple Math · Division',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `${dividend} ÷ ${divisor} = ${ans} (since ${divisor} × ${ans} = ${dividend}).`,
    }
  }

  if (variant === 4) {
    const pctPool = [10, 20, 25, 50, 75]
    const pct = pctPool[Math.floor(Math.random() * pctPool.length)]
    const bases = pct === 75 || pct === 25 ? [40, 60, 80, 120, 160, 200] : [50, 70, 80, 90, 110, 140, 180, 240]
    const base = bases[Math.floor(Math.random() * bases.length)]
    const ans = Math.round((pct / 100) * base)
    const options = makeNumericOptions(ans, [-15, -10, -5, 5, 10, 15, 20])
    return {
      key: `general:math:pct:${pct}:${base}`,
      type: 'general',
      clue: 'scale',
      prompt: `What is ${pct}% of ${base}?`,
      hint: 'Simple Math · Percentages',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `${pct}% of ${base} = (${pct}/100) × ${base} = ${ans}.`,
    }
  }

  if (variant === 5) {
    const n = 5 + Math.floor(Math.random() * 12)
    const ans = n * n
    const options = makeNumericOptions(ans, [-20, -10, -4, 4, 10, 16, 20])
    return {
      key: `general:math:sq:${n}`,
      type: 'general',
      clue: 'scale',
      prompt: `What is ${n}² (${n} squared)?`,
      hint: 'Simple Math · Squares',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `${n} × ${n} = ${ans}.`,
    }
  }

  if (variant === 6) {
    const a = 3 + Math.floor(Math.random() * 8)
    const b = 2 + Math.floor(Math.random() * 6)
    const c = 2 + Math.floor(Math.random() * 6)
    const ans = a + b * c
    const distractors = new Set<string>([String(ans)])
    const wrongOrder = (a + b) * c
    if (wrongOrder !== ans) distractors.add(String(wrongOrder))
    for (const d of [-4, -2, 2, 4, 6]) {
      if (ans + d > 0 && distractors.size < 4) distractors.add(String(ans + d))
    }
    while (distractors.size < 4) distractors.add(String(ans + distractors.size * 3))
    const options = shuffle(Array.from(distractors).slice(0, 4))
    return {
      key: `general:math:ord:${a}:${b}:${c}`,
      type: 'general',
      clue: 'scale',
      prompt: `Solve: ${a} + ${b} × ${c} = ?`,
      hint: 'Simple Math · Order of operations',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `Multiply first: ${b} × ${c} = ${b * c}, then add ${a} = ${ans}.`,
    }
  }

  if (variant === 7) {
    const price = 4 + Math.floor(Math.random() * 9)
    const qty = 3 + Math.floor(Math.random() * 7)
    const total = price * qty
    const options = makeNumericOptions(total, [-price, -2, 2, price, 5, 10])
    return {
      key: `general:math:word:${price}:${qty}`,
      type: 'general',
      clue: 'scale',
      prompt: `A notebook costs $${price}. How much do ${qty} notebooks cost?`,
      hint: 'Simple Math · Everyday problem',
      options: options.map(o => `$${o}`),
      answer: options.indexOf(String(total)),
      explanation: `${qty} × $${price} = $${total}.`,
    }
  }

  if (variant === 8) {
    const root = 4 + Math.floor(Math.random() * 12)
    const square = root * root
    const options = makeNumericOptions(root, [-3, -2, -1, 1, 2, 3, 4])
    return {
      key: `general:math:sqrt:${square}`,
      type: 'general',
      clue: 'scale',
      prompt: `What is √${square} (the square root of ${square})?`,
      hint: 'Math · Square roots',
      options,
      answer: options.indexOf(String(root)),
      explanation: `${root} × ${root} = ${square}, so √${square} = ${root}.`,
    }
  }

  if (variant === 9) {
    const x = 3 + Math.floor(Math.random() * 14)
    const coeff = 2 + Math.floor(Math.random() * 5)
    const offset = 3 + Math.floor(Math.random() * 12)
    const rhs = coeff * x + offset
    const options = makeNumericOptions(x, [-3, -2, -1, 1, 2, 3, 5])
    return {
      key: `general:math:alg:${coeff}:${offset}:${rhs}`,
      type: 'general',
      clue: 'scale',
      prompt: `Solve for x: ${coeff}x + ${offset} = ${rhs}`,
      hint: 'Math · Linear equations',
      options,
      answer: options.indexOf(String(x)),
      explanation: `Subtract ${offset} to get ${coeff}x = ${rhs - offset}, then divide by ${coeff} → x = ${x}.`,
    }
  }

  if (variant === 10) {
    const start = 2 + Math.floor(Math.random() * 12)
    const step = 3 + Math.floor(Math.random() * 7)
    const terms = [start, start + step, start + step * 2, start + step * 3]
    const ans = start + step * 4
    const options = makeNumericOptions(ans, [-step, -2, -1, 2, 4, step])
    return {
      key: `general:math:seq:${start}:${step}`,
      type: 'general',
      clue: 'scale',
      prompt: `What comes next in the sequence: ${terms.join(', ')}, ___?`,
      hint: 'Math · Number patterns',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `Each number increases by +${step}: ${terms[3]} + ${step} = ${ans}.`,
    }
  }

  if (variant === 11) {
    const avg = 8 + Math.floor(Math.random() * 18)
    const d1 = 1 + Math.floor(Math.random() * 5)
    const d2 = 2 + Math.floor(Math.random() * 6)
    const a = avg - d1
    const b = avg + d1 - d2
    const c = avg + d2
    const options = makeNumericOptions(avg, [-4, -2, -1, 1, 2, 3, 5])
    return {
      key: `general:math:avg:${a}:${b}:${c}`,
      type: 'general',
      clue: 'scale',
      prompt: `What is the average (mean) of ${a}, ${b}, and ${c}?`,
      hint: 'Math · Averages',
      options,
      answer: options.indexOf(String(avg)),
      explanation: `(${a} + ${b} + ${c}) ÷ 3 = ${a + b + c} ÷ 3 = ${avg}.`,
    }
  }

  if (variant === 12) {
    const partA = 2 + Math.floor(Math.random() * 4)
    const partB = 3 + Math.floor(Math.random() * 4)
    const unit = 3 + Math.floor(Math.random() * 8)
    const total = (partA + partB) * unit
    const ans = partA * unit
    const options = makeNumericOptions(ans, [-unit, -4, -2, 2, 4, unit, 8])
    return {
      key: `general:math:ratio:${partA}:${partB}:${total}`,
      type: 'general',
      clue: 'scale',
      prompt: `${total} dates are shared in the ratio ${partA}:${partB}. What is the first share?`,
      hint: 'Math · Ratios',
      options,
      answer: options.indexOf(String(ans)),
      explanation: `Total parts = ${partA} + ${partB} = ${partA + partB}. One part = ${total} ÷ ${partA + partB} = ${unit}, so ${partA} × ${unit} = ${ans}.`,
    }
  }

  const speed = [30, 40, 50, 60, 70, 80][Math.floor(Math.random() * 6)]
  const hours = 2 + Math.floor(Math.random() * 4)
  const distance = speed * hours
  const options = makeNumericOptions(distance, [-speed, -20, -10, 10, 20, speed])
  return {
    key: `general:math:dist:${speed}:${hours}`,
    type: 'general',
    clue: 'scale',
    prompt: `A car drives at ${speed} km/h for ${hours} hours. How far does it travel?`,
    hint: 'Math · Speed & distance',
    options: options.map(o => `${o} km`),
    answer: options.indexOf(String(distance)),
    explanation: `Distance = Speed × Time = ${speed} × ${hours} = ${distance} km.`,
  }
}

export const ENGLISH_BANK: CuratedEntry[] = [
  {
    key: 'general:english:syn-abundant',
    prompt: 'Which word is a synonym for "abundant"?',
    hint: 'English · Synonyms',
    options: ['Plentiful', 'Scarce', 'Tiny', 'Fragile'],
    answer: 0,
    explanation: '"Abundant" means existing in large quantities — plentiful.',
  },
  {
    key: 'general:english:ant-generous',
    prompt: 'Which word is an antonym (opposite) of "generous"?',
    hint: 'English · Antonyms',
    options: ['Kind', 'Stingy', 'Wealthy', 'Cheerful'],
    answer: 1,
    explanation: '"Stingy" means unwilling to give or share, the opposite of generous.',
  },
  {
    key: 'general:english:gram-their',
    prompt: 'Choose the correct word: "The students forgot ___ books."',
    hint: 'English · Grammar',
    options: ['there', 'they’re', 'their', 'theirs'],
    answer: 2,
    explanation: '"Their" shows possession (belonging to them).',
  },
  {
    key: 'general:english:gram-affect',
    prompt: 'Choose the right word: "Lack of sleep can ___ your focus."',
    hint: 'English · Grammar',
    options: ['effect', 'affect', 'affection', 'effective'],
    answer: 1,
    explanation: '"Affect" is usually a verb meaning to influence; "effect" is usually a noun.',
  },
  {
    key: 'general:english:gram-its',
    prompt: 'Fill in the blank: "The cat licked ___ paw."',
    hint: 'English · Punctuation',
    options: ['it’s', 'its', 'its’', 'is'],
    answer: 1,
    explanation: '"Its" shows possession; "it’s" is short for "it is" or "it has".',
  },
  {
    key: 'general:english:gram-fewer',
    prompt: 'Which word fits correctly? "There are ___ cars on the road today."',
    hint: 'English · Grammar',
    options: ['less', 'fewer', 'little', 'much'],
    answer: 1,
    explanation: 'Use "fewer" for countable nouns (cars) and "less" for uncountable nouns (water).',
  },
  {
    key: 'general:english:plural-child',
    prompt: 'What is the correct plural form of "phenomenon"?',
    hint: 'English · Plurals',
    options: ['Phenomenons', 'Phenomena', 'Phenomeni', 'Phenomenas'],
    answer: 1,
    explanation: 'From Greek, the standard plural of "phenomenon" is "phenomena".',
  },
  {
    key: 'general:english:idiom-ice',
    prompt: 'What does the idiom "break the ice" mean?',
    hint: 'English · Idioms',
    options: [
      'Start a friendly conversation',
      'Cause an argument',
      'Cancel a meeting',
      'Spend all your money',
    ],
    answer: 0,
    explanation: '"Break the ice" means to make people feel more relaxed when first meeting.',
  },
  {
    key: 'general:english:idiom-piece-cake',
    prompt: 'If a quiz is "a piece of cake", what is it?',
    hint: 'English · Idioms',
    options: ['Very difficult', 'Very easy', 'Very long', 'Confusing'],
    answer: 1,
    explanation: '"A piece of cake" describes something very easy to do.',
  },
  {
    key: 'general:english:pos-quickly',
    prompt: 'What part of speech is the word "quickly"?',
    hint: 'English · Parts of speech',
    options: ['Noun', 'Verb', 'Adjective', 'Adverb'],
    answer: 3,
    explanation: '"Quickly" describes how an action happens, so it is an adverb.',
  },
  {
    key: 'general:english:syn-candid',
    prompt: 'Which word is closest in meaning to "candid"?',
    hint: 'English · Vocabulary',
    options: ['Secretive', 'Honest', 'Delayed', 'Polite'],
    answer: 1,
    explanation: '"Candid" means truthful, straightforward, and frank.',
  },
  {
    key: 'general:english:ant-ancient',
    prompt: 'Which word is the opposite of "ancient"?',
    hint: 'English · Antonyms',
    options: ['Historic', 'Modern', 'Rustic', 'Classic'],
    answer: 1,
    explanation: '"Modern" means belonging to the present time, the opposite of ancient.',
  },
  {
    key: 'general:english:spell-receive',
    prompt: 'Which spelling is correct?',
    hint: 'English · Spelling',
    options: ['Recieve', 'Receive', 'Receeve', 'Recive'],
    answer: 1,
    explanation: 'Remember the rule: "i before e, except after c" → receive.',
  },
  {
    key: 'general:english:spell-definitely',
    prompt: 'Which spelling is correct?',
    hint: 'English · Spelling',
    options: ['Definately', 'Definatly', 'Definitely', 'Definetly'],
    answer: 2,
    explanation: '"Definitely" comes from the root word "finite" — de-finite-ly.',
  },
  {
    key: 'general:english:gram-neither',
    prompt: 'Choose the best verb: "Neither the teacher nor the students ___ ready."',
    hint: 'English · Subject-verb agreement',
    options: ['is', 'was', 'are', 'be'],
    answer: 2,
    explanation: 'With "neither…nor", the verb agrees with the nearer subject ("students" → "are").',
  },
  {
    key: 'general:english:gram-whom',
    prompt: 'Which sentence is grammatically correct?',
    hint: 'English · Grammar',
    options: [
      'Me and Ali went home.',
      'Ali and I went home.',
      'Ali and me went home.',
      'Myself and Ali went home.',
    ],
    answer: 1,
    explanation: 'Use the subject pronoun "I" for the subject of the sentence.',
  },
  {
    key: 'general:english:syn-resilient',
    prompt: 'What does "resilient" mean?',
    hint: 'English · Vocabulary',
    options: ['Easily broken', 'Able to recover quickly', 'Very quiet', 'Overly strict'],
    answer: 1,
    explanation: 'A resilient person bounces back quickly from setbacks or hardship.',
  },
  {
    key: 'general:english:pos-brave',
    prompt: 'In "She made a brave choice", what part of speech is "brave"?',
    hint: 'English · Parts of speech',
    options: ['Noun', 'Adjective', 'Verb', 'Preposition'],
    answer: 1,
    explanation: '"Brave" describes the noun "choice", making it an adjective.',
  },
  {
    key: 'general:english:spell-accommodate',
    prompt: 'Which spelling is correct?',
    hint: 'English · Spelling',
    options: ['Accomodate', 'Acommodate', 'Accommodate', 'Accomadate'],
    answer: 2,
    explanation: '"Accommodate" has two c’s and two m’s.',
  },
  {
    key: 'general:english:idiom-burn-oil',
    prompt: 'What does "burn the midnight oil" mean?',
    hint: 'English · Idioms',
    options: ['Wake up early', 'Work or study late at night', 'Waste energy', 'Cook dinner'],
    answer: 1,
    explanation: 'It means staying up late studying or working hard.',
  },
  {
    key: 'general:english:syn-concise',
    prompt: 'Which word means "brief and clear"?',
    hint: 'English · Vocabulary',
    options: ['Concise', 'Rambling', 'Vague', 'Elaborate'],
    answer: 0,
    explanation: '"Concise" means giving a lot of information clearly in a few words.',
  },
  {
    key: 'general:english:gram-past-swim',
    prompt: 'What is the past participle of "write" (used after "have")?',
    hint: 'English · Verb forms',
    options: ['Wrote', 'Writed', 'Written', 'Writing'],
    answer: 2,
    explanation: 'Write → wrote (past) → have written (past participle).',
  },
  {
    key: 'general:english:syn-diligent',
    prompt: 'Which word is a synonym for "diligent"?',
    hint: 'English · Synonyms',
    options: ['Lazy', 'Hardworking', 'Careless', 'Impatient'],
    answer: 1,
    explanation: '"Diligent" means showing careful and persistent effort.',
  },
  {
    key: 'general:english:ant-expand',
    prompt: 'Which word is an antonym of "expand"?',
    hint: 'English · Antonyms',
    options: ['Grow', 'Shrink', 'Enlarge', 'Stretch'],
    answer: 1,
    explanation: '"Shrink" means to become smaller, the opposite of expand.',
  },
  ...EXTRA_ENGLISH_BANK,
  ...EXTRA_ENGLISH_BANK_P2,
]

export const CURRENT_AFFAIRS_BANK: CuratedEntry[] = [
  {
    key: 'general:affairs:2026-wc-hosts',
    year: 2026,
    prompt: 'Which three countries are co-hosting the 2026 FIFA World Cup?',
    hint: '2026 Current Affairs · Sports',
    options: [
      'USA, Canada & Mexico',
      'Spain, Portugal & Morocco',
      'Germany, France & Italy',
      'Brazil, Argentina & Chile',
    ],
    answer: 0,
    explanation: 'The 2026 FIFA World Cup is the first hosted by three nations: USA, Canada, and Mexico.',
  },
  {
    key: 'general:affairs:2026-wc-teams',
    year: 2026,
    prompt: 'How many national teams compete in the expanded 2026 FIFA World Cup?',
    hint: '2026 Current Affairs · Sports',
    options: ['32 teams', '40 teams', '48 teams', '64 teams'],
    answer: 2,
    explanation: 'Starting in 2026, the FIFA World Cup expanded from 32 to 48 teams.',
  },
  {
    key: 'general:affairs:2026-winter-olympics',
    year: 2026,
    prompt: 'Which country hosted the 2026 Winter Olympics (Milano Cortina)?',
    hint: '2026 Current Affairs · Sports',
    options: ['Switzerland', 'Italy', 'Austria', 'Norway'],
    answer: 1,
    explanation: 'Italy hosted the 2026 Winter Olympic Games across Milan and Cortina d’Ampezzo.',
  },
  {
    key: 'general:affairs:2026-wc-final',
    year: 2026,
    prompt: 'Which stadium was selected to host the 2026 FIFA World Cup final?',
    hint: '2026 Current Affairs · Sports',
    options: [
      'MetLife Stadium (NJ/NY)',
      'Wembley Stadium (London)',
      'Azteca Stadium (Mexico City)',
      'SoFi Stadium (Los Angeles)',
    ],
    answer: 0,
    explanation: 'MetLife Stadium in New Jersey (New York/New Jersey area) hosted the 2026 final.',
  },
  {
    key: 'general:affairs:2026-cop30',
    year: 2026,
    prompt: 'Which country hosted the UN COP30 climate summit ahead of 2026?',
    hint: '2026 Current Affairs · Climate',
    options: ['Egypt', 'UAE', 'Brazil', 'India'],
    answer: 2,
    explanation: 'COP30 took place in Belém, Brazil, in late 2025.',
  },
  {
    key: 'general:affairs:2026-un-chief',
    year: 2026,
    prompt: 'Who serves as the Secretary-General of the United Nations in 2026?',
    hint: '2026 Current Affairs · World Leaders',
    options: [
      'António Guterres',
      'Ban Ki-moon',
      'Tedros Adhanom',
      'Ursula von der Leyen',
    ],
    answer: 0,
    explanation: 'António Guterres’s second five-year term runs through December 2026.',
  },
  {
    key: 'general:affairs:2026-artemis',
    year: 2026,
    prompt: 'What is the name of NASA’s program returning humans to the Moon?',
    hint: '2026 Current Affairs · Space',
    options: ['Apollo II', 'Artemis', 'Voyager', 'Orion X'],
    answer: 1,
    explanation: 'NASA’s Artemis program aims to send astronauts around and back to the Moon.',
  },
  {
    key: 'general:affairs:2026-brics',
    year: 2026,
    prompt: 'Which Southeast Asian nation became a full member of BRICS in 2025?',
    hint: '2026 Current Affairs · Global Affairs',
    options: ['Thailand', 'Indonesia', 'Vietnam', 'Malaysia'],
    answer: 1,
    explanation: 'Indonesia officially joined BRICS as a full member in January 2025.',
  },
  {
    key: 'general:affairs:2026-ai-safety',
    year: 2026,
    prompt: 'Which city hosted the global AI Action Summit in early 2025?',
    hint: '2026 Current Affairs · Technology',
    options: ['Tokyo', 'Paris', 'Ottawa', 'Singapore'],
    answer: 1,
    explanation: 'Paris hosted the international AI Action Summit in February 2025.',
  },
  {
    key: 'general:affairs:2026-commonwealth',
    year: 2026,
    prompt: 'Which city stepped in to host the 2026 Commonwealth Games?',
    hint: '2026 Current Affairs · Sports',
    options: ['Glasgow', 'Melbourne', 'Toronto', 'Kuala Lumpur'],
    answer: 0,
    explanation: 'Glasgow, Scotland stepped in to host the streamlined 2026 Commonwealth Games.',
  },
  {
    key: 'general:affairs:2026-g20-africa',
    year: 2026,
    prompt: 'Which African nation held the G20 Presidency in 2025 before the US in 2026?',
    hint: '2026 Current Affairs · World Affairs',
    options: ['Nigeria', 'Kenya', 'South Africa', 'Egypt'],
    answer: 2,
    explanation: 'South Africa held the 2025 G20 Presidency — the first African nation to do so.',
  },
  {
    key: 'general:affairs:2026-euro-next',
    year: 2026,
    prompt: 'Which currency is used by Bulgaria after joining the Eurozone in January 2026?',
    hint: '2026 Current Affairs · Economics',
    options: ['Euro', 'Pound', 'Krone', 'Lira'],
    answer: 0,
    explanation: 'Bulgaria was scheduled to adopt the euro as its official currency in January 2026.',
  },
  {
    key: 'general:affairs:2026-webb',
    year: 2026,
    prompt: 'Which space telescope continues capturing deep infrared images of early galaxies?',
    hint: '2026 Current Affairs · Science',
    options: ['Hubble', 'James Webb (JWST)', 'Kepler', 'Spitzer'],
    answer: 1,
    explanation: 'The James Webb Space Telescope (JWST) observes the universe in infrared light.',
  },
  {
    key: 'general:affairs:2026-un-hq',
    year: 2026,
    prompt: 'In which city is the headquarters of the United Nations located?',
    hint: '2026 Current Affairs · Geography',
    options: ['Geneva', 'New York', 'Vienna', 'Brussels'],
    answer: 1,
    explanation: 'The main UN headquarters sits in New York City, USA.',
  },
  {
    key: 'general:affairs:2026-who-hq',
    year: 2026,
    prompt: 'In which Swiss city is the World Health Organization (WHO) headquartered?',
    hint: '2026 Current Affairs · Health',
    options: ['Zurich', 'Geneva', 'Bern', 'Basel'],
    answer: 1,
    explanation: 'WHO is headquartered in Geneva, Switzerland.',
  },
  {
    key: 'general:affairs:2026-expo',
    year: 2026,
    prompt: 'Which Japanese city hosted World Expo 2025?',
    hint: '2026 Current Affairs · World Events',
    options: ['Tokyo', 'Osaka', 'Kyoto', 'Nagoya'],
    answer: 1,
    explanation: 'Expo 2025 took place on Yumeshima Island in Osaka, Japan.',
  },
  {
    key: 'general:affairs:2026-renewable',
    year: 2026,
    prompt: 'Which renewable energy source leads global new electricity capacity additions?',
    hint: '2026 Current Affairs · Energy',
    options: ['Geothermal', 'Solar', 'Tidal', 'Biomass'],
    answer: 1,
    explanation: 'Solar photovoltaic power accounts for the largest share of new global capacity.',
  },
  {
    key: 'general:affairs:2026-semiconductor',
    year: 2026,
    prompt: 'Which island economy manufactures the majority of the world’s most advanced chips?',
    hint: '2026 Current Affairs · Technology',
    options: ['Taiwan', 'Sri Lanka', 'Iceland', 'Cyprus'],
    answer: 0,
    explanation: 'Taiwan (led by TSMC) produces the majority of leading-edge semiconductors.',
  },
  {
    key: 'general:affairs:2026-au-g20',
    year: 2026,
    prompt: 'Which continental union joined the G20 as a permanent member in 2023?',
    hint: '2026 Current Affairs · World Affairs',
    options: ['African Union', 'Arab League', 'ASEAN', 'Mercosur'],
    answer: 0,
    explanation: 'The African Union became a permanent member of the G20 alongside the EU.',
  },
  {
    key: 'general:affairs:2026-suez',
    year: 2026,
    prompt: 'Which waterway connects the Mediterranean Sea directly to the Red Sea?',
    hint: '2026 Current Affairs · Geography',
    options: ['Panama Canal', 'Suez Canal', 'Bosphorus', 'Kiel Canal'],
    answer: 1,
    explanation: 'The Suez Canal in Egypt links the Mediterranean Sea and the Red Sea.',
  },
  {
    key: 'general:affairs:2026-la-olympics',
    year: 2026,
    prompt: 'Which city will host the next Summer Olympics after Paris 2024 (in 2028)?',
    hint: '2026 Current Affairs · Sports',
    options: ['London', 'Los Angeles', 'Brisbane', 'Doha'],
    answer: 1,
    explanation: 'Los Angeles hosts the 2028 Summer Olympics, followed by Brisbane in 2032.',
  },
  {
    key: 'general:affairs:2026-climate-paris',
    year: 2026,
    prompt: 'The Paris Agreement aims to limit global warming well below how many °C?',
    hint: '2026 Current Affairs · Climate',
    options: ['1.0 °C', '2.0 °C', '3.5 °C', '4.0 °C'],
    answer: 1,
    explanation: 'It targets well below 2.0 °C above pre-industrial levels, pursuing 1.5 °C.',
  },
  {
    key: 'general:affairs:2026-un-sdgs',
    year: 2026,
    prompt: 'What is the target year for the UN Sustainable Development Goals (SDGs)?',
    hint: '2026 Current Affairs · Global Goals',
    options: ['2026', '2030', '2040', '2050'],
    answer: 1,
    explanation: 'The 17 UN SDGs were adopted in 2015 with a target completion year of 2030.',
  },
  {
    key: 'general:affairs:2026-oic',
    year: 2026,
    prompt: 'In which city is the Organisation of Islamic Cooperation (OIC) headquartered?',
    hint: '2026 Current Affairs · Global Affairs',
    options: ['Cairo', 'Jeddah', 'Ankara', 'Kuala Lumpur'],
    answer: 1,
    explanation: 'The OIC General Secretariat is based in Jeddah, Saudi Arabia.',
  },
  ...EXTRA_AFFAIRS_BANK,
  ...EXTRA_AFFAIRS_BANK_P2,
]

function entryToQuestion(entry: CuratedEntry): QuizQuestion {
  const correctText = entry.options[entry.answer]
  const options = shuffle([...entry.options])
  return {
    key: entry.key,
    type: 'general',
    clue: entry.year ? 'compass' : 'book',
    prompt: entry.prompt,
    hint: entry.hint,
    options,
    answer: options.indexOf(correctText),
    explanation: entry.explanation,
  }
}

type TriviaApiItem = {
  id?: string
  category?: string
  question?: { text?: string }
  correctAnswer?: string
  incorrectAnswers?: string[]
}

export async function fetchLiveGeneralQuestions(count = 12): Promise<QuizQuestion[]> {
  try {
    const store = getStore()
    const cached = await store.get<QuizQuestion[]>(TRIVIA_CACHE_KEY)
    if (Array.isArray(cached) && cached.length > 0) {
      return shuffle(cached).slice(0, count)
    }

    const res = await fetch(
      'https://the-trivia-api.com/v2/questions?limit=15&categories=general_knowledge,science,geography',
      { signal: AbortSignal.timeout(3500) }
    )
    if (!res.ok) return []
    const items = (await res.json()) as TriviaApiItem[]
    if (!Array.isArray(items)) return []

    const mapped: QuizQuestion[] = []
    for (const item of items) {
      const prompt = String(item.question?.text ?? '').trim()
      const correct = String(item.correctAnswer ?? '').trim()
      const wrongs = Array.isArray(item.incorrectAnswers)
        ? item.incorrectAnswers.map(w => String(w ?? '').trim()).filter(Boolean)
        : []
      if (!prompt || prompt.length > 140 || !correct || correct.length > 48 || wrongs.length < 3) {
        continue
      }
      if (wrongs.slice(0, 3).some(w => w.length > 48)) continue
      const options = shuffle([correct, ...wrongs.slice(0, 3)])
      const catLabel = String(item.category ?? 'General Knowledge')
        .replace(/_/g, ' ')
        .replace(/\b\w/g, ch => ch.toUpperCase())
      mapped.push({
        key: `general:live:${String(item.id ?? prompt.slice(0, 24))}`.slice(0, 64),
        type: 'general',
        clue: 'compass',
        prompt,
        hint: `General Knowledge · ${catLabel}`,
        options,
        answer: options.indexOf(correct),
        explanation: `Correct answer: ${correct}.`,
      })
    }

    if (mapped.length > 0) {
      await store.set(TRIVIA_CACHE_KEY, mapped, { ex: TRIVIA_CACHE_TTL_SEC })
    }
    return shuffle(mapped).slice(0, count)
  } catch {
    return []
  }
}

export function generateGeneralQuestions({
  count = 10,
  topic = 'general-all',
  excludeKeys = [],
  liveExtras = [],
}: {
  count?: number
  topic?: GeneralTopic
  excludeKeys?: string[]
  liveExtras?: QuizQuestion[]
}): QuizQuestion[] {
  const safeCount = Math.max(1, Math.min(50, Math.floor(count)))
  const excludeSet = new Set(excludeKeys)
  const sessionKeys = new Set<string>()
  const results: QuizQuestion[] = []

  const prioritize = <T extends { key?: string }>(items: T[]): T[] => {
    const unseen = items.filter(it => !it.key || !excludeSet.has(it.key))
    const seen = items.filter(it => it.key && excludeSet.has(it.key))
    return [...shuffle(unseen), ...shuffle(seen)]
  }

  const englishPool = prioritize(ENGLISH_BANK)
  const affairsPool = prioritize(CURRENT_AFFAIRS_BANK)
  const livePool = prioritize(liveExtras)

  let engIdx = 0
  let affIdx = 0
  let liveIdx = 0

  const takeEnglish = (): QuizQuestion | null => {
    for (let tried = 0; tried < englishPool.length; tried += 1) {
      const e = englishPool[(engIdx + tried) % englishPool.length]
      if (!sessionKeys.has(e.key)) {
        engIdx = (engIdx + tried + 1) % englishPool.length
        return entryToQuestion(e)
      }
    }
    return null
  }

  const takeAffairs = (): QuizQuestion | null => {
    for (let tried = 0; tried < affairsPool.length; tried += 1) {
      const a = affairsPool[(affIdx + tried) % affairsPool.length]
      if (!sessionKeys.has(a.key)) {
        affIdx = (affIdx + tried + 1) % affairsPool.length
        return entryToQuestion(a)
      }
    }
    return null
  }

  const takeLive = (): QuizQuestion | null => {
    for (let tried = 0; tried < livePool.length; tried += 1) {
      const q = livePool[(liveIdx + tried) % livePool.length]
      if (!q.key || !sessionKeys.has(q.key)) {
        liveIdx = (liveIdx + tried + 1) % livePool.length
        return q
      }
    }
    return null
  }

  const takeMath = (i: number): QuizQuestion => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const cand = buildMathQuestion(i * 3 + attempt)
      if (!cand.key || (!sessionKeys.has(cand.key) && !excludeSet.has(cand.key))) {
        return cand
      }
    }
    return buildMathQuestion(i + 100)
  }

  for (let i = 0; i < safeCount; i += 1) {
    let picked: QuizQuestion | null = null

    if (topic === 'general-math') {
      picked = takeMath(i)
    } else if (topic === 'general-english') {
      picked = takeEnglish() ?? takeMath(i)
    } else if (topic === 'general-affairs') {
      picked = (i % 3 === 2 ? takeLive() : null) ?? takeAffairs() ?? takeLive() ?? takeMath(i)
    } else {
      const bucket = i % 4
      if (bucket === 0) picked = takeMath(i)
      else if (bucket === 1) picked = takeEnglish() ?? takeAffairs() ?? takeMath(i)
      else if (bucket === 2) picked = takeAffairs() ?? takeLive() ?? takeEnglish() ?? takeMath(i)
      else picked = takeLive() ?? takeMath(i)
    }

    if (picked) {
      if (picked.key) sessionKeys.add(picked.key)
      results.push(picked)
    }
  }

  return results
}
