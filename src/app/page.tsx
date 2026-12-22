import type { Metadata } from 'next'
import { HomeClient } from '@/components/HomeClient'

export const metadata: Metadata = {
  title: 'Aayah Play — Live Multiplayer Surah Trivia',
  description:
    'Turn Surah trivia into live competition with waiting rooms, flat geometric avatars, 20-second speed rounds, vote distribution reveals, and animated leaderboards.',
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
        text: 'Each Aayah Play session supports up to 50 live participants simultaneously with real-time lobby and score updates.',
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
