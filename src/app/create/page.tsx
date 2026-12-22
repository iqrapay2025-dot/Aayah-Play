import type { Metadata } from 'next'
import { CreateQuizClient } from '@/components/CreateQuizClient'

export const metadata: Metadata = {
  title: 'Create Quiz Presentation',
  description:
    'Build live Surah trivia presentations by typing questions, uploading CSV/JSON decks, or generating randomized rounds from all 114 Surahs.',
  alternates: {
    canonical: '/create',
  },
}

export default function CreateQuizPage() {
  return <CreateQuizClient />
}
