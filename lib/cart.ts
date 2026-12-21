import { MAX_CART_ITEMS, MAX_QUANTITY } from '@/lib/constants';
import type { CartLine } from '@/lib/types';

const PRODUCT_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/;

function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(quantity)));
}

export function addLine(lines: readonly CartLine[], productId: string, quantity = 1): CartLine[] {
  if (!PRODUCT_ID_PATTERN.test(productId)) return [...lines];
  const safeQuantity = clampQuantity(quantity);
  const existing = lines.find((line) => line.productId === productId);

  if (existing) {
    return lines.map((line) =>
      line.productId === productId
        ? { ...line, quantity: clampQuantity(line.quantity + safeQuantity) }
        : line,
    );
  }
  if (lines.length >= MAX_CART_ITEMS) return [...lines];
  return [...lines, { productId, quantity: safeQuantity }];
}

export function setQuantity(
  lines: readonly CartLine[],
  productId: string,
  quantity: number,
): CartLine[] {
  if (quantity <= 0) return removeLine(lines, productId);
  return lines.map((line) =>
    line.productId === productId ? { ...line, quantity: clampQuantity(quantity) } : line,
  );
}

export function removeLine(lines: readonly CartLine[], productId: string): CartLine[] {
  return lines.filter((line) => line.productId !== productId);
}

/** Defensive parser for data read back from localStorage. */
export function sanitizeLines(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const result: CartLine[] = [];
  const seen = new Set<string>();

  for (const entry of value) {
    if (result.length >= MAX_CART_ITEMS) break;
    if (typeof entry !== 'object' || entry === null) continue;
    const record = entry as Record<string, unknown>;
    const productId = record.productId;
    const quantity = record.quantity;
    if (typeof productId !== 'string' || !PRODUCT_ID_PATTERN.test(productId)) continue;
    if (typeof quantity !== 'number' || !Number.isInteger(quantity)) continue;
    if (seen.has(productId)) continue;
    seen.add(productId);
    result.push({ productId, quantity: clampQuantity(quantity) });
  }
  return result;
}

export interface PricedLine {
  productId: string;
  name: string;
  slug: string;
  unitPriceToman: number;
  quantity: number;
  lineTotalToman: number;
  available: boolean;
}

export interface PricedCart {
  lines: PricedLine[];
  subtotalToman: number;
  count: number;
  unavailableProductIds: string[];
}

export function priceCart(
  lines: readonly CartLine[],
  products: readonly {
    id: string;
    name: string;
    slug: string;
    priceToman: number;
    active: boolean;
  }[],
): PricedCart {
  const byId = new Map(products.map((product) => [product.id, product]));
  const priced: PricedLine[] = [];
  const unavailableProductIds: string[] = [];

  for (const line of lines) {
    const product = byId.get(line.productId);
    if (!product || !product.active) {
      unavailableProductIds.push(line.productId);
      continue;
    }
    priced.push({
      productId: product.id,
      name: product.name,
      slug: product.slug,
      unitPriceToman: product.priceToman,
      quantity: line.quantity,
      lineTotalToman: product.priceToman * line.quantity,
      available: true,
    });
  }

  return {
    lines: priced,
    subtotalToman: priced.reduce((total, line) => total + line.lineTotalToman, 0),
    count: priced.reduce((total, line) => total + line.quantity, 0),
    unavailableProductIds,
  };
}
