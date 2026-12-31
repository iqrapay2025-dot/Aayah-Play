import type { Metadata } from 'next'
import { HomeClient } from '@/components/HomeClient'

export const metadata: Metadata = {
  title: 'aayahplay (Aayah Play) — Live Interactive Quran & Islamic Quizzes',
  description:
    'Play live interactive Quran, Ramadan & Fiqh, Sahih Hadith, Sahabah, and General Knowledge quizzes on aayahplay (Aayah Play). Up to 1,000 players, 1v1/2v2/Open rooms, no sign-up required.',
  alternates: {
    canonical: '/',
  },
}

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What is aayahplay (Aayah Play)?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'aayahplay (Aayah Play) is a free live interactive quiz platform for Quran, Ramadan & Fiqh, Sahih Hadith, Sahabah, and General Knowledge. Hosts launch a room in seconds and up to 1,000 players join from any phone browser with no sign-up required.',
      },
    },
    {
      '@type': 'Question',
      name: 'Do players need an account or app to join?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'No. Players open the join link, scan the host QR code, or enter the 6-digit room code in any mobile or desktop browser.',
      },
    },
    {
      '@type': 'Question',
      name: 'How many players can join one room?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Each Aayah Play session supports up to 1,000 live participants simultaneously with real-time lobby and score updates.',
      },
    },
    {
      '@type': 'Question',
      name: 'How does speed-based scoring work?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Correct answers award between 500 and 1,000 points based on how quickly they are submitted during the 20-second round.',
      },
    },
  ],
}

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <HomeClient />
    </>
  )
}
