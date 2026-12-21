import { demoProducts } from '@/lib/catalog';
import { getConfig } from '@/lib/config';
import { readDb, updateDb } from '@/lib/store/json-store';
import type { PublicProduct } from '@/lib/types';

export async function getCatalogProducts(dataDir?: string): Promise<PublicProduct[]> {
  const dir = dataDir ?? getConfig().dataDir;
  const db = await readDb(dir);
  return demoProducts.map((product) => {
    const override = db.productOverrides[product.id];
    const price =
      typeof override?.priceToman === 'number' &&
      Number.isInteger(override.priceToman) &&
      override.priceToman >= 0
        ? override.priceToman
        : product.priceToman;
    return {
      ...product,
      priceToman: price,
      active: override?.active !== false,
    };
  });
}

export async function getActiveProducts(dataDir?: string): Promise<PublicProduct[]> {
  return (await getCatalogProducts(dataDir)).filter((product) => product.active);
}

export async function getProductBySlug(
  slug: string,
  dataDir?: string,
): Promise<PublicProduct | undefined> {
  return (await getCatalogProducts(dataDir)).find((product) => product.slug === slug);
}

export async function getProductById(
  productId: string,
  dataDir?: string,
): Promise<PublicProduct | undefined> {
  return (await getCatalogProducts(dataDir)).find((product) => product.id === productId);
}

export async function updateProductByAdmin(input: {
  productId: string;
  priceToman: number;
  active: boolean;
  dataDir?: string;
  now?: Date;
}): Promise<PublicProduct> {
  const dir = input.dataDir ?? getConfig().dataDir;
  const exists = demoProducts.some((product) => product.id === input.productId);
  if (!exists) {
    throw new Error('PRODUCT_NOT_FOUND');
  }

  return updateDb(dir, (db) => {
    db.productOverrides[input.productId] = {
      priceToman: input.priceToman,
      active: input.active,
    };
    db.auditLog.push({
      id: crypto.randomUUID(),
      at: (input.now ?? new Date()).toISOString(),
      actor: 'admin',
      action: 'product.updated',
      target: input.productId,
      detail: `price=${input.priceToman};active=${input.active}`,
    });
    const base = demoProducts.find((product) => product.id === input.productId);
    if (!base) throw new Error('PRODUCT_NOT_FOUND');
    return {
      db,
      result: { ...base, priceToman: input.priceToman, active: input.active },
    };
  });
}
