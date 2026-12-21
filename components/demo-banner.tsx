import { DEMO_BANNER_TEXT } from '@/lib/constants';

export function DemoBanner() {
  return (
    <div role="note" className="bg-ink px-4 py-2 text-center text-xs text-sand sm:text-sm">
      <span className="font-bold text-amber-300">حالت نمایشی</span>
      <span className="mx-2 text-sand/50">|</span>
      {DEMO_BANNER_TEXT}
    </div>
  );
}
