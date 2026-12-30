import type { Metadata } from 'next'
import { SponsorClient } from '@/components/SponsorClient'

export const metadata: Metadata = {
  title: 'Sponsor & Support',
  description:
    'Partner with aayahplay to sponsor live Quran, Hadith, Sahabah, and Ramadan Quiz League sessions, or support keeping core play free for classrooms and families.',
  alternates: {
    canonical: '/sponsor',
  },
}

export default function SponsorPage() {
  return <SponsorClient />
}
