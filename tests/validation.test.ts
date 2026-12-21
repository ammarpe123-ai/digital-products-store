import { describe, expect, it } from 'vitest';
import { checkoutSchema, orderActionSchema, productUpdateSchema } from '@/lib/validation';

const validCheckout = {
  items: [{ productId: 'demo-photo-preset', quantity: 1 }],
  customer: { fullName: 'کاربر نمونه', email: 'user@example.com' },
  acknowledgeDemo: true,
};

describe('checkout validation', () => {
  it('accepts a valid payload and trims fields', () => {
    const parsed = checkoutSchema.parse({
      ...validCheckout,
      customer: { fullName: '  کاربر نمونه  ', email: ' User@Example.com ', phone: '09123456789' },
    });
    expect(parsed.customer.fullName).toBe('کاربر نمونه');
    expect(parsed.customer.email).toBe('User@Example.com');
    expect(parsed.customer.phone).toBe('09123456789');
  });

  it('rejects bad emails, phones, quantities and duplicate products', () => {
    expect(
      checkoutSchema.safeParse({
        ...validCheckout,
        customer: { fullName: 'کاربر نمونه', email: 'not-an-email' },
      }).success,
    ).toBe(false);

    expect(
      checkoutSchema.safeParse({
        ...validCheckout,
        customer: { fullName: 'کاربر نمونه', email: 'a@b.co', phone: '12345' },
      }).success,
    ).toBe(false);

    expect(
      checkoutSchema.safeParse({
        ...validCheckout,
        items: [{ productId: 'demo-photo-preset', quantity: 11 }],
      }).success,
    ).toBe(false);

    expect(
      checkoutSchema.safeParse({
        ...validCheckout,
        items: [
          { productId: 'demo-photo-preset', quantity: 1 },
          { productId: 'demo-photo-preset', quantity: 2 },
        ],
      }).success,
    ).toBe(false);
  });

  it('rejects invalid product ids and empty carts', () => {
    expect(checkoutSchema.safeParse({ ...validCheckout, items: [] }).success).toBe(false);
    expect(
      checkoutSchema.safeParse({
        ...validCheckout,
        items: [{ productId: '../etc/passwd', quantity: 1 }],
      }).success,
    ).toBe(false);
  });
});

describe('admin validation', () => {
  it('coerces price input and rejects negative or fractional prices', () => {
    const parsed = productUpdateSchema.parse({
      productId: 'demo-photo-preset',
      priceToman: '250000',
      active: true,
    });
    expect(parsed.priceToman).toBe(250_000);
    expect(
      productUpdateSchema.safeParse({ productId: 'demo-photo-preset', priceToman: -1, active: true })
        .success,
    ).toBe(false);
    expect(
      productUpdateSchema.safeParse({ productId: 'demo-photo-preset', priceToman: 1.5, active: true })
        .success,
    ).toBe(false);
  });

  it('only allows known order actions', () => {
    expect(
      orderActionSchema.safeParse({ orderNumber: 'DP-ABC12345', action: 'fulfill' }).success,
    ).toBe(true);
    expect(orderActionSchema.safeParse({ orderNumber: 'DP-ABC12345', action: 'pay' }).success).toBe(
      false,
    );
    expect(orderActionSchema.safeParse({ orderNumber: 'bad', action: 'cancel' }).success).toBe(
      false,
    );
  });
});
