'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/auth/admin';
import { applyAdminOrderAction, OrderError, updateProductByAdmin } from '@/lib/orders';
import { orderActionSchema, productUpdateSchema } from '@/lib/validation';

export async function updateOrderStatusAction(formData: FormData): Promise<void> {
  if (!(await getAdminSession())) redirect('/admin/login');

  const parsed = orderActionSchema.safeParse({
    orderNumber: formData.get('orderNumber'),
    action: formData.get('action'),
  });

  let notice = 'invalid';
  if (parsed.success) {
    try {
      await applyAdminOrderAction(parsed.data.orderNumber, parsed.data.action);
      notice = 'ok';
    } catch (error) {
      notice = error instanceof OrderError ? error.code.toLowerCase() : 'error';
    }
  }

  revalidatePath('/admin');
  revalidatePath('/admin/orders');
  redirect(`/admin/orders?notice=${notice}`);
}

export async function updateProductAction(formData: FormData): Promise<void> {
  if (!(await getAdminSession())) redirect('/admin/login');

  const parsed = productUpdateSchema.safeParse({
    productId: formData.get('productId'),
    priceToman: formData.get('priceToman'),
    active: formData.get('active') === 'on',
  });

  let notice = 'invalid';
  if (parsed.success) {
    try {
      await updateProductByAdmin(parsed.data);
      notice = 'ok';
    } catch {
      notice = 'error';
    }
  }

  revalidatePath('/admin');
  revalidatePath('/admin/products');
  revalidatePath('/products');
  redirect(`/admin/products?notice=${notice}`);
}
