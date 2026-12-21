import type { Category, CategoryId, PublicProduct, Product } from '@/lib/types';

export const categories: readonly Category[] = [
  {
    id: 'templates',
    name: 'قالب و پوسته',
    description: 'قالب‌های نمایشی برای وب‌سایت و ارائه',
  },
  {
    id: 'ebooks',
    name: 'کتاب و راهنما',
    description: 'راهنماهای متنی با محتوای نمونه',
  },
  {
    id: 'presets',
    name: 'پریست تصویر',
    description: 'تنظیمات نمونه برای ویرایش عکس',
  },
  {
    id: 'design-assets',
    name: 'فایل طراحی',
    description: 'بسته‌های نمونه برای طراحان',
  },
];

const CATEGORY_IDS = new Set<string>(categories.map((category) => category.id));

export function isCategoryId(value: string): value is CategoryId {
  return CATEGORY_IDS.has(value);
}

export function getCategory(id: CategoryId): Category {
  const category = categories.find((entry) => entry.id === id);
  if (!category) {
    throw new Error(`Unknown category: ${id}`);
  }
  return category;
}

/**
 * Seed catalogue. Every entry is intentionally labelled as demo content:
 * there is no real file behind it and no claim of being a purchasable good.
 */
export const demoProducts: readonly Product[] = [
  {
    id: 'demo-storefront-template',
    slug: 'demo-storefront-template',
    name: 'قالب فروشگاه «آفتاب» (نمونه)',
    summary:
      'یک قالب نمایشی برای فروشگاه محصولات دیجیتال با صفحهٔ محصول، سبد خرید و چیدمان موبایل‌محور.',
    description: [
      'این محصول یک نمونهٔ نمایشی است و فایل واقعی قالب در این نسخه وجود ندارد. هدف آن نمایش ساختار صفحهٔ محصول و جریان خرید است.',
      'چیدمان پیشنهادی برای فروشگاه‌های کوچک طراحی شده: تصویر شاخص، توضیح کوتاه، فهرست اقلام و بخش مجوز.',
      'در مرحلهٔ بعد، فایل قالب اصلی و پیش‌نمایش تعاملی به‌صورت امن اضافه می‌شود.',
    ],
    categoryId: 'templates',
    priceToman: 490_000,
    includes: ['صفحهٔ محصول نمونه', 'چیدمان سبد خرید', 'راهنمای نصب متنی'],
    license: 'نمونهٔ نمایشی — مجوز واقعی صادر نمی‌شود',
    fileFormat: 'بدون فایل واقعی (فقط نمایش)',
    version: '0.1-demo',
    preview: { from: '#0f766e', to: '#0b3b36', motif: 'grid', label: 'پیش‌نمایش جایگزین' },
    demo: true,
  },
  {
    id: 'demo-ebook-launch-guide',
    slug: 'demo-ebook-launch-guide',
    name: 'کتاب راهنمای راه‌اندازی فروشگاه (نمونه)',
    summary:
      'راهنمای متنی نمونه دربارهٔ برنامه‌ریزی محصول دیجیتال، قیمت‌گذاری و مسیر خرید مشتری.',
    description: [
      'این کتاب یک محتوای نمونهٔ کوتاه است و ادعای راهنمای تجاری معتبر ندارد.',
      'فصل‌های پیشنهادی شامل شناخت مخاطب، تعریف محدودهٔ محصول و آماده‌سازی برای پرداخت آنلاین است.',
      'نسخهٔ کامل و ویرایش‌شده پس از تعیین مالک محتوا و بازبینی حقوقی منتشر می‌شود.',
    ],
    categoryId: 'ebooks',
    priceToman: 185_000,
    includes: ['فایل متنی نمونه', 'فهرست فصل‌های پیشنهادی', 'چک‌لیست نمایشی'],
    license: 'نمونهٔ نمایشی — مجوز واقعی صادر نمی‌شود',
    fileFormat: 'متن ساده (نمایشی)',
    version: '0.1-demo',
    preview: { from: '#b45309', to: '#7c2d12', motif: 'waves', label: 'پیش‌نمایش جایگزین' },
    demo: true,
  },
  {
    id: 'demo-photo-preset',
    slug: 'demo-photo-preset',
    name: 'پریست رتوش «نسیم» (نمونه)',
    summary:
      'بستهٔ نمونهٔ تنظیمات رنگ و نور برای نمایش ساختار یک محصول تصویری در فروشگاه.',
    description: [
      'این بسته شامل فایل پریست واقعی نیست و فقط برای آزمایش صفحهٔ محصول و سبد خرید ارائه شده است.',
      'تنظیمات پیشنهادی در توضیحات نمونه ذکر شده‌اند تا ساختار ارائهٔ محصول روشن باشد.',
      'فایل‌های سازگار با نرم‌افزارهای تصویربرداری در مرحلهٔ تحویل واقعی اضافه خواهند شد.',
    ],
    categoryId: 'presets',
    priceToman: 240_000,
    includes: ['توضیح تنظیمات نمونه', 'راهنمای استفادهٔ نمایشی', 'بدون فایل پریست واقعی'],
    license: 'نمونهٔ نمایشی — مجوز واقعی صادر نمی‌شود',
    fileFormat: 'بدون فایل واقعی (فقط نمایش)',
    version: '0.1-demo',
    preview: { from: '#7c3aed', to: '#3b0764', motif: 'dots', label: 'پیش‌نمایش جایگزین' },
    demo: true,
  },
  {
    id: 'demo-line-icon-pack',
    slug: 'demo-line-icon-pack',
    name: 'بستهٔ آیکون خطی «ساده» (نمونه)',
    summary:
      'مجموعهٔ نمونهٔ آیکون‌های خطی برای نمایش دسته‌بندی فایل‌های طراحی در فروشگاه.',
    description: [
      'این محصول یک نمونهٔ ساختاری است و فایل SVG واقعی همراه ندارد.',
      'دسته‌بندی و فهرست اقلام برای نشان دادن نحوهٔ ارائهٔ بسته‌های طراحی در نظر گرفته شده است.',
      'بستهٔ نهایی باید دارای مجوز مشخص، نسخه‌بندی و پیش‌نمایش واقعی باشد.',
    ],
    categoryId: 'design-assets',
    priceToman: 150_000,
    includes: ['فهرست نمونهٔ آیکون‌ها', 'راهنمای مجوز نمایشی', 'بدون فایل SVG واقعی'],
    license: 'نمونهٔ نمایشی — مجوز واقعی صادر نمی‌شود',
    fileFormat: 'بدون فایل واقعی (فقط نمایش)',
    version: '0.1-demo',
    preview: { from: '#0e7490', to: '#164e63', motif: 'diagonal', label: 'پیش‌نمایش جایگزین' },
    demo: true,
  },
  {
    id: 'demo-presentation-template',
    slug: 'demo-presentation-template',
    name: 'قالب ارائهٔ «مینیمال» (نمونه)',
    summary:
      'چیدمان نمونهٔ اسلاید برای معرفی محصول، همراه با توضیح ساختار و محدودیت‌های نسخهٔ نمایشی.',
    description: [
      'این قالب ارائه نمونه است و فایل اسلاید قابل ویرایش ندارد.',
      'ساختار پیشنهادی شامل صفحهٔ عنوان، معرفی محصول، قیمت‌گذاری و پرسش‌های متداول است.',
      'پیش‌نمایش واقعی و فایل قابل دانلود در مرحلهٔ بعد و پس از تعیین مالکیت محتوا اضافه می‌شود.',
    ],
    categoryId: 'templates',
    priceToman: 320_000,
    includes: ['ساختار نمونهٔ اسلاید', 'راهنمای ارائهٔ نمایشی', 'بدون فایل قابل ویرایش'],
    license: 'نمونهٔ نمایشی — مجوز واقعی صادر نمی‌شود',
    fileFormat: 'بدون فایل واقعی (فقط نمایش)',
    version: '0.1-demo',
    preview: { from: '#be123c', to: '#4c0519', motif: 'grid', label: 'پیش‌نمایش جایگزین' },
    demo: true,
  },
];

const ARABIC_TO_PERSIAN: ReadonlyArray<[RegExp, string]> = [
  [/ي/g, 'ی'],
  [/ك/g, 'ک'],
  [/ة/g, 'ه'],
];

export function normalizeQuery(raw: string | undefined | null): string {
  if (!raw) return '';
  let value = raw.trim().toLocaleLowerCase('fa-IR');
  for (const [pattern, replacement] of ARABIC_TO_PERSIAN) {
    value = value.replace(pattern, replacement);
  }
  return value.replace(/\s+/g, ' ');
}

export interface ProductFilter {
  query?: string;
  category?: string;
}

export function filterProducts<T extends PublicProduct>(
  products: readonly T[],
  filter: ProductFilter,
): T[] {
  const query = normalizeQuery(filter.query);
  const category = filter.category;

  return products.filter((product) => {
    if (!product.active) return false;
    if (category && product.categoryId !== category) return false;
    if (!query) return true;

    const categoryName = categories.find((entry) => entry.id === product.categoryId)?.name ?? '';
    const haystack = normalizeQuery(
      [product.name, product.summary, product.description.join(' '), categoryName].join(' '),
    );
    return haystack.includes(query);
  });
}

export function findProductBySlug<T extends PublicProduct>(
  products: readonly T[],
  slug: string,
): T | undefined {
  return products.find((product) => product.slug === slug);
}
