import { Analytics } from '@vercel/analytics/next'
import type { Metadata } from 'next'
import { Plus_Jakarta_Sans, Scheherazade_New } from 'next/font/google'
import { PostHogProvider } from '@/components/PostHogProvider'
import './globals.css'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
})

const scheherazadeNew = Scheherazade_New({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Aayah Play — Live Interactive Quran Quizzes',
    template: '%s | Aayah Play',
  },
  description:
    'Turn Quran learning into live interactive quizzes for classrooms, study circles, and family nights. Play 11 quiz modes across all 114 Surahs with a 6-digit code, audio recitations, team play, and live leaderboards.',
  keywords: [
    'Aayah Play',
    'Surah trivia',
    'Quran quiz game',
    'live multiplayer quiz',
    'Islamic classroom quiz',
    'interactive Surah quiz',
  ],
  authors: [{ name: 'Aayah Play' }],
  creator: 'Aayah Play',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: 'Aayah Play',
    title: 'Aayah Play — Live Interactive Quran Quizzes',
    description:
      'Turn Quran learning into live interactive quizzes with 11 modes across all 114 Surahs, waiting rooms, audio recitations, team play, and live leaderboards.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Aayah Play — Live Interactive Quran Quizzes',
    description:
      'Turn Quran learning into live interactive quizzes with up to 50 players and 11 modes across all 114 Surahs. No app download or sign-up required.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
    },
  },
}

const webAppJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Aayah Play',
  url: siteUrl,
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  description:
    'Turn Quran learning into live interactive quizzes with 11 modes across all 114 Surahs, waiting rooms, audio recitations, team play, and live leaderboards.',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
  },
}

const themeInitScript = `
(function(){try{var k='aayahplay_color_mode';var v=localStorage.getItem(k);var d=v==='dark'||(!v&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}}catch(e){}})();
`.trim()

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${scheherazadeNew.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://cdn.islamic.network" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://cdn.islamic.network" />
      </head>
      <body className="min-h-screen font-sans text-[#0B132B] antialiased selection:bg-[#155EEF] selection:text-white">
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(webAppJsonLd).replace(/</g, '\\u003c'),
          }}
        />
        <PostHogProvider>{children}</PostHogProvider>
        <Analytics />
      </body>
    </html>
  )
}
