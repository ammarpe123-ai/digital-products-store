import type { MetadataRoute } from 'next';
import { tools } from '@/lib/tools/catalog';
import { getPublicSiteUrl } from '@/lib/site-url';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getPublicSiteUrl();
  if (!siteUrl) return [];
  const base = new URL(siteUrl);
  const pages = ['/', '/tools', '/about', ...tools.map((tool) => `/tools/${tool.slug}`)];
  return pages.map((path, index) => ({
    url: new URL(path, base).toString(),
    lastModified: new Date(),
    changeFrequency: index < 2 ? 'weekly' : 'monthly',
    priority: index === 0 ? 1 : index === 1 ? 0.9 : 0.75,
  }));
}
