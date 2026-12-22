import type { MetadataRoute } from 'next'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/create', '/join', '/how-to-play', '/about', '/privacy'],
        disallow: ['/api/', '/play/'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
