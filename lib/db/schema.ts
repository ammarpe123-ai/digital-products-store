import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Amounts are integer Toman. `currency` is stored next to every amount so a
 * payment attempt can never be settled against a total in another currency.
 */
const CURRENCY_CHECK = sql`currency in ('IRT')`;

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
};

export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    summary: text('summary').notNull(),
    description: jsonb('description').$type<string[]>().notNull(),
    categoryId: text('category_id').notNull(),
    priceToman: bigint('price_toman', { mode: 'number' }).notNull(),
    includes: jsonb('includes').$type<string[]>().notNull(),
    license: text('license').notNull(),
    fileFormat: text('file_format').notNull(),
    version: text('version').notNull(),
    preview: jsonb('preview').$type<Record<string, string>>().notNull(),
    demo: boolean('demo').notNull().default(true),
    active: boolean('active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    /** Private storage key. Null means the product has no real file (demo only). */
    fileStorageKey: text('file_storage_key'),
    fileName: text('file_name'),
    fileContentType: text('file_content_type'),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('products_slug_key').on(table.slug),
    index('products_sort_order_idx').on(table.sortOrder),
    check('products_price_non_negative', sql`${table.priceToman} >= 0`),
    check(
      'products_category_valid',
      sql`${table.categoryId} in ('templates', 'ebooks', 'presets', 'design-assets')`,
    ),
    check(
      'products_file_metadata_paired',
      sql`(${table.fileStorageKey} is null and ${table.fileName} is null and ${table.fileContentType} is null)
        or (${table.fileStorageKey} is not null and ${table.fileName} is not null and ${table.fileContentType} is not null)`,
    ),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderNumber: text('order_number').notNull(),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone'),
    customerNote: text('customer_note'),
    subtotalToman: bigint('subtotal_toman', { mode: 'number' }).notNull(),
    totalToman: bigint('total_toman', { mode: 'number' }).notNull(),
    currency: text('currency').notNull().default('IRT'),
    status: text('status').notNull().default('awaiting_payment'),
    demo: boolean('demo').notNull().default(true),
    accessTokenHash: text('access_token_hash').notNull(),
    /** Bumped on every state transition; used to detect lost updates. */
    stateVersion: integer('state_version').notNull().default(0),
    paymentProviderId: text('payment_provider_id').notNull().default('none'),
    paymentDemo: boolean('payment_demo').notNull().default(false),
    paymentStatus: text('payment_status').notNull().default('none'),
    paymentReference: text('payment_reference'),
    paidAt: timestamp('paid_at', { withTimezone: true, mode: 'date' }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('orders_order_number_key').on(table.orderNumber),
    index('orders_created_at_idx').on(table.createdAt),
    index('orders_status_idx').on(table.status),
    check(
      'orders_status_valid',
      sql`${table.status} in ('awaiting_payment', 'demo_paid', 'paid', 'fulfilled', 'cancelled')`,
    ),
    check(
      'orders_payment_status_valid',
      sql`${table.paymentStatus} in ('none', 'demo_succeeded', 'verified')`,
    ),
    check('orders_totals_non_negative', sql`${table.subtotalToman} >= 0 and ${table.totalToman} >= 0`),
    check('orders_currency_valid', CURRENCY_CHECK),
    check('orders_access_token_hash_shape', sql`${table.accessTokenHash} ~ '^[0-9a-f]{64}$'`),
    check('orders_state_version_non_negative', sql`${table.stateVersion} >= 0`),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    unitPriceToman: bigint('unit_price_toman', { mode: 'number' }).notNull(),
    quantity: integer('quantity').notNull(),
    lineTotalToman: bigint('line_total_toman', { mode: 'number' }).notNull(),
    /** Cart order, so the order page and invoices stay stable. */
    position: integer('position').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('order_items_order_product_key').on(table.orderId, table.productId),
    uniqueIndex('order_items_order_position_key').on(table.orderId, table.position),
    index('order_items_order_idx').on(table.orderId),
    check('order_items_position_non_negative', sql`${table.position} >= 0`),
    check('order_items_quantity_range', sql`${table.quantity} >= 1 and ${table.quantity} <= 10`),
    check('order_items_unit_price_non_negative', sql`${table.unitPriceToman} >= 0`),
    check(
      'order_items_line_total_consistent',
      sql`${table.lineTotalToman} = ${table.unitPriceToman} * ${table.quantity}`,
    ),
  ],
);

export const paymentAttempts = pgTable(
  'payment_attempts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    providerId: text('provider_id').notNull(),
    mode: text('mode').notNull(),
    status: text('status').notNull().default('pending'),
    amountToman: bigint('amount_toman', { mode: 'number' }).notNull(),
    currency: text('currency').notNull().default('IRT'),
    demo: boolean('demo').notNull().default(false),
    providerReference: text('provider_reference'),
    idempotencyKey: text('idempotency_key').notNull(),
    failureCode: text('failure_code'),
    verifiedAt: timestamp('verified_at', { withTimezone: true, mode: 'date' }),
    ...timestamps,
  },
  (table) => [
    uniqueIndex('payment_attempts_idempotency_key').on(table.idempotencyKey),
    uniqueIndex('payment_attempts_provider_reference_key').on(
      table.providerId,
      table.providerReference,
    ),
    index('payment_attempts_order_idx').on(table.orderId),
    check(
      'payment_attempts_status_valid',
      sql`${table.status} in ('pending', 'initiated', 'verified', 'failed', 'cancelled', 'expired')`,
    ),
    check('payment_attempts_mode_valid', sql`${table.mode} in ('sandbox', 'live', 'disabled')`),
    check('payment_attempts_amount_non_negative', sql`${table.amountToman} >= 0`),
    check('payment_attempts_currency_valid', CURRENCY_CHECK),
  ],
);

export const paymentEvents = pgTable(
  'payment_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    attemptId: uuid('attempt_id')
      .notNull()
      .references(() => paymentAttempts.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    providerReference: text('provider_reference'),
    amountToman: bigint('amount_toman', { mode: 'number' }),
    currency: text('currency'),
    /** Unique per attempt: makes replayed callbacks observable but inert. */
    dedupeKey: text('dedupe_key').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('payment_events_attempt_dedupe_key').on(table.attemptId, table.dedupeKey),
    index('payment_events_order_idx').on(table.orderId),
    check(
      'payment_events_type_valid',
      sql`${table.type} in ('initiated', 'verified', 'duplicate_ignored', 'amount_mismatch', 'failed', 'cancelled')`,
    ),
  ],
);

export const downloadEntitlements = pgTable(
  'download_entitlements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('download_entitlements_order_product_key').on(table.orderId, table.productId),
    index('download_entitlements_order_idx').on(table.orderId),
    check('download_entitlements_status_valid', sql`${table.status} in ('active', 'revoked')`),
  ],
);

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    at: timestamp('at', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    target: text('target').notNull(),
    detail: text('detail'),
  },
  (table) => [
    index('audit_log_at_idx').on(table.at),
    check('audit_log_actor_valid', sql`${table.actor} in ('admin', 'system', 'provider')`),
  ],
);
