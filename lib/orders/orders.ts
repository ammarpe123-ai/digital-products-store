import { randomBytes, randomInt } from 'node:crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { MAX_CART_ITEMS, MAX_QUANTITY } from '@/lib/constants';
import { getDb, type AppDatabase, type Executor, type Transaction } from '@/lib/db/client';
import { isUniqueViolation } from '@/lib/db/errors';
import { auditLog, orderItems, orders, products } from '@/lib/db/schema';
import { hashAccessToken, verifyOrderAccess } from '@/lib/orders/access';
import type { AuditEntry, CartLine, Customer, Order, OrderItem, OrderStatus } from '@/lib/types';

export type OrderErrorCode =
  | 'INVALID_ITEMS'
  | 'INVALID_CUSTOMER'
  | 'PRODUCT_UNAVAILABLE'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_ACCESS_DENIED'
  | 'INVALID_STATE'
  | 'PAYMENT_NOT_CONFIGURED'
  | 'ORDER_CREATE_FAILED';

export class OrderError extends Error {
  constructor(
    public readonly code: OrderErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'OrderError';
  }
}

export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;

const ORDER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateOrderNumber(): string {
  let suffix = '';
  for (let index = 0; index < 8; index += 1) {
    suffix += ORDER_ALPHABET[randomInt(ORDER_ALPHABET.length)];
  }
  return `DP-${suffix}`;
}

function normalizeCustomer(customer: Customer): Customer {
  const fullName = customer.fullName?.trim();
  const email = customer.email?.trim().toLowerCase();
  if (!fullName || fullName.length < 2 || fullName.length > 80) {
    throw new OrderError('INVALID_CUSTOMER', 'نام مشتری نامعتبر است.');
  }
  if (!email || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new OrderError('INVALID_CUSTOMER', 'ایمیل مشتری نامعتبر است.');
  }
  const phone = customer.phone?.trim();
  const note = customer.note?.trim();
  return {
    fullName,
    email,
    ...(phone ? { phone } : {}),
    ...(note ? { note: note.slice(0, 500) } : {}),
  };
}

export function toOrder(row: OrderRow, itemRows: readonly OrderItemRow[]): Order {
  const sorted = [...itemRows].sort((a, b) => a.position - b.position);
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    items: sorted.map((item) => ({
      productId: item.productId,
      slug: item.slug,
      name: item.name,
      unitPriceToman: item.unitPriceToman,
      quantity: item.quantity,
      lineTotalToman: item.lineTotalToman,
    })),
    subtotalToman: row.subtotalToman,
    totalToman: row.totalToman,
    customer: {
      fullName: row.customerName,
      email: row.customerEmail,
      ...(row.customerPhone ? { phone: row.customerPhone } : {}),
      ...(row.customerNote ? { note: row.customerNote } : {}),
    },
    status: row.status as OrderStatus,
    payment: {
      providerId: row.paymentProviderId,
      demo: row.paymentDemo,
      status: row.paymentStatus as Order['payment']['status'],
      ...(row.paymentReference ? { reference: row.paymentReference } : {}),
      ...(row.paidAt ? { paidAt: row.paidAt.toISOString() } : {}),
    },
    demo: row.demo,
    accessTokenHash: row.accessTokenHash,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface CreateOrderResult {
  order: Order;
  accessToken: string;
}

interface NewOrderValues {
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  customerNote: string | null;
  subtotalToman: number;
  totalToman: number;
  accessTokenHash: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * A colliding order number aborts the INSERT, which in PostgreSQL aborts the
 * whole transaction. Each attempt therefore runs in its own savepoint so a
 * collision is retried instead of poisoning the caller's transaction.
 */
async function insertOrderRow(
  tx: Transaction,
  values: NewOrderValues,
): Promise<OrderRow> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await tx.transaction(async (savepoint) => {
        const [row] = await savepoint
          .insert(orders)
          .values({ ...values, orderNumber: generateOrderNumber() })
          .returning();
        if (!row) throw new OrderError('ORDER_CREATE_FAILED', 'ساخت سفارش ناموفق بود.');
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error, 'orders_order_number_key')) throw error;
    }
  }
  throw new OrderError('ORDER_CREATE_FAILED', 'ساخت شمارهٔ سفارش ناموفق بود.');
}

export async function createOrder(
  input: { items: CartLine[]; customer: Customer },
  options: { db?: AppDatabase; now?: Date } = {},
): Promise<CreateOrderResult> {
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new OrderError('INVALID_ITEMS', 'سبد خرید خالی است.');
  }
  if (input.items.length > MAX_CART_ITEMS) {
    throw new OrderError('INVALID_ITEMS', 'تعداد اقلام سبد خرید بیش از حد مجاز است.');
  }

  const seen = new Set<string>();
  for (const line of input.items) {
    if (typeof line.productId !== 'string' || !line.productId) {
      throw new OrderError('INVALID_ITEMS', 'شناسهٔ محصول نامعتبر است.');
    }
    if (seen.has(line.productId)) {
      throw new OrderError('INVALID_ITEMS', 'هر محصول فقط یک بار قابل سفارش است.');
    }
    seen.add(line.productId);
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QUANTITY) {
      throw new OrderError('INVALID_ITEMS', 'تعداد سفارش نامعتبر است.');
    }
  }

  const customer = normalizeCustomer(input.customer);
  const accessToken = randomBytes(32).toString('base64url');
  const accessTokenHash = hashAccessToken(accessToken);

  return db.transaction(async (tx) => {
    // FOR SHARE keeps an admin price/visibility change from landing between the
    // price read and the order insert.
    const productRows = await tx
      .select()
      .from(products)
      .where(inArray(products.id, [...seen]))
      .for('share');
    const byId = new Map(productRows.map((product) => [product.id, product]));

    const items: OrderItem[] = [];
    for (const line of input.items) {
      const product = byId.get(line.productId);
      if (!product || !product.active) {
        throw new OrderError('PRODUCT_UNAVAILABLE', 'این محصول در دسترس نیست.');
      }
      items.push({
        productId: product.id,
        slug: product.slug,
        name: product.name,
        unitPriceToman: product.priceToman,
        quantity: line.quantity,
        lineTotalToman: product.priceToman * line.quantity,
      });
    }

    const subtotalToman = items.reduce((total, item) => total + item.lineTotalToman, 0);
    const orderRow = await insertOrderRow(tx, {
      customerName: customer.fullName,
      customerEmail: customer.email,
      customerPhone: customer.phone ?? null,
      customerNote: customer.note ?? null,
      subtotalToman,
      totalToman: subtotalToman,
      accessTokenHash,
      createdAt: now,
      updatedAt: now,
    });

    const itemRows = await tx
      .insert(orderItems)
      .values(
        items.map((item, position) => ({
          orderId: orderRow.id,
          productId: item.productId,
          slug: item.slug,
          name: item.name,
          unitPriceToman: item.unitPriceToman,
          quantity: item.quantity,
          lineTotalToman: item.lineTotalToman,
          position,
        })),
      )
      .returning();

    return { order: toOrder(orderRow, itemRows), accessToken };
  });
}

export async function getOrderByNumber(
  orderNumber: string,
  options: { db?: Executor } = {},
): Promise<Order | undefined> {
  const db = options.db ?? getDb();
  const rows = await db
    .select({ order: orders, item: orderItems })
    .from(orders)
    .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(eq(orders.orderNumber, orderNumber))
    .orderBy(asc(orderItems.position));
  const first = rows[0];
  if (!first) return undefined;
  return toOrder(
    first.order,
    rows.flatMap((row) => (row.item ? [row.item] : [])),
  );
}

export async function getOrderForAccess(
  orderNumber: string,
  accessToken: string,
  options: { db?: Executor } = {},
): Promise<Order | null> {
  const order = await getOrderByNumber(orderNumber, options);
  if (!order) return null;
  return verifyOrderAccess(order, accessToken) ? order : null;
}

export async function listOrders(options: { db?: AppDatabase } = {}): Promise<Order[]> {
  const db = options.db ?? getDb();
  const orderRows = await db
    .select()
    .from(orders)
    .orderBy(desc(orders.createdAt), desc(orders.id));
  if (orderRows.length === 0) return [];

  const itemRows = await db
    .select()
    .from(orderItems)
    .where(
      inArray(
        orderItems.orderId,
        orderRows.map((row) => row.id),
      ),
    );

  const itemsByOrder = new Map<string, OrderItemRow[]>();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  return orderRows.map((row) => toOrder(row, itemsByOrder.get(row.id) ?? []));
}

export async function listAuditLog(
  options: { db?: AppDatabase } = {},
): Promise<AuditEntry[]> {
  const db = options.db ?? getDb();
  const rows = await db.select().from(auditLog).orderBy(desc(auditLog.at));
  return rows.map((row) => ({
    id: row.id,
    at: row.at.toISOString(),
    actor: row.actor as AuditEntry['actor'],
    action: row.action,
    target: row.target,
    ...(row.detail ? { detail: row.detail } : {}),
  }));
}

/**
 * Delivery is allowed only for an order whose payment was settled by a
 * server-side verification, never for a status alone.
 */
export function canDownloadOrder(order: Order): boolean {
  const paymentSettled =
    order.payment.status === 'verified' || order.payment.status === 'demo_succeeded';
  if (!paymentSettled) return false;
  return order.status === 'paid' || order.status === 'demo_paid' || order.status === 'fulfilled';
}

const FULFILLABLE: ReadonlySet<OrderStatus> = new Set(['paid', 'demo_paid']);

export async function applyAdminOrderAction(
  orderNumber: string,
  action: 'fulfill' | 'cancel',
  options: { db?: AppDatabase; now?: Date } = {},
): Promise<Order> {
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();

  return db.transaction(async (tx) => {
    const [orderRow] = await tx
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .for('update');
    if (!orderRow) throw new OrderError('ORDER_NOT_FOUND', 'سفارش پیدا نشد.');

    let nextStatus: OrderStatus;
    if (action === 'fulfill') {
      if (!FULFILLABLE.has(orderRow.status as OrderStatus)) {
        throw new OrderError(
          'INVALID_STATE',
          'تنها سفارش پرداخت‌شده قابل علامت‌گذاری به‌عنوان تحویل‌شده است.',
        );
      }
      nextStatus = 'fulfilled';
    } else {
      if (orderRow.status !== 'awaiting_payment') {
        throw new OrderError('INVALID_STATE', 'تنها سفارش در انتظار پرداخت قابل لغو است.');
      }
      nextStatus = 'cancelled';
    }

    const [updated] = await tx
      .update(orders)
      .set({ status: nextStatus, updatedAt: now, stateVersion: orderRow.stateVersion + 1 })
      .where(and(eq(orders.id, orderRow.id), eq(orders.stateVersion, orderRow.stateVersion)))
      .returning();
    if (!updated) {
      throw new OrderError('INVALID_STATE', 'وضعیت سفارش هم‌زمان تغییر کرده است.');
    }

    await tx.insert(auditLog).values({
      at: now,
      actor: 'admin',
      action: `order.${action}`,
      target: orderRow.orderNumber,
    });

    const itemRows = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderRow.id));
    return toOrder(updated, itemRows);
  });
}

export interface OrderSummary {
  totalOrders: number;
  awaitingPayment: number;
  demoPaid: number;
  fulfilled: number;
  cancelled: number;
  totalDemoToman: number;
}

export function summarizeOrders(ordersList: readonly Order[]): OrderSummary {
  return ordersList.reduce<OrderSummary>(
    (summary, order) => {
      summary.totalOrders += 1;
      if (order.status === 'awaiting_payment') summary.awaitingPayment += 1;
      if (order.status === 'demo_paid') {
        summary.demoPaid += 1;
        summary.totalDemoToman += order.totalToman;
      }
      if (order.status === 'fulfilled') summary.fulfilled += 1;
      if (order.status === 'cancelled') summary.cancelled += 1;
      return summary;
    },
    {
      totalOrders: 0,
      awaitingPayment: 0,
      demoPaid: 0,
      fulfilled: 0,
      cancelled: 0,
      totalDemoToman: 0,
    },
  );
}
