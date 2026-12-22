import type { Metadata } from 'next'
import { HowToPlayClient } from '@/components/HowToPlayClient'

export const metadata: Metadata = {
  title: 'How to Play',
  description:
    'Learn how Aayah Play runs live Surah trivia sessions: waiting room avatars, 20-second speed scoring, vote distribution reveals, and animated leaderboards.',
  alternates: {
    canonical: '/how-to-play',
  },
}

export default function HowToPlayPage() {
  return <HowToPlayClient />
}
