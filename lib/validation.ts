import { z } from 'zod';
import { MAX_CART_ITEMS, MAX_QUANTITY } from '@/lib/constants';

const productIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'شناسهٔ محصول نامعتبر است.');

export const cartLineSchema = z.object({
  productId: productIdSchema,
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .default('')
    .transform((value) => (value.length > 0 ? value : undefined));

export const customerSchema = z.object({
  fullName: z.string().trim().min(2, 'نام را کامل وارد کنید.').max(80),
  email: z
    .string()
    .trim()
    .max(120)
    .refine((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'ایمیل معتبر نیست.'),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .default('')
    .refine(
      (value) => value.length === 0 || /^09\d{9}$/.test(value),
      'شمارهٔ موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد.',
    )
    .transform((value) => (value.length > 0 ? value : undefined)),
  note: optionalText(500),
});

export const checkoutSchema = z.object({
  items: z
    .array(cartLineSchema)
    .min(1, 'سبد خرید خالی است.')
    .max(MAX_CART_ITEMS)
    .refine(
      (items) => new Set(items.map((item) => item.productId)).size === items.length,
      'هر محصول فقط یک بار قابل افزودن است.',
    ),
  customer: customerSchema,
  acknowledgeDemo: z.boolean().optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const demoPaymentSchema = z.object({
  orderNumber: z.string().regex(/^DP-[A-Z0-9]{6,16}$/),
  accessToken: z.string().min(20).max(200),
});

export const adminLoginSchema = z.object({
  password: z.string().min(1).max(256),
});

export const productUpdateSchema = z.object({
  productId: z.string().trim().min(1).max(64),
  priceToman: z.coerce.number().int().min(0).max(1_000_000_000),
  active: z.boolean(),
});

export const orderActionSchema = z.object({
  orderNumber: z.string().regex(/^DP-[A-Z0-9]{6,16}$/),
  action: z.enum(['fulfill', 'cancel']),
});

export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue?.message ?? 'ورودی نامعتبر است.';
}
