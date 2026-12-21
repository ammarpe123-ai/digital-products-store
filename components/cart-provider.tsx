'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { addLine, removeLine, setQuantity } from '@/lib/cart';
import {
  getCartSnapshot,
  getReadyClient,
  getReadyServer,
  getServerCartSnapshot,
  mutateCart,
  subscribeCart,
  subscribeNoop,
} from '@/lib/cart-store';
import type { CartLine } from '@/lib/types';

interface CartContextValue {
  lines: CartLine[];
  ready: boolean;
  count: number;
  add: (productId: string, quantity?: number) => void;
  update: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const lines = useSyncExternalStore(subscribeCart, getCartSnapshot, getServerCartSnapshot);
  const ready = useSyncExternalStore(subscribeNoop, getReadyClient, getReadyServer);

  const add = useCallback((productId: string, quantity = 1) => {
    mutateCart((current) => addLine(current, productId, quantity));
  }, []);

  const update = useCallback((productId: string, quantity: number) => {
    mutateCart((current) => setQuantity(current, productId, quantity));
  }, []);

  const remove = useCallback((productId: string) => {
    mutateCart((current) => removeLine(current, productId));
  }, []);

  const clear = useCallback(() => mutateCart(() => []), []);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      ready,
      count: lines.reduce((total, line) => total + line.quantity, 0),
      add,
      update,
      remove,
      clear,
    }),
    [lines, ready, add, update, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return context;
}
