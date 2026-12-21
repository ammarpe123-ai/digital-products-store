import { asc, eq } from 'drizzle-orm';
import { getConfig } from '@/lib/config';
import { getDb, type AppDatabase } from '@/lib/db/client';
import { auditLog, products } from '@/lib/db/schema';
import type { CategoryId, ProductPreview, PublicProduct } from '@/lib/types';

type ProductRow = typeof products.$inferSelect;

export interface CatalogOptions {
  db?: AppDatabase;
}

export interface ProductFileMetadata {
  productId: string;
  storageKey: string;
  fileName: string;
  contentType: string;
}

export function toPublicProduct(row: ProductRow): PublicProduct {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    summary: row.summary,
    description: row.description,
    categoryId: row.categoryId as CategoryId,
    priceToman: row.priceToman,
    includes: row.includes,
    license: row.license,
    fileFormat: row.fileFormat,
    version: row.version,
    preview: row.preview as unknown as ProductPreview,
    demo: row.demo,
    active: row.active,
  };
}

export async function getCatalogProducts(options: CatalogOptions = {}): Promise<PublicProduct[]> {
  const db = options.db ?? getDb();
  const rows = await db
    .select()
    .from(products)
    .orderBy(asc(products.sortOrder), asc(products.id));
  return rows.map(toPublicProduct);
}

export async function getActiveProducts(options: CatalogOptions = {}): Promise<PublicProduct[]> {
  return (await getCatalogProducts(options)).filter((product) => product.active);
}

export async function getProductBySlug(
  slug: string,
  options: CatalogOptions = {},
): Promise<PublicProduct | undefined> {
  const db = options.db ?? getDb();
  const [row] = await db.select().from(products).where(eq(products.slug, slug)).limit(1);
  return row ? toPublicProduct(row) : undefined;
}

export async function getProductById(
  productId: string,
  options: CatalogOptions = {},
): Promise<PublicProduct | undefined> {
  const db = options.db ?? getDb();
  const [row] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
  return row ? toPublicProduct(row) : undefined;
}

/**
 * Private storage metadata for a purchased product. Kept out of
 * `PublicProduct` so a storage key can never reach the storefront UI.
 */
export async function getProductFileMetadata(
  productId: string,
  options: CatalogOptions = {},
): Promise<ProductFileMetadata | null> {
  const db = options.db ?? getDb();
  const [row] = await db
    .select({
      productId: products.id,
      storageKey: products.fileStorageKey,
      fileName: products.fileName,
      contentType: products.fileContentType,
    })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);
  if (!row?.storageKey || !row.fileName || !row.contentType) return null;
  return {
    productId: row.productId,
    storageKey: row.storageKey,
    fileName: row.fileName,
    contentType: row.contentType,
  };
}

export async function updateProductByAdmin(input: {
  productId: string;
  priceToman: number;
  active: boolean;
  db?: AppDatabase;
  now?: Date;
}): Promise<PublicProduct> {
  const db = input.db ?? getDb();
  const now = input.now ?? new Date();

  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(products)
      .set({ priceToman: input.priceToman, active: input.active, updatedAt: now })
      .where(eq(products.id, input.productId))
      .returning();
    if (!row) throw new Error('PRODUCT_NOT_FOUND');

    await tx.insert(auditLog).values({
      at: now,
      actor: 'admin',
      action: 'product.updated',
      target: input.productId,
      detail: `price=${input.priceToman};active=${input.active}`,
    });

    return toPublicProduct(row);
  });
}

export interface CatalogSnapshot {
  products: PublicProduct[];
  /** False when the database is missing or unreachable. */
  available: boolean;
}

function logCatalogFailure(error: unknown): void {
  console.error(
    'catalog_unavailable',
    error instanceof Error ? `${error.name}: ${error.message}` : 'unknown error',
  );
}

/**
 * Page-level read helper. A storefront page must render an explicit
 * "catalogue unavailable" notice instead of a 500 or a silently empty shop when
 * the database is missing, so the failure is visible and honest.
 */
export async function loadCatalog(): Promise<CatalogSnapshot> {
  if (!getConfig().database.configured) return { products: [], available: false };
  try {
    return { products: await getCatalogProducts(), available: true };
  } catch (error) {
    logCatalogFailure(error);
    return { products: [], available: false };
  }
}

export async function loadActiveCatalog(): Promise<CatalogSnapshot> {
  if (!getConfig().database.configured) return { products: [], available: false };
  try {
    return { products: await getActiveProducts(), available: true };
  } catch (error) {
    logCatalogFailure(error);
    return { products: [], available: false };
  }
}
