import type { Metadata, Viewport } from 'next';
import { Vazirmatn } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/components/cart-provider';
import { DemoBanner } from '@/components/demo-banner';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';

const vazirmatn = Vazirmatn({ subsets: ['arabic', 'latin'], display: 'swap', variable: '--font-vazirmatn' });
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: { default: 'AURORA | ابزارهای آنلاین کسب‌وکار', template: '%s | AURORA' },
  description: 'ده ابزار آنلاین فارسی برای فروشندگان و کسب‌وکارهای ایرانی؛ محاسبه سود، فاکتور، تولید محتوا، سئو، فشرده‌سازی تصویر و مدیریت داده.',
  applicationName: 'AURORA Tools',
  category: 'business',
  robots: siteUrl ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: { type: 'website', locale: 'fa_IR', siteName: 'AURORA Tools', title: 'AURORA | ابزارهای آنلاین کسب‌وکار', description: 'ابزارهای کاربردی فارسی برای فروش، محتوا و مدیریت کسب‌وکار.' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#080e1b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fa" dir="rtl" className={vazirmatn.variable}><body>
    <a className="skip-link" href="#main">رفتن به محتوای اصلی</a>
    <DemoBanner />
    <CartProvider><SiteHeader /><main id="main" className="min-h-[60vh]">{children}</main><SiteFooter /></CartProvider>
  </body></html>;
}
