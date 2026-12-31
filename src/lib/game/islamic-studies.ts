import { HADITH_EXTRA } from '@/lib/game/banks/hadith-extra'
import { HADITH_P2 } from '@/lib/game/banks/hadith-p2'
import { RAMADAN_FIQH_BANK } from '@/lib/game/banks/ramadan-fiqh'
import { SAHABAH_EXTRA } from '@/lib/game/banks/sahabah-extra'
import { SAHABAH_P2 } from '@/lib/game/banks/sahabah-p2'
import type { QuizQuestion } from '@/lib/game/surahs'

export { RAMADAN_FIQH_BANK }

export type HadithTopic = 'hadith-all' | 'hadith-character' | 'hadith-worship' | 'ramadan-fiqh'
export type SahabahTopic = 'sahabah-all' | 'sahabah-caliphs' | 'sahabah-heroes'

export type StudyEntry = {
  key: string
  topic: string
  prompt: string
  hint: string
  options: string[]
  answer: number
  explanation: string
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export const HADITH_BANK: StudyEntry[] = [
  {
    key: 'hadith:intentions-bukhari-1',
    topic: 'hadith-worship',
    prompt: 'According to the famous opening Hadith, "Actions are judged by ___."',
    hint: 'Narrated by Umar ibn al-Khattab (RA)',
    options: ['Intentions', 'Wealth', 'Strength', 'Status'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #1 & Sahih Muslim #1907 — "Verily, actions are by intentions, and every person shall have what they intended."',
  },
  {
    key: 'hadith:best-learn-quran-5027',
    topic: 'hadith-worship',
    prompt: 'The Prophet (SAW) said: "The best among you are those who learn the Quran and ___."',
    hint: 'Narrated by Uthman ibn Affan (RA)',
    options: ['Teach it', 'Write it', 'Translate it', 'Buy it'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #5027 — "The best among you (Muslims) are those who learn the Quran and teach it."',
  },
  {
    key: 'hadith:brother-love-13',
    topic: 'hadith-character',
    prompt: '"None of you truly believes until he loves for his brother what he ___."',
    hint: 'Narrated by Anas ibn Malik (RA)',
    options: ['Loves for himself', 'Buys at the market', 'Finds in travel', 'Keeps secret'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #13 & Sahih Muslim #45 — "None of you will have faith till he wishes for his (Muslim) brother what he likes for himself."',
  },
  {
    key: 'hadith:five-pillars-8',
    topic: 'hadith-worship',
    prompt: 'How many pillars is Islam built upon, as stated in the Hadith narrated by Ibn Umar?',
    hint: 'Narrated by Abdullah ibn Umar (RA)',
    options: ['Three', 'Four', 'Five', 'Seven'],
    answer: 2,
    explanation:
      'Evidence: Sahih al-Bukhari #8 & Sahih Muslim #16 — Testimony of faith, prayer, zakah, Hajj, and fasting Ramadan.',
  },
  {
    key: 'hadith:good-or-silent-6018',
    topic: 'hadith-character',
    prompt: '"Whoever believes in Allah and the Last Day should speak what is good or ___."',
    hint: 'Narrated by Abu Hurairah (RA)',
    options: ['Walk away', 'Remain silent', 'Argue politely', 'Speak louder'],
    answer: 1,
    explanation:
      'Evidence: Sahih al-Bukhari #6018 & Sahih Muslim #47 — Guarding the tongue is a direct mark of faith.',
  },
  {
    key: 'hadith:do-not-get-angry-6116',
    topic: 'hadith-character',
    prompt: 'When a man repeatedly asked the Prophet (SAW) for advice, what short counsel did he give?',
    hint: 'Narrated by Abu Hurairah (RA)',
    options: ['Travel widely', 'Do not become angry', 'Fast every day', 'Live alone'],
    answer: 1,
    explanation:
      'Evidence: Sahih al-Bukhari #6116 — A man asked for advice, and the Prophet (SAW) replied several times: "Do not become angry."',
  },
  {
    key: 'hadith:strong-person-6114',
    topic: 'hadith-character',
    prompt: 'According to the Prophet (SAW), who is the truly strong person?',
    hint: 'Narrated by Abu Hurairah (RA)',
    options: [
      'The one who wins wrestling matches',
      'The one who controls himself when angry',
      'The one with the largest army',
      'The one who speaks the loudest',
    ],
    answer: 1,
    explanation:
      'Evidence: Sahih al-Bukhari #6114 & Sahih Muslim #2609 — "The strong is not the one who overcomes people by strength, but the one who controls himself while in anger."',
  },
  {
    key: 'hadith:cleanliness-half-faith-223',
    topic: 'hadith-worship',
    prompt: 'In Sahih Muslim, what did the Prophet (SAW) describe as "half of faith"?',
    hint: 'Narrated by Abu Malik al-Ash’ari (RA)',
    options: ['Charity', 'Cleanliness (purification)', 'Travel', 'Silence'],
    answer: 1,
    explanation:
      'Evidence: Sahih Muslim #223 — "Cleanliness (at-Tuhur) is half of faith, and Alhamdulillah fills the scale."',
  },
  {
    key: 'hadith:religion-sincerity-55',
    topic: 'hadith-character',
    prompt: 'The Prophet (SAW) said: "The religion is ___ (sincere advice)."',
    hint: 'Narrated by Tamim ad-Dari (RA)',
    options: ['An-Nasihah (sincerity)', 'Competition', 'Silence', 'Isolation'],
    answer: 0,
    explanation:
      'Evidence: Sahih Muslim #55 — Sincerity to Allah, His Book, His Messenger, Muslim leaders, and the common folk.',
  },
  {
    key: 'hadith:charity-no-decrease-2588',
    topic: 'hadith-character',
    prompt: 'What did the Prophet (SAW) promise regarding giving charity (sadaqah)?',
    hint: 'Narrated by Abu Hurairah (RA)',
    options: [
      'Charity never decreases wealth',
      'Charity is only for the wealthy',
      'Charity should only be given yearly',
      'Charity cancels fasting',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih Muslim #2588 — "Charity does not decrease wealth; Allah increases a forgiving servant in honor."',
  },
  {
    key: 'hadith:most-deserving-company-5971',
    topic: 'hadith-character',
    prompt: 'When asked who deserves the best companionship, who did the Prophet (SAW) mention three times before the father?',
    hint: 'Narrated by Abu Hurairah (RA)',
    options: ['Your neighbor', 'Your mother', 'Your teacher', 'Your eldest sibling'],
    answer: 1,
    explanation:
      'Evidence: Sahih al-Bukhari #5971 & Sahih Muslim #2548 — He said "Your mother" three times, then "Your father."',
  },
  {
    key: 'hadith:muslim-tongue-hand-10',
    topic: 'hadith-character',
    prompt: '"A Muslim is the one from whose ___ and hand the Muslims are safe."',
    hint: 'Narrated by Abdullah ibn Amr (RA)',
    options: ['Tongue', 'Wealth', 'House', 'Journey'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #10 & Sahih Muslim #40 — Safety from harmful speech and actions defines true Islam.',
  },
  {
    key: 'hadith:leave-doubt-52',
    topic: 'hadith-worship',
    prompt: 'In the Hadith of Nu’man ibn Bashir, what organ keeps the whole body sound if it is sound?',
    hint: 'Narrated by an-Nu’man ibn Bashir (RA)',
    options: ['The eye', 'The heart', 'The hand', 'The foot'],
    answer: 1,
    explanation:
      'Evidence: Sahih al-Bukhari #52 & Sahih Muslim #1599 — "There is a piece of flesh in the body; if it becomes good, the whole body becomes good — that is the heart."',
  },
  {
    key: 'hadith:ease-not-difficulty-69',
    topic: 'hadith-character',
    prompt: 'What instruction did the Prophet (SAW) give when sending companions to teach?',
    hint: 'Narrated by Anas ibn Malik (RA)',
    options: [
      'Make things easy and do not make them difficult',
      'Speak only in poetry',
      'Never answer questions',
      'Finish everything in one day',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #69 & Sahih Muslim #1734 — "Make things easy and do not make them difficult; give glad tidings and do not drive people away."',
  },
  {
    key: 'hadith:path-to-knowledge-2699',
    topic: 'hadith-worship',
    prompt: 'What reward is promised for the one who treads a path seeking beneficial knowledge?',
    hint: 'Narrated by Abu Hurairah (RA)',
    options: [
      'Allah makes easy for him a path to Paradise',
      'He is excused from fasting',
      'He receives ten camels',
      'He never faces tests',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih Muslim #2699 — "Whoever follows a path in pursuit of knowledge, Allah will make easy for him a path to Paradise."',
  },
  {
    key: 'hadith:most-beloved-deeds-6464',
    topic: 'hadith-worship',
    prompt: 'Which deeds are most beloved to Allah according to Sahih al-Bukhari?',
    hint: 'Narrated by Aishah (RA)',
    options: [
      'The most consistent ones, even if small',
      'Only deeds done in public',
      'The longest single prayer',
      'Deeds done once a decade',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #6464 & Sahih Muslim #783 — "The most beloved deeds to Allah are those done regularly, even if they are small."',
  },
  {
    key: 'hadith:no-envy-only-two-73',
    topic: 'hadith-worship',
    prompt: 'Which two people are permitted to be looked up to with healthy yearning (ghibtah)?',
    hint: 'Narrated by Abdullah ibn Mas’ud (RA)',
    options: [
      'A generous wealthy person and a wise person who judges & teaches by wisdom',
      'A king and a merchant',
      'A poet and a traveler',
      'An athlete and a builder',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #73 & Sahih Muslim #816 — Wealth spent in truth, and wisdom acted upon and taught.',
  },
  {
    key: 'hadith:neighbor-harm-6016',
    topic: 'hadith-character',
    prompt: 'The Prophet (SAW) swore three times: "By Allah, he does not believe" — about whom?',
    hint: 'Narrated by Abu Shurayh (RA)',
    options: [
      'The one whose neighbor is not safe from his harm',
      'The one who arrives late to the market',
      'The one who owns no land',
      'The one who forgets a poem',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #6016 — Honoring and protecting neighbors is essential to complete faith.',
  },
  {
    key: 'hadith:dua-worship-bukhari-6049',
    topic: 'hadith-worship',
    prompt: 'In Sahih Muslim, what happens when a Muslim supplicates for his absent brother?',
    hint: 'Narrated by Abu ad-Darda (RA)',
    options: [
      'An angel says: Ameen, and for you the same',
      'Nothing happens until he hears it',
      'It counts only on Fridays',
      'It must be written down first',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih Muslim #2732 — "The angel appointed over him says: Ameen, and for you the like thereof."',
  },
  {
    key: 'hadith:removing-harm-2618',
    topic: 'hadith-character',
    prompt: 'Which simple act on a pathway did the Prophet (SAW) count as an act of faith and charity?',
    hint: 'Narrated by Abu Hurairah (RA)',
    options: [
      'Removing a harmful object from the road',
      'Counting passing travelers',
      'Shouting at strangers',
      'Blocking the street',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #652 & Sahih Muslim #35 — Removing harm from the road is a branch of faith and a form of charity.',
  },
  {
    key: 'hadith:jibreel-ihsan-50',
    topic: 'hadith-worship',
    prompt: 'In the Hadith of Jibreel, what is the definition of Ihsan (excellence)?',
    hint: 'Narrated by Umar ibn al-Khattab (RA)',
    options: [
      'To worship Allah as though you see Him, and knowing He sees you',
      'To memorize every poetry book',
      'To travel every continent',
      'To speak ten languages',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih Muslim #8 & Sahih al-Bukhari #50 — The highest station of worship: complete awareness of Allah.',
  },
  {
    key: 'hadith:wudu-sins-244',
    topic: 'hadith-worship',
    prompt: 'What analogy did the Prophet (SAW) use for the five daily prayers?',
    hint: 'Narrated by Abu Hurairah (RA)',
    options: [
      'A flowing river at one’s door washing away dirt five times a day',
      'A tall palm tree in summer',
      'A lantern in a cave',
      'A compass on a ship',
    ],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #528 & Sahih Muslim #667 — Just as bathing five times daily leaves no dirt, the five prayers erase minor sins.',
  },
  ...HADITH_EXTRA,
  ...RAMADAN_FIQH_BANK,
  ...HADITH_P2,
]

export const SAHABAH_BANK: StudyEntry[] = [
  {
    key: 'sahabah:abu-bakr-siddiq',
    topic: 'sahabah-caliphs',
    prompt: 'Which Companion earned the title "As-Siddiq" (The Truthful) and became the first Caliph?',
    hint: 'Closest companion during the Hijrah',
    options: ['Abu Bakr (RA)', 'Umar ibn al-Khattab (RA)', 'Bilal ibn Rabah (RA)', 'Zayd ibn Thabit (RA)'],
    answer: 0,
    explanation:
      'Abu Bakr as-Siddiq (RA) immediately affirmed the Night Journey (Isra & Mi’raj), accompanied the Prophet (SAW) in Cave Thawr (Surah 9:40), and led as the first Caliph.',
  },
  {
    key: 'sahabah:umar-farooq',
    topic: 'sahabah-caliphs',
    prompt: 'Which second Caliph was known as "Al-Faruq" (the one who distinguishes truth from falsehood)?',
    hint: 'Second Rightly Guided Caliph',
    options: ['Uthman ibn Affan (RA)', 'Umar ibn al-Khattab (RA)', 'Ali ibn Abi Talib (RA)', 'Abu Ubaydah (RA)'],
    answer: 1,
    explanation:
      'Umar ibn al-Khattab (RA) strengthened the early Muslim community, established the Hijri calendar, and expanded justice across the lands. (Sahih al-Bukhari #3683)',
  },
  {
    key: 'sahabah:uthman-noorayn',
    topic: 'sahabah-caliphs',
    prompt: 'Which third Caliph was called "Dhun-Nurayn" (Possessor of Two Lights) and standardized the Mushaf?',
    hint: 'Married two daughters of the Prophet (SAW)',
    options: ['Uthman ibn Affan (RA)', 'Sa’d ibn Abi Waqqas (RA)', 'Abdur-Rahman ibn Awf (RA)', 'Talhah ibn Ubaydullah (RA)'],
    answer: 0,
    explanation:
      'Uthman ibn Affan (RA) married Ruqayyah and later Umm Kulthum (RA), funded the Well of Rumah, and unified the Quranic copies. (Sahih al-Bukhari #4987)',
  },
  {
    key: 'sahabah:ali-abi-talib',
    topic: 'sahabah-caliphs',
    prompt: 'Which fourth Caliph was the cousin of the Prophet (SAW) and the first youth to accept Islam?',
    hint: 'Slept in the Prophet’s bed during Hijrah',
    options: ['Ali ibn Abi Talib (RA)', 'Abdullah ibn Abbas (RA)', 'Anas ibn Malik (RA)', 'Mu’adh ibn Jabal (RA)'],
    answer: 0,
    explanation:
      'Ali ibn Abi Talib (RA) was raised in the household of the Prophet (SAW), known for deep wisdom and courage, and given the banner at Khaybar. (Sahih al-Bukhari #3701)',
  },
  {
    key: 'sahabah:khadijah',
    topic: 'sahabah-heroes',
    prompt: 'Who was the very first person to believe in the Prophet (SAW) and support the revelation?',
    hint: 'Mother of the Believers',
    options: ['Khadijah bint Khuwaylid (RA)', 'Aishah bint Abi Bakr (RA)', 'Hafsah bint Umar (RA)', 'Umm Salamah (RA)'],
    answer: 0,
    explanation:
      'Khadijah (RA) comforted the Prophet (SAW) after the first revelation in Cave Hira and was promised a house of pearls in Paradise. (Sahih al-Bukhari #3820)',
  },
  {
    key: 'sahabah:aishah-scholar',
    topic: 'sahabah-heroes',
    prompt: 'Which Mother of the Believers narrated over 2,200 Hadiths and was a leading scholar of Islamic law?',
    hint: 'Daughter of Abu Bakr (RA)',
    options: ['Aishah bint Abi Bakr (RA)', 'Fatimah (RA)', 'Sumayyah (RA)', 'Asma (RA)'],
    answer: 0,
    explanation:
      'Aishah (RA) preserved vast knowledge of the Prophet’s (SAW) private and public worship and taught senior Companions. (Sahih al-Bukhari #3769)',
  },
  {
    key: 'sahabah:bilal-muazzin',
    topic: 'sahabah-heroes',
    prompt: 'Which Abyssinian Companion endured torture repeating "Ahad, Ahad" and became the first Mu’azzin of Islam?',
    hint: 'Called the first Adhan in Madinah',
    options: ['Bilal ibn Rabah (RA)', 'Salman al-Farisi (RA)', 'Suhayb ar-Rumi (RA)', 'Ammar ibn Yasir (RA)'],
    answer: 0,
    explanation:
      'Bilal ibn Rabah (RA) was freed by Abu Bakr (RA) and honored to call the Adhan atop the Ka’bah on the Conquest of Makkah. (Sahih al-Bukhari #1149)',
  },
  {
    key: 'sahabah:salman-farisi',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion from Persia suggested digging a trench (Khandaq) to defend Madinah?',
    hint: 'Battle of the Trench (5 AH)',
    options: ['Salman al-Farisi (RA)', 'Khalid ibn al-Walid (RA)', 'Mu’adh ibn Jabal (RA)', 'Abu Hurairah (RA)'],
    answer: 0,
    explanation:
      'Salman al-Farisi (RA) advised digging the trench, and the Prophet (SAW) affectionately declared, "Salman is one of us, the household."',
  },
  {
    key: 'sahabah:khalid-walid',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion did the Prophet (SAW) title "Sayfullah" (The Sword of Allah)?',
    hint: 'Master strategist at Mu’tah',
    options: ['Khalid ibn al-Walid (RA)', 'Sa’d ibn Abi Waqqas (RA)', 'Hamzah (RA)', 'Usamah ibn Zayd (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #4262 — At the Battle of Mu’tah, Khalid ibn al-Walid (RA) took command and was honored by the Prophet (SAW) as a Sword of Allah.',
  },
  {
    key: 'sahabah:zayd-thabit',
    topic: 'sahabah-heroes',
    prompt: 'Which young scribe was chosen by both Abu Bakr (RA) and Uthman (RA) to lead compiling the Quran?',
    hint: 'Also learned Hebrew/Syriac in weeks',
    options: ['Zayd ibn Thabit (RA)', 'Abdullah ibn Mas’ud (RA)', 'Hudhayfah (RA)', 'Abu Dharr (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #4986 — Abu Bakr told Zayd ibn Thabit (RA): "You are a wise young man… you used to write the revelation for the Messenger of Allah."',
  },
  {
    key: 'sahabah:musab-umayr',
    topic: 'sahabah-heroes',
    prompt: 'Who was sent as the very first ambassador and teacher of Islam to Madinah before the Hijrah?',
    hint: 'Known for giving up luxury in Makkah',
    options: ['Mus’ab ibn Umayr (RA)', 'Abu Hurairah (RA)', 'Anas ibn Malik (RA)', 'Umar (RA)'],
    answer: 0,
    explanation:
      'Mus’ab ibn Umayr (RA) taught the Quran in Madinah so effectively that nearly every household entered Islam before the Hijrah.',
  },
  {
    key: 'sahabah:sumayyah',
    topic: 'sahabah-heroes',
    prompt: 'Who holds the honor of being the very first martyr (Shaheedah) in Islamic history?',
    hint: 'Mother of Ammar ibn Yasir (RA)',
    options: ['Sumayyah bint Khayyat (RA)', 'Khadijah (RA)', 'Asma bint Abi Bakr (RA)', 'Nusaybah (RA)'],
    answer: 0,
    explanation:
      'Sumayyah bint Khayyat (RA) steadfastly refused to abandon Tawheed and was promised Paradise along with her family (Yasir and Ammar).',
  },
  {
    key: 'sahabah:abu-hurairah',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion narrated the largest number of Hadiths (over 5,300) after devoting himself to learning?',
    hint: 'Lived with the People of the Suffah',
    options: ['Abu Hurairah (RA)', 'Bilal ibn Rabah (RA)', 'Salman al-Farisi (RA)', 'Khalid ibn al-Walid (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #118 — Abu Hurairah (RA) accompanied the Prophet (SAW) constantly while the Prophet made du’a for his memory.',
  },
  {
    key: 'sahabah:ibn-abbas',
    topic: 'sahabah-heroes',
    prompt: 'Which young cousin of the Prophet (SAW) was prayed for to understand the Quran deeply ("Interpreter of the Quran")?',
    hint: 'Known as Turjuman al-Quran',
    options: ['Abdullah ibn Abbas (RA)', 'Anas ibn Malik (RA)', 'Usamah ibn Zayd (RA)', 'Zayd ibn Harithah (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #143 — The Prophet (SAW) embraced Ibn Abbas (RA) and prayed: "O Allah, teach him the Book (and wisdom)."',
  },
  {
    key: 'sahabah:ibn-masud',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion was praised for reciting the Quran as fresh as it was revealed and was among the first to recite publicly at the Ka’bah?',
    hint: 'One of the four recommended teachers of Quran',
    options: ['Abdullah ibn Mas’ud (RA)', 'Abu Ubaydah (RA)', 'Sa’d ibn Abi Waqqas (RA)', 'Amr ibn al-As (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #4999 — The Prophet (SAW) advised learning the Quran from four, naming Abdullah ibn Mas’ud (RA) first.',
  },
  {
    key: 'sahabah:anas-malik',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion served the Prophet (SAW) faithfully for 10 years in Madinah without ever hearing a harsh word?',
    hint: 'His mother Umm Sulaym brought him as a boy',
    options: ['Anas ibn Malik (RA)', 'Zayd ibn Thabit (RA)', 'Mus’ab ibn Umayr (RA)', 'Abu Dharr (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #6038 — Anas (RA) testified: "I served the Prophet for ten years, and he never said to me Uff (an expression of annoyance)."',
  },
  {
    key: 'sahabah:sad-abi-waqqas',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion was the first to shoot an arrow in the path of Allah?',
    hint: 'Among the ten promised Paradise',
    options: ['Sa’d ibn Abi Waqqas (RA)', 'Khalid ibn al-Walid (RA)', 'Talhah (RA)', 'Zubayr (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #3728 — Sa’d ibn Abi Waqqas (RA) said: "I was the first among the Arabs to shoot an arrow in Allah’s cause."',
  },
  {
    key: 'sahabah:abu-ubaydah',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion did the Prophet (SAW) call "Amin hadhihil-Ummah" (The Trustworthy One of this Nation)?',
    hint: 'One of the ten promised Paradise',
    options: ['Abu Ubaydah ibn al-Jarrah (RA)', 'Uthman ibn Affan (RA)', 'Mu’adh ibn Jabal (RA)', 'Abu Hurairah (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #3744 — "Every nation has a trustworthy one, and our trustworthy one is Abu Ubaydah ibn al-Jarrah."',
  },
  {
    key: 'sahabah:abdur-rahman-awf',
    topic: 'sahabah-heroes',
    prompt: 'Which wealthy Muhajir famously told his Ansari brother "Show me the way to the market" and gave massive charity?',
    hint: 'Among the ten promised Paradise',
    options: ['Abdur-Rahman ibn Awf (RA)', 'Bilal ibn Rabah (RA)', 'Salman al-Farisi (RA)', 'Hudhayfah (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #3780 — Through honest trade, Abdur-Rahman ibn Awf (RA) rebuilt his wealth and funded expeditions and the poor.',
  },
  {
    key: 'sahabah:muadh-jabal',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion was sent to Yemen as a judge and praised as the most knowledgeable regarding halal and haram?',
    hint: 'Asked how he would judge between people',
    options: ['Mu’adh ibn Jabal (RA)', 'Abu Dharr (RA)', 'Bilal (RA)', 'Salman al-Farisi (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #1395 — The Prophet (SAW) sent Mu’adh ibn Jabal (RA) to Yemen, teaching him to call to Tawheed, prayer, and zakah in stages.',
  },
  {
    key: 'sahabah:hudhayfah',
    topic: 'sahabah-heroes',
    prompt: 'Which Companion was known as the "Keeper of the Secret" of the Prophet (SAW) regarding the hypocrites?',
    hint: 'Also urged Uthman to unify the Mushaf',
    options: ['Hudhayfah ibn al-Yaman (RA)', 'Anas ibn Malik (RA)', 'Sa’d ibn Mu’adh (RA)', 'Abu Bakr (RA)'],
    answer: 0,
    explanation:
      'Hudhayfah (RA) was entrusted with sensitive knowledge and later alerted Caliph Uthman (RA) to differences in Quran recitation across regions. (Sahih al-Bukhari #4987)',
  },
  {
    key: 'sahabah:fatimah-zahra',
    topic: 'sahabah-heroes',
    prompt: 'Which beloved daughter of the Prophet (SAW) was described as the leader of the women of Paradise?',
    hint: 'Mother of Hasan and Husayn (RA)',
    options: ['Fatimah bint Muhammad (RA)', 'Zaynab (RA)', 'Ruqayyah (RA)', 'Umm Kulthum (RA)'],
    answer: 0,
    explanation:
      'Evidence: Sahih al-Bukhari #3624 — Fatimah (RA) was given glad tidings of being the foremost lady among the people of Paradise.',
  },
  ...SAHABAH_EXTRA,
  ...SAHABAH_P2,
]

function buildFromBank(
  bank: StudyEntry[],
  type: 'hadith' | 'sahabah',
  clue: string,
  count: number,
  topic: string,
  excludeKeys: string[]
): QuizQuestion[] {
  const safeCount = Math.max(1, Math.min(50, Math.floor(count)))
  const filtered =
    topic.endsWith('-all') ? bank : bank.filter(item => item.topic === topic)
  const poolSource = filtered.length > 0 ? filtered : bank
  const excludeSet = new Set(excludeKeys)
  const unseen = shuffle(poolSource.filter(item => !excludeSet.has(item.key)))
  const seen = shuffle(poolSource.filter(item => excludeSet.has(item.key)))
  const ordered = [...unseen, ...seen]

  const out: QuizQuestion[] = []
  for (let i = 0; i < safeCount; i += 1) {
    const entry = ordered[i % ordered.length]
    const correctText = entry.options[entry.answer]
    const options = shuffle([...entry.options])
    out.push({
      key: i < ordered.length ? entry.key : `${entry.key}:r${i}`,
      type,
      clue,
      prompt: entry.prompt,
      hint: entry.hint,
      options,
      answer: options.indexOf(correctText),
      explanation: entry.explanation,
    })
  }
  return out
}

export function generateRamadanFiqhQuestions({
  count = 10,
  excludeKeys = [],
}: {
  count?: number
  excludeKeys?: string[]
}): QuizQuestion[] {
  return buildFromBank(RAMADAN_FIQH_BANK, 'hadith', 'scroll', count, 'hadith-all', excludeKeys)
}

export function generateHadithQuestions({
  count = 10,
  topic = 'hadith-all',
  excludeKeys = [],
}: {
  count?: number
  topic?: HadithTopic
  excludeKeys?: string[]
}): QuizQuestion[] {
  if (topic === 'ramadan-fiqh') {
    return generateRamadanFiqhQuestions({ count, excludeKeys })
  }
  return buildFromBank(HADITH_BANK, 'hadith', 'scroll', count, topic, excludeKeys)
}

export function generateSahabahQuestions({
  count = 10,
  topic = 'sahabah-all',
  excludeKeys = [],
}: {
  count?: number
  topic?: SahabahTopic
  excludeKeys?: string[]
}): QuizQuestion[] {
  return buildFromBank(SAHABAH_BANK, 'sahabah', 'shield', count, topic, excludeKeys)
}
