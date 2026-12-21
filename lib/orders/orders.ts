import { randomBytes, randomInt } from 'node:crypto';
import { getConfig } from '@/lib/config';
import { MAX_QUANTITY } from '@/lib/constants';
import { hashAccessToken, verifyOrderAccess } from '@/lib/orders/access';
import { getCatalogProducts } from '@/lib/orders/catalog';
import { readDb, updateDb } from '@/lib/store/json-store';
import type { CartLine, Customer, Order, OrderItem, OrderStatus } from '@/lib/types';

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

export interface CreateOrderResult {
  order: Order;
  accessToken: string;
}

export async function createOrder(
  input: { items: CartLine[]; customer: Customer },
  options: { dataDir?: string; now?: Date } = {},
): Promise<CreateOrderResult> {
  const dataDir = options.dataDir ?? getConfig().dataDir;
  const now = options.now ?? new Date();

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new OrderError('INVALID_ITEMS', 'سبد خرید خالی است.');
  }

  const catalog = await getCatalogProducts(dataDir);
  const byId = new Map(catalog.map((product) => [product.id, product]));
  const seen = new Set<string>();
  const items: OrderItem[] = [];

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

  const customer = normalizeCustomer(input.customer);
  const subtotalToman = items.reduce((total, item) => total + item.lineTotalToman, 0);
  const accessToken = randomBytes(32).toString('base64url');
  const accessTokenHash = hashAccessToken(accessToken);
  const createdAt = now.toISOString();

  const order = await updateDb(dataDir, (db) => {
    let orderNumber = '';
    for (let attempt = 0; attempt < 5 && !orderNumber; attempt += 1) {
      const candidate = generateOrderNumber();
      if (!db.orders.some((entry) => entry.orderNumber === candidate)) {
        orderNumber = candidate;
      }
    }
    if (!orderNumber) {
      throw new OrderError('ORDER_CREATE_FAILED', 'ساخت شمارهٔ سفارش ناموفق بود.');
    }

    const created: Order = {
      orderNumber,
      items,
      subtotalToman,
      totalToman: subtotalToman,
      customer,
      status: 'awaiting_payment',
      payment: { providerId: 'none', demo: true, status: 'none' },
      demo: true,
      accessTokenHash,
      createdAt,
      updatedAt: createdAt,
    };
    db.orders.push(created);
    return { db, result: created };
  });

  return { order, accessToken };
}

export async function getOrderByNumber(
  orderNumber: string,
  dataDir?: string,
): Promise<Order | undefined> {
  const db = await readDb(dataDir ?? getConfig().dataDir);
  return db.orders.find((order) => order.orderNumber === orderNumber);
}

export async function getOrderForAccess(
  orderNumber: string,
  accessToken: string,
  dataDir?: string,
): Promise<Order | null> {
  const order = await getOrderByNumber(orderNumber, dataDir);
  if (!order) return null;
  return verifyOrderAccess(order, accessToken) ? order : null;
}

export async function listOrders(dataDir?: string): Promise<Order[]> {
  const db = await readDb(dataDir ?? getConfig().dataDir);
  return [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listAuditLog(dataDir?: string) {
  const db = await readDb(dataDir ?? getConfig().dataDir);
  return [...db.auditLog].sort((a, b) => b.at.localeCompare(a.at));
}

export function canDownloadOrder(order: Order): boolean {
  if (order.status === 'paid' || order.status === 'fulfilled') return true;
  return order.demo && order.payment.demo && order.status === 'demo_paid';
}

export async function markDemoPaid(
  orderNumber: string,
  accessToken: string,
  options: { dataDir?: string; now?: Date } = {},
): Promise<Order> {
  const config = getConfig();
  if (!config.demoPaymentsEnabled || config.paymentProvider !== 'mock') {
    throw new OrderError('PAYMENT_NOT_CONFIGURED', 'پرداخت آزمایشی در این محیط فعال نیست.');
  }
  const dataDir = options.dataDir ?? config.dataDir;
  const now = (options.now ?? new Date()).toISOString();

  return updateDb(dataDir, (db) => {
    const order = db.orders.find((entry) => entry.orderNumber === orderNumber);
    if (!order) throw new OrderError('ORDER_NOT_FOUND', 'سفارش پیدا نشد.');
    if (!verifyOrderAccess(order, accessToken)) {
      throw new OrderError('ORDER_ACCESS_DENIED', 'دسترسی به سفارش تأیید نشد.');
    }
    if (order.status !== 'awaiting_payment') {
      throw new OrderError('INVALID_STATE', 'این سفارش در وضعیت قابل پرداخت نیست.');
    }
    order.status = 'demo_paid';
    order.payment = {
      providerId: 'mock-sandbox',
      demo: true,
      status: 'demo_succeeded',
      reference: `demo-${order.orderNumber}`,
      paidAt: now,
    };
    order.updatedAt = now;
    return { db, result: order };
  });
}

const FULFILLABLE: ReadonlySet<OrderStatus> = new Set(['paid', 'demo_paid']);

export async function applyAdminOrderAction(
  orderNumber: string,
  action: 'fulfill' | 'cancel',
  options: { dataDir?: string; now?: Date } = {},
): Promise<Order> {
  const dataDir = options.dataDir ?? getConfig().dataDir;
  const now = (options.now ?? new Date()).toISOString();

  return updateDb(dataDir, (db) => {
    const order = db.orders.find((entry) => entry.orderNumber === orderNumber);
    if (!order) throw new OrderError('ORDER_NOT_FOUND', 'سفارش پیدا نشد.');

    if (action === 'fulfill') {
      if (!FULFILLABLE.has(order.status)) {
        throw new OrderError(
          'INVALID_STATE',
          'تنها سفارش پرداخت‌شده قابل علامت‌گذاری به‌عنوان تحویل‌شده است.',
        );
      }
      order.status = 'fulfilled';
    } else {
      if (order.status !== 'awaiting_payment') {
        throw new OrderError('INVALID_STATE', 'تنها سفارش در انتظار پرداخت قابل لغو است.');
      }
      order.status = 'cancelled';
    }

    order.updatedAt = now;
    db.auditLog.push({
      id: crypto.randomUUID(),
      at: now,
      actor: 'admin',
      action: `order.${action}`,
      target: order.orderNumber,
    });
    return { db, result: order };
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

export function summarizeOrders(orders: readonly Order[]): OrderSummary {
  return orders.reduce<OrderSummary>(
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
