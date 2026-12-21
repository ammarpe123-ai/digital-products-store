import { demoProducts } from '@/lib/catalog';
import { getDb, type Executor } from '@/lib/db/client';
import { products } from '@/lib/db/schema';

/**
 * Inserts the seed catalogue. Existing rows are left untouched so an admin
 * price/visibility change is never overwritten by a redeploy.
 */
export async function seedCatalog(executor?: Executor): Promise<number> {
  const db = executor ?? getDb();
  const rows = demoProducts.map((product, index) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    summary: product.summary,
    description: [...product.description],
    categoryId: product.categoryId,
    priceToman: product.priceToman,
    includes: [...product.includes],
    license: product.license,
    fileFormat: product.fileFormat,
    version: product.version,
    preview: { ...product.preview },
    demo: true,
    active: true,
    sortOrder: index,
  }));

  await db.insert(products).values(rows).onConflictDoNothing({ target: products.id });
  return rows.length;
}
