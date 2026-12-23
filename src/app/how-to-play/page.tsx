import type { Metadata } from 'next'
import { HowToPlayClient } from '@/components/HowToPlayClient'

export const metadata: Metadata = {
  title: 'How to Play',
  description:
    'Learn how Aayah Play runs live Quran, Hadith, Sahabah, and General quizzes: waiting room chat, Host Also Plays, 80% auto-flow timers, full leaderboards, and shareable result cards.',
  alternates: {
    canonical: '/how-to-play',
  },
}

export default function HowToPlayPage() {
  return <HowToPlayClient />
}
