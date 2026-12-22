import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Live Game Room',
  description: 'Join or host a live Aayah Play Surah trivia session.',
  robots: {
    index: false,
    follow: false,
  },
}

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return children
}
