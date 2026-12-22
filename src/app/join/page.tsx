import type { Metadata } from 'next'
import { JoinClient } from '@/components/JoinClient'

export const metadata: Metadata = {
  title: 'Join Room',
  description:
    'Enter your 6-digit Aayah Play room code, choose a nickname and flat geometric avatar, and step into the live waiting room.',
  alternates: {
    canonical: '/join',
  },
}

export default function JoinPage() {
  return <JoinClient />
}
