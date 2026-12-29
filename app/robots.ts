import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Private and account pages have nothing for search engines.
      disallow: ['/admin', '/api/', '/auth/', '/import', '/signin', '/recipes/*/edit'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
