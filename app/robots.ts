import type { MetadataRoute } from 'next';
import { getPublicSiteUrl } from '@/lib/site-url';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getPublicSiteUrl();
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/admin/', '/api/', '/cart', '/checkout', '/orders/', '/demo/', '/products', '/products/'],
    }],
    ...(siteUrl ? { host: siteUrl, sitemap: new URL('/sitemap.xml', siteUrl).toString() } : {}),
  };
}
