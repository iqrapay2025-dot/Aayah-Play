import type { Metadata } from 'next'
import { CreateQuizClient } from '@/components/CreateQuizClient'

export const metadata: Metadata = {
  title: 'Host a Quiz',
  description:
    'Configure and launch a live multiplayer quiz across 14 modes — Quran, Sahih Hadith with evidence, Sahabah, and General Quiz — in 1v1, 2v2, or Open rooms.',
  alternates: {
    canonical: '/create',
  },
}

export default function CreateQuizPage() {
  return <CreateQuizClient />
}
