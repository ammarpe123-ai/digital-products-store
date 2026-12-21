import { and, asc, desc, eq } from 'drizzle-orm';
import { getConfig } from '@/lib/config';
import { getDb, type AppDatabase, type Executor } from '@/lib/db/client';
import {
  auditLog,
  downloadEntitlements,
  orderItems,
  orders,
  paymentAttempts,
  paymentEvents,
} from '@/lib/db/schema';
import { verifyOrderAccess } from '@/lib/orders/access';
import { getOrderByNumber, OrderError, toOrder } from '@/lib/orders/orders';
import { createPaymentProvider, isLivePaymentEnabled } from '@/lib/payment';
import type { PaymentProvider, PaymentProviderMode } from '@/lib/payment/types';
import type { Currency, Order } from '@/lib/types';

export type PaymentAttemptStatus =
  | 'pending'
  | 'initiated'
  | 'verified'
  | 'failed'
  | 'cancelled'
  | 'expired';

export type PaymentEventType =
  | 'initiated'
  | 'verified'
  | 'duplicate_ignored'
  | 'amount_mismatch'
  | 'failed'
  | 'cancelled';

export type PaymentErrorCode =
  | 'ATTEMPT_NOT_FOUND'
  | 'AMOUNT_MISMATCH'
  | 'PROVIDER_MISMATCH'
  | 'INVALID_STATE'
  | 'PAYMENT_NOT_CONFIGURED'
  | 'PAYMENT_FAILED'
  | 'LIVE_PAYMENT_DISABLED';

export class PaymentError extends Error {
  constructor(
    public readonly code: PaymentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'PaymentError';
  }
}

export type PaymentAttemptRow = typeof paymentAttempts.$inferSelect;
export type PaymentEventRow = typeof paymentEvents.$inferSelect;

export interface VerifiedPayment {
  providerId: string;
  reference: string;
  amountToman: number;
  currency: Currency;
  demo: boolean;
  verifiedAt: Date;
}

export interface PaymentAttemptRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  providerId: string;
  status: PaymentAttemptStatus;
  amountToman: number;
  currency: Currency;
  providerReference: string | null;
  idempotencyKey: string;
  demo: boolean;
}

function attemptKey(orderNumber: string, providerId: string, total: number, currency: string) {
  return `init:${orderNumber}:${providerId}:${total}:${currency}`;
}

function toAttemptRecord(attempt: PaymentAttemptRow, orderNumber: string): PaymentAttemptRecord {
  return {
    id: attempt.id,
    orderId: attempt.orderId,
    orderNumber,
    providerId: attempt.providerId,
    status: attempt.status as PaymentAttemptStatus,
    amountToman: attempt.amountToman,
    currency: attempt.currency as Currency,
    providerReference: attempt.providerReference,
    idempotencyKey: attempt.idempotencyKey,
    demo: attempt.demo,
  };
}

/**
 * Creates (or returns) the single attempt for this order/provider/amount.
 * The idempotency key is unique in the database, so concurrent checkouts or
 * retries cannot produce two attempts that could both be settled.
 */
export async function ensurePaymentAttempt(input: {
  orderNumber: string;
  accessToken: string;
  providerId: string;
  mode: PaymentProviderMode;
  demo: boolean;
  db?: AppDatabase;
  now?: Date;
}): Promise<{ attempt: PaymentAttemptRecord; order: Order }> {
  const db = input.db ?? getDb();
  const now = input.now ?? new Date();

  return db.transaction(async (tx) => {
    const [orderRow] = await tx
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, input.orderNumber))
      .for('update');
    if (!orderRow) throw new OrderError('ORDER_NOT_FOUND', 'سفارش پیدا نشد.');
    if (!verifyOrderAccess(orderRow, input.accessToken)) {
      throw new OrderError('ORDER_ACCESS_DENIED', 'دسترسی به سفارش تأیید نشد.');
    }
    if (orderRow.status !== 'awaiting_payment') {
      throw new OrderError('INVALID_STATE', 'این سفارش در وضعیت قابل پرداخت نیست.');
    }

    const key = attemptKey(orderRow.orderNumber, input.providerId, orderRow.totalToman, orderRow.currency);
    await tx
      .insert(paymentAttempts)
      .values({
        orderId: orderRow.id,
        providerId: input.providerId,
        mode: input.mode,
        status: 'pending',
        amountToman: orderRow.totalToman,
        currency: orderRow.currency,
        demo: input.demo,
        idempotencyKey: key,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: paymentAttempts.idempotencyKey });

    const [attempt] = await tx
      .select()
      .from(paymentAttempts)
      .where(eq(paymentAttempts.idempotencyKey, key));
    if (!attempt) throw new PaymentError('ATTEMPT_NOT_FOUND', 'تلاش پرداخت ساخته نشد.');

    const itemRows = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderRow.id));
    return { attempt: toAttemptRecord(attempt, orderRow.orderNumber), order: toOrder(orderRow, itemRows) };
  });
}

type SettleOutcome =
  | { kind: 'settled'; order: Order; entitlementsCreated: number }
  | { kind: 'duplicate'; order: Order }
  | { kind: 'amount_mismatch'; expected: number; received: number }
  | { kind: 'provider_mismatch' }
  | { kind: 'invalid_state'; status: string }
  | { kind: 'attempt_missing' };

/**
 * Settles a verified payment. Everything that must be atomic happens in one
 * transaction: order status, payment snapshot, attempt status, payment event,
 * entitlements and audit entry.
 *
 * Failure outcomes are returned (and committed) instead of thrown, so the
 * mismatch/audit records survive the error. The caller throws afterwards.
 */
export async function settlePaymentAttempt(input: {
  attemptId: string;
  verification: VerifiedPayment;
  dedupeKey?: string;
  db?: AppDatabase;
  now?: Date;
}): Promise<{ order: Order; duplicate: boolean; entitlementsCreated: number }> {
  const db = input.db ?? getDb();
  const now = input.now ?? new Date();
  const { verification } = input;

  if (!verification.demo && !isLivePaymentEnabled(getConfig())) {
    throw new PaymentError(
      'LIVE_PAYMENT_DISABLED',
      'پرداخت واقعی تا انتخاب و پیکربندی درگاه مجاز غیرفعال است.',
    );
  }

  const outcome = await db.transaction<SettleOutcome>(async (tx) => {
    const [attempt] = await tx
      .select()
      .from(paymentAttempts)
      .where(eq(paymentAttempts.id, input.attemptId))
      .for('update');
    if (!attempt) return { kind: 'attempt_missing' };

    const [orderRow] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, attempt.orderId))
      .for('update');
    if (!orderRow) return { kind: 'attempt_missing' };

    const itemRows = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderRow.id))
      .orderBy(asc(orderItems.position));

    if (attempt.status === 'verified') {
      await tx
        .insert(paymentEvents)
        .values({
          attemptId: attempt.id,
          orderId: orderRow.id,
          type: 'duplicate_ignored',
          providerReference: verification.reference,
          amountToman: verification.amountToman,
          currency: verification.currency,
          dedupeKey: `duplicate:${verification.reference}`,
        })
        .onConflictDoNothing();
      return { kind: 'duplicate', order: toOrder(orderRow, itemRows) };
    }

    if (attempt.status !== 'pending' && attempt.status !== 'initiated') {
      return { kind: 'invalid_state', status: attempt.status };
    }

    if (verification.providerId !== attempt.providerId) {
      await tx
        .insert(paymentEvents)
        .values({
          attemptId: attempt.id,
          orderId: orderRow.id,
          type: 'failed',
          providerReference: verification.reference,
          amountToman: verification.amountToman,
          currency: verification.currency,
          dedupeKey: `provider_mismatch:${verification.reference}`,
        })
        .onConflictDoNothing();
      return { kind: 'provider_mismatch' };
    }

    const matchesAttempt =
      verification.amountToman === attempt.amountToman &&
      verification.currency === attempt.currency;
    const matchesOrder =
      verification.amountToman === orderRow.totalToman &&
      verification.currency === orderRow.currency;

    if (!matchesAttempt || !matchesOrder) {
      await tx
        .update(paymentAttempts)
        .set({ status: 'failed', failureCode: 'AMOUNT_MISMATCH', updatedAt: now })
        .where(eq(paymentAttempts.id, attempt.id));
      await tx
        .insert(paymentEvents)
        .values({
          attemptId: attempt.id,
          orderId: orderRow.id,
          type: 'amount_mismatch',
          providerReference: verification.reference,
          amountToman: verification.amountToman,
          currency: verification.currency,
          dedupeKey: `amount_mismatch:${verification.reference}:${verification.amountToman}:${verification.currency}`,
        })
        .onConflictDoNothing();
      await tx.insert(auditLog).values({
        at: now,
        actor: 'system',
        action: 'payment.amount_mismatch',
        target: orderRow.orderNumber,
        detail: `expected=${attempt.amountToman}${attempt.currency};received=${verification.amountToman}${verification.currency}`,
      });
      return {
        kind: 'amount_mismatch',
        expected: attempt.amountToman,
        received: verification.amountToman,
      };
    }

    if (orderRow.status !== 'awaiting_payment') {
      return { kind: 'invalid_state', status: orderRow.status };
    }

    const [updatedOrder] = await tx
      .update(orders)
      .set({
        status: verification.demo ? 'demo_paid' : 'paid',
        paymentProviderId: attempt.providerId,
        paymentDemo: verification.demo,
        paymentStatus: verification.demo ? 'demo_succeeded' : 'verified',
        paymentReference: verification.reference,
        paidAt: verification.verifiedAt,
        updatedAt: now,
        stateVersion: orderRow.stateVersion + 1,
      })
      .where(and(eq(orders.id, orderRow.id), eq(orders.stateVersion, orderRow.stateVersion)))
      .returning();
    if (!updatedOrder) return { kind: 'invalid_state', status: orderRow.status };

    await tx
      .update(paymentAttempts)
      .set({
        status: 'verified',
        providerReference: verification.reference,
        verifiedAt: verification.verifiedAt,
        failureCode: null,
        updatedAt: now,
      })
      .where(eq(paymentAttempts.id, attempt.id));

    await tx
      .insert(paymentEvents)
      .values({
        attemptId: attempt.id,
        orderId: orderRow.id,
        type: 'verified',
        providerReference: verification.reference,
        amountToman: verification.amountToman,
        currency: verification.currency,
        dedupeKey: `verified:${verification.reference}`,
      })
      .onConflictDoNothing();

    const created = await tx
      .insert(downloadEntitlements)
      .values(
        itemRows.map((item) => ({
          orderId: orderRow.id,
          orderItemId: item.id,
          productId: item.productId,
        })),
      )
      .onConflictDoNothing({
        target: [downloadEntitlements.orderId, downloadEntitlements.productId],
      })
      .returning({ id: downloadEntitlements.id });

    await tx.insert(auditLog).values({
      at: now,
      actor: 'system',
      action: verification.demo ? 'payment.demo_verified' : 'payment.verified',
      target: orderRow.orderNumber,
      detail: `provider=${attempt.providerId};ref=${verification.reference};amount=${verification.amountToman}${verification.currency}`,
    });

    return {
      kind: 'settled',
      order: toOrder(updatedOrder, itemRows),
      entitlementsCreated: created.length,
    };
  });

  switch (outcome.kind) {
    case 'settled':
      return { order: outcome.order, duplicate: false, entitlementsCreated: outcome.entitlementsCreated };
    case 'duplicate':
      return { order: outcome.order, duplicate: true, entitlementsCreated: 0 };
    case 'amount_mismatch':
      throw new PaymentError(
        'AMOUNT_MISMATCH',
        'مبلغ تأییدشده با مبلغ سفارش مطابقت ندارد؛ پرداخت ثبت نشد.',
      );
    case 'provider_mismatch':
      throw new PaymentError('PROVIDER_MISMATCH', 'درگاه پرداخت با این تلاش مطابقت ندارد.');
    case 'invalid_state':
      throw new PaymentError('INVALID_STATE', 'این سفارش در وضعیت قابل تسویه نیست.');
    case 'attempt_missing':
      throw new PaymentError('ATTEMPT_NOT_FOUND', 'تلاش پرداخت پیدا نشد.');
  }
}

/**
 * Marks an attempt as failed and (optionally) cancels the still-unpaid order.
 * The write is committed before the caller surfaces the error.
 */
async function failPaymentAttempt(input: {
  attemptId: string;
  code: string;
  cancelOrder: boolean;
  db: AppDatabase;
  now: Date;
}): Promise<void> {
  await input.db.transaction(async (tx) => {
    const [attempt] = await tx
      .select()
      .from(paymentAttempts)
      .where(eq(paymentAttempts.id, input.attemptId))
      .for('update');
    if (!attempt || attempt.status === 'verified') return;

    await tx
      .update(paymentAttempts)
      .set({ status: 'failed', failureCode: input.code, updatedAt: input.now })
      .where(eq(paymentAttempts.id, attempt.id));

    await tx
      .insert(paymentEvents)
      .values({
        attemptId: attempt.id,
        orderId: attempt.orderId,
        type: 'failed',
        amountToman: attempt.amountToman,
        currency: attempt.currency,
        dedupeKey: `failed:${input.code}`,
      })
      .onConflictDoNothing();

    if (!input.cancelOrder) return;

    const [orderRow] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, attempt.orderId))
      .for('update');
    if (!orderRow || orderRow.status !== 'awaiting_payment') return;

    await tx
      .update(orders)
      .set({ status: 'cancelled', updatedAt: input.now, stateVersion: orderRow.stateVersion + 1 })
      .where(and(eq(orders.id, orderRow.id), eq(orders.stateVersion, orderRow.stateVersion)));

    await tx.insert(auditLog).values({
      at: input.now,
      actor: 'system',
      action: 'payment.initiation_failed',
      target: orderRow.orderNumber,
      detail: `provider=${attempt.providerId};code=${input.code}`,
    });
  });
}

/**
 * Server-side payment initiation. The provider call happens outside the
 * database transaction; a failure is recorded and the unpaid order is
 * cancelled instead of being left behind as an orphan.
 */
export async function initiateOrderPayment(input: {
  orderNumber: string;
  accessToken: string;
  provider: PaymentProvider;
  db?: AppDatabase;
  now?: Date;
}): Promise<{ order: Order; paymentUrl: string; demo: boolean }> {
  const db = input.db ?? getDb();
  const now = input.now ?? new Date();

  const { attempt, order } = await ensurePaymentAttempt({
    orderNumber: input.orderNumber,
    accessToken: input.accessToken,
    providerId: input.provider.id,
    mode: input.provider.mode,
    demo: input.provider.demo,
    db,
    now,
  });

  const initiation = await input.provider.initiate({ order, accessToken: input.accessToken });
  if (!initiation.ok) {
    await failPaymentAttempt({
      attemptId: attempt.id,
      code: initiation.code,
      cancelOrder: true,
      db,
      now,
    });
    throw new PaymentError(initiation.code, initiation.message);
  }

  await db.transaction(async (tx) => {
    await tx
      .update(paymentAttempts)
      .set({
        status: 'initiated',
        providerReference: initiation.value.reference,
        updatedAt: now,
      })
      .where(and(eq(paymentAttempts.id, attempt.id), eq(paymentAttempts.status, 'pending')));

    await tx
      .insert(paymentEvents)
      .values({
        attemptId: attempt.id,
        orderId: attempt.orderId,
        type: 'initiated',
        providerReference: initiation.value.reference,
        amountToman: attempt.amountToman,
        currency: attempt.currency,
        dedupeKey: `initiated:${initiation.value.reference}`,
      })
      .onConflictDoNothing();
  });

  return {
    order,
    paymentUrl: initiation.value.paymentUrl,
    demo: initiation.value.demo,
  };
}

export interface MarkDemoPaidResult {
  order: Order;
  duplicate: boolean;
}

/**
 * Development-only sandbox settlement. Idempotent: a repeated confirmation
 * returns the same order without a second event or entitlement.
 */
export async function markDemoPaid(
  orderNumber: string,
  accessToken: string,
  options: { db?: AppDatabase; now?: Date } = {},
): Promise<MarkDemoPaidResult> {
  const config = getConfig();
  if (!config.demoPaymentsEnabled || config.paymentProvider !== 'mock') {
    throw new OrderError('PAYMENT_NOT_CONFIGURED', 'پرداخت آزمایشی در این محیط فعال نیست.');
  }
  const db = options.db ?? getDb();
  const now = options.now ?? new Date();

  const existing = await getOrderByNumber(orderNumber, { db });
  if (!existing) throw new OrderError('ORDER_NOT_FOUND', 'سفارش پیدا نشد.');
  if (!verifyOrderAccess(existing, accessToken)) {
    throw new OrderError('ORDER_ACCESS_DENIED', 'دسترسی به سفارش تأیید نشد.');
  }
  if (existing.payment.status === 'demo_succeeded') {
    return { order: existing, duplicate: true };
  }
  if (existing.status !== 'awaiting_payment') {
    throw new OrderError('INVALID_STATE', 'این سفارش در وضعیت قابل پرداخت نیست.');
  }

  const provider = createPaymentProvider(config);
  const { attempt } = await ensurePaymentAttempt({
    orderNumber,
    accessToken,
    providerId: provider.id,
    mode: provider.mode,
    demo: provider.demo,
    db,
    now,
  });

  const verification = await provider.verify({ order: existing, accessToken });
  if (!verification.ok) {
    throw new PaymentError(verification.code, verification.message);
  }

  const settled = await settlePaymentAttempt({
    attemptId: attempt.id,
    verification: {
      providerId: verification.value.providerId,
      reference: verification.value.reference,
      amountToman: verification.value.amountToman,
      currency: verification.value.currency,
      demo: verification.value.demo,
      verifiedAt: new Date(verification.value.verifiedAt),
    },
    db,
    now,
  });

  return { order: settled.order, duplicate: settled.duplicate };
}

export async function findPaymentAttemptByReference(input: {
  providerId: string;
  reference: string;
  db?: Executor;
}): Promise<PaymentAttemptRecord | null> {
  const db = input.db ?? getDb();
  const rows = await db
    .select({ attempt: paymentAttempts, orderNumber: orders.orderNumber })
    .from(paymentAttempts)
    .innerJoin(orders, eq(orders.id, paymentAttempts.orderId))
    .where(
      and(
        eq(paymentAttempts.providerId, input.providerId),
        eq(paymentAttempts.providerReference, input.reference),
      ),
    )
    .limit(1);
  const row = rows[0];
  return row ? toAttemptRecord(row.attempt, row.orderNumber) : null;
}

export async function findPaymentAttemptByIdempotencyKey(input: {
  idempotencyKey: string;
  db?: Executor;
}): Promise<PaymentAttemptRecord | null> {
  const db = input.db ?? getDb();
  const rows = await db
    .select({ attempt: paymentAttempts, orderNumber: orders.orderNumber })
    .from(paymentAttempts)
    .innerJoin(orders, eq(orders.id, paymentAttempts.orderId))
    .where(eq(paymentAttempts.idempotencyKey, input.idempotencyKey))
    .limit(1);
  const row = rows[0];
  return row ? toAttemptRecord(row.attempt, row.orderNumber) : null;
}

export async function listPaymentEvents(
  orderNumber: string,
  options: { db?: AppDatabase } = {},
): Promise<PaymentEventRow[]> {
  const db = options.db ?? getDb();
  return db
    .select({
      id: paymentEvents.id,
      attemptId: paymentEvents.attemptId,
      orderId: paymentEvents.orderId,
      type: paymentEvents.type,
      providerReference: paymentEvents.providerReference,
      amountToman: paymentEvents.amountToman,
      currency: paymentEvents.currency,
      dedupeKey: paymentEvents.dedupeKey,
      payload: paymentEvents.payload,
      createdAt: paymentEvents.createdAt,
    })
    .from(paymentEvents)
    .innerJoin(orders, eq(orders.id, paymentEvents.orderId))
    .where(eq(orders.orderNumber, orderNumber))
    .orderBy(desc(paymentEvents.createdAt));
}

export interface EntitlementRecord {
  id: string;
  orderId: string;
  productId: string;
  status: 'active' | 'revoked';
}

export async function getActiveEntitlement(input: {
  orderId: string;
  productId: string;
  db?: Executor;
}): Promise<EntitlementRecord | null> {
  const db = input.db ?? getDb();
  const [row] = await db
    .select()
    .from(downloadEntitlements)
    .where(
      and(
        eq(downloadEntitlements.orderId, input.orderId),
        eq(downloadEntitlements.productId, input.productId),
        eq(downloadEntitlements.status, 'active'),
      ),
    )
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    orderId: row.orderId,
    productId: row.productId,
    status: row.status as 'active' | 'revoked',
  };
}

export async function listEntitlements(
  orderNumber: string,
  options: { db?: AppDatabase } = {},
): Promise<EntitlementRecord[]> {
  const db = options.db ?? getDb();
  const rows = await db
    .select({
      id: downloadEntitlements.id,
      orderId: downloadEntitlements.orderId,
      productId: downloadEntitlements.productId,
      status: downloadEntitlements.status,
    })
    .from(downloadEntitlements)
    .innerJoin(orders, eq(orders.id, downloadEntitlements.orderId))
    .where(eq(orders.orderNumber, orderNumber));
  return rows.map((row) => ({
    id: row.id,
    orderId: row.orderId,
    productId: row.productId,
    status: row.status as 'active' | 'revoked',
  }));
}

/** Used by the refund workflow: revoking kills every existing download link. */
export async function revokeOrderEntitlements(input: {
  orderNumber: string;
  reason: string;
  db?: AppDatabase;
  now?: Date;
}): Promise<number> {
  const db = input.db ?? getDb();
  const now = input.now ?? new Date();

  return db.transaction(async (tx) => {
    const [orderRow] = await tx
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, input.orderNumber))
      .limit(1);
    if (!orderRow) throw new OrderError('ORDER_NOT_FOUND', 'سفارش پیدا نشد.');

    const revoked = await tx
      .update(downloadEntitlements)
      .set({ status: 'revoked', revokedAt: now })
      .where(
        and(
          eq(downloadEntitlements.orderId, orderRow.id),
          eq(downloadEntitlements.status, 'active'),
        ),
      )
      .returning({ id: downloadEntitlements.id });

    await tx.insert(auditLog).values({
      at: now,
      actor: 'admin',
      action: 'entitlements.revoked',
      target: orderRow.orderNumber,
      detail: `count=${revoked.length};reason=${input.reason}`,
    });

    return revoked.length;
  });
}
