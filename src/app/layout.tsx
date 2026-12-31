import { Analytics } from '@vercel/analytics/next'
import type { Metadata } from 'next'
import { Plus_Jakarta_Sans, Scheherazade_New } from 'next/font/google'
import { PageViewTracker } from '@/components/PageViewTracker'
import { PostHogProvider } from '@/components/PostHogProvider'
import { ScrollToTop } from '@/components/ScrollToTop'
import { SITE_BRAND, SITE_EMAIL, SITE_NAME, SITE_URL } from '@/lib/seo'
import './globals.css'

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
const bingVerification = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION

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
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_BRAND,
  title: {
    default: 'aayahplay (Aayah Play) — Live Interactive Quran & Islamic Quizzes',
    template: '%s | aayahplay',
  },
  description:
    'aayahplay (Aayah Play) turns Quran and Islamic learning into live interactive quizzes for classrooms, halaqahs, and family nights. Play 14 quiz modes — Quran, Ramadan & Fiqh, Sahih Hadith, Sahabah, and General Knowledge — up to 1,000 players, no sign-up required.',
  keywords: [
    'aayahplay',
    'Aayah Play',
    'AayahPlay',
    'aayah play',
    'Quran quiz game',
    'Islamic quiz platform',
    'Ramadan quiz',
    'Fiqh quiz',
    'Sahih Hadith quiz',
    'Sahabah quiz',
    'Surah trivia',
    'live multiplayer Islamic quiz',
    'Islamic classroom quiz',
    'interactive Surah quiz',
  ],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_BRAND,
  publisher: SITE_NAME,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: SITE_BRAND,
    title: 'aayahplay (Aayah Play) — Live Interactive Quran & Islamic Quizzes',
    description:
      'Play live interactive Quran, Ramadan & Fiqh, Sahih Hadith, Sahabah, and General Knowledge quizzes on aayahplay. Host 1v1, 2v2, or Open rooms up to 1,000 players with no sign-up needed.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'aayahplay (Aayah Play) — Live Interactive Quran & Islamic Quizzes',
    description:
      'Join aayahplay for 14 live quiz modes across Quran, Ramadan & Fiqh, Sahih Hadith, Sahabah & General Knowledge. Up to 1,000 players, no app download required.',
  },
  verification:
    googleVerification || bingVerification
      ? {
          google: googleVerification || undefined,
          other: bingVerification ? { 'msvalidate.01': bingVerification } : undefined,
        }
      : undefined,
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

const structuredDataJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_BRAND,
      alternateName: [SITE_NAME, 'AayahPlay', 'aayah play'],
      description:
        'Live interactive Quran, Ramadan & Fiqh, Sahih Hadith, Sahabah, and General Knowledge quiz platform.',
      inLanguage: 'en',
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      alternateName: [SITE_BRAND, 'AayahPlay'],
      url: SITE_URL,
      logo: `${SITE_URL}/brand/logo-light.png`,
      email: SITE_EMAIL,
      founder: {
        '@type': 'Person',
        name: 'Muhammad Jumah',
      },
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE_URL}/#webapp`,
      name: SITE_NAME,
      alternateName: [SITE_BRAND, 'AayahPlay'],
      url: SITE_URL,
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      description:
        'Turn Quran and Islamic learning into live interactive quizzes across Quran, Ramadan & Fiqh, Sahih Hadith, Sahabah & General Knowledge in 1v1, 2v2, or Open rooms up to 1,000 players.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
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
            __html: JSON.stringify(structuredDataJsonLd).replace(/</g, '\\u003c'),
          }}
        />
        <PostHogProvider>
          <ScrollToTop />
          <PageViewTracker />
          {children}
        </PostHogProvider>
        <Analytics />
      </body>
    </html>
  )
}
