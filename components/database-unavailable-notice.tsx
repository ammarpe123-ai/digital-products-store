export function DatabaseUnavailableNotice() {
  return (
    <div
      role="status"
      className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm leading-7 text-amber-950"
    >
      <p className="font-extrabold">پایگاه داده در دسترس نیست</p>
      <p className="mt-2">
        فروشگاه اکنون به پایگاه دادهٔ تراکنشی نیاز دارد و در نبود آن، سفارش‌ها و کاتالوگ
        نمایش داده نمی‌شوند. برای فعال‌سازی، متغیر DATABASE_URL را تنظیم کنید و مهاجرت‌ها را
        با npm run db:migrate اجرا کنید.
      </p>
    </div>
  );
}
