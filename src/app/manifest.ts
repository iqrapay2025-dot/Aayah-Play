import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Aayah Play (aayahplay)',
    short_name: 'aayahplay',
    description:
      'Live interactive Quran, Hadith, Sahabah, Ramadan & Fiqh, and General Knowledge quizzes for classrooms, halaqahs, and families.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF9F6',
    theme_color: '#196CFF',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  }
}
