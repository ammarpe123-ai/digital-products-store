import type { Metadata } from 'next';
import { CartView } from '@/components/cart-view';
import { loadActiveCatalog } from '@/lib/orders';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'سبد خرید',
  description: 'بازبینی اقلام سبد خرید در فروشگاه نمایشی.',
};

export default async function CartPage() {
  const { products } = await loadActiveCatalog();

  return (
    <div className="container-page py-12">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-black sm:text-4xl">سبد خرید</h1>
        <p className="mt-3 text-sm leading-7 text-ink-soft">
          سبد خرید در مرورگر شما نگه‌داری می‌شود. قیمت‌ها نمایشی هستند و هنگام ساخت سفارش،
          سرور آن‌ها را از کاتالوگ خودش دوباره محاسبه می‌کند.
        </p>
      </header>
      <CartView products={products} />
    </div>
  );
}
