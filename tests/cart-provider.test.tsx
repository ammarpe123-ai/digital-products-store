// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CartProvider, useCart } from '@/components/cart-provider';

const STORAGE_KEY = 'dps_cart_v1';

function Harness() {
  const { add, update, remove, count, ready } = useCart();
  return (
    <div>
      <button type="button" onClick={() => add('demo-photo-preset')}>
        add
      </button>
      <button type="button" onClick={() => update('demo-photo-preset', 3)}>
        set-three
      </button>
      <button type="button" onClick={() => remove('demo-photo-preset')}>
        remove
      </button>
      <span data-testid="count">{count}</span>
      <span data-testid="ready">{String(ready)}</span>
    </div>
  );
}

function renderCart() {
  return render(
    <CartProvider>
      <Harness />
    </CartProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => cleanup());

describe('CartProvider', () => {
  it('adds an item, updates the count and persists to localStorage', async () => {
    const user = userEvent.setup();
    renderCart();

    await user.click(screen.getByRole('button', { name: 'add' }));

    expect(screen.getByTestId('count')).toHaveTextContent('1');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      { productId: 'demo-photo-preset', quantity: 1 },
    ]);
  });

  it('updates and removes quantities', async () => {
    const user = userEvent.setup();
    renderCart();

    await user.click(screen.getByRole('button', { name: 'add' }));
    await user.click(screen.getByRole('button', { name: 'set-three' }));
    expect(screen.getByTestId('count')).toHaveTextContent('3');

    await user.click(screen.getByRole('button', { name: 'remove' }));
    expect(screen.getByTestId('count')).toHaveTextContent('0');
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([]);
  });

  it('tolerates malformed stored data without crashing', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-json');
    const user = userEvent.setup();
    renderCart();

    expect(screen.getByTestId('count')).toHaveTextContent('0');
    await user.click(screen.getByRole('button', { name: 'add' }));
    expect(screen.getByTestId('count')).toHaveTextContent('1');
  });
});
