import type { ProductPreview } from '@/lib/types';

const patterns: Record<ProductPreview['motif'], { image: string; size?: string }> = {
  grid: {
    image:
      'repeating-linear-gradient(0deg, transparent 0 23px, rgba(255,255,255,0.14) 23px 24px), repeating-linear-gradient(90deg, transparent 0 23px, rgba(255,255,255,0.14) 23px 24px)',
  },
  waves: {
    image:
      'radial-gradient(circle at 25% 15%, rgba(255,255,255,0.28), transparent 42%), radial-gradient(circle at 78% 75%, rgba(255,255,255,0.18), transparent 46%)',
  },
  dots: {
    image: 'radial-gradient(rgba(255,255,255,0.3) 1.5px, transparent 1.6px)',
    size: '18px 18px',
  },
  diagonal: {
    image:
      'repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0 2px, transparent 2px 18px)',
  },
};

export function PreviewArt({
  preview,
  className = '',
  labelClassName = '',
}: {
  preview: ProductPreview;
  className?: string;
  labelClassName?: string;
}) {
  const pattern = patterns[preview.motif];
  return (
    <div
      role="img"
      aria-label={`پیش‌نمایش گرافیکی جایگزین برای ${preview.label}`}
      className={`relative overflow-hidden ${className}`}
      style={{
        backgroundColor: preview.from,
        backgroundImage: `${pattern.image}, linear-gradient(135deg, ${preview.from}, ${preview.to})`,
        backgroundSize: pattern.size,
      }}
    >
      <div
        aria-hidden="true"
        className="absolute -left-8 -top-10 h-32 w-32 rounded-full border-[14px] border-white/15"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-12 -right-6 h-36 w-36 rotate-12 rounded-[2rem] border-2 border-white/20"
      />
      <span
        className={`absolute bottom-3 left-3 rounded-full bg-black/30 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur ${labelClassName}`}
      >
        {preview.label}
      </span>
    </div>
  );
}
