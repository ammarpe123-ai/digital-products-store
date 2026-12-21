'use client';

import { useState } from 'react';
import { useCart } from '@/components/cart-provider';

export function AddToCart({ productId, disabled = false }: { productId: string; disabled?: boolean }) {
  const { add } = useCart();
  const [message, setMessage] = useState('');

  return (
    <div>
      <button
        type="button"
        className="btn btn-primary w-full sm:w-auto"
        disabled={disabled}
        onClick={() => {
          add(productId, 1);
          setMessage('به سبد خرید اضافه شد.');
        }}
      >
        افزودن به سبد خرید
      </button>
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm font-medium text-brand-dark">
        {message}
      </p>
    </div>
  );
}
