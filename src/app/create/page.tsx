import type { Metadata } from 'next'
import { CreateQuizClient } from '@/components/CreateQuizClient'

export const metadata: Metadata = {
  title: 'Host a Quiz',
  description:
    "Configure and launch a live multiplayer Surah trivia room from our verified Qur'an database — pick quiz mode, topic, timer, and team settings.",
  alternates: {
    canonical: '/create',
  },
}

export default function CreateQuizPage() {
  return <CreateQuizClient />
}
