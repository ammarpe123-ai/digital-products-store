import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/admin/', '/api/', '/cart', '/checkout', '/orders/', '/demo/'],
    }],
    ...(siteUrl ? { host: siteUrl, sitemap: new URL('/sitemap.xml', siteUrl).toString() } : {}),
  };
}
