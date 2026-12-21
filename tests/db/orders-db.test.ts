import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOrder, getOrderByNumber, listOrders, updateProductByAdmin } from '@/lib/orders';
import {
  createTestDatabase,
  isDatabaseAvailable,
  type TestDatabaseContext,
} from '../helpers/db';

const customer = { fullName: 'کاربر نمونه', email: 'buyer@example.com' };
let ctx: TestDatabaseContext;

beforeAll(async () => {
  if (isDatabaseAvailable()) ctx = await createTestDatabase();
}, 60_000);

afterAll(async () => {
  if (ctx) await ctx.cleanup();
});

beforeEach(async () => {
  vi.stubEnv('DEMO_PAYMENTS_ENABLED', 'true');
  vi.stubEnv('PAYMENT_PROVIDER', 'mock');
  if (ctx) await ctx.reset();
});

describe.skipIf(!isDatabaseAvailable())('transactional order creation', () => {
  it('rolls back the order row when the item insert fails', async () => {
    await ctx.pool.query(
      `create function test_fail_order_item() returns trigger language plpgsql as $$
       begin raise exception 'simulated order_items failure'; end $$`,
    );
    await ctx.pool.query(
      `create trigger test_fail_order_item before insert on order_items
       for each row execute function test_fail_order_item()`,
    );

    try {
      await expect(
        createOrder(
          { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
          { db: ctx.db },
        ),
      ).rejects.toThrow();
    } finally {
      await ctx.pool.query('drop trigger if exists test_fail_order_item on order_items');
      await ctx.pool.query('drop function if exists test_fail_order_item()');
    }

    expect(await listOrders({ db: ctx.db })).toHaveLength(0);
    const items = await ctx.pool.query<{ count: string }>('select count(*) from order_items');
    expect(items.rows[0]?.count).toBe('0');
  });

  it('creates concurrent orders without duplicate numbers or lost writes', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        createOrder(
          { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
          { db: ctx.db },
        ),
      ),
    );

    const numbers = new Set(results.map((result) => result.order.orderNumber));
    expect(numbers.size).toBe(8);
    expect(await listOrders({ db: ctx.db })).toHaveLength(8);
  });

  it('snapshots prices so a later admin change does not alter existing orders', async () => {
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 2 }], customer },
      { db: ctx.db },
    );
    await updateProductByAdmin({
      productId: 'demo-photo-preset',
      priceToman: 1_000_000,
      active: true,
      db: ctx.db,
    });
    const stored = await getOrderByNumber(order.orderNumber, { db: ctx.db });
    expect(stored?.totalToman).toBe(480_000);
    expect(stored?.items[0]?.unitPriceToman).toBe(240_000);
  });

  it('stores the largest allowed total without numeric overflow', async () => {
    // bigint money columns must accept the largest price the admin form allows,
    // even at the maximum quantity.
    await updateProductByAdmin({
      productId: 'demo-photo-preset',
      priceToman: 1_000_000_000,
      active: true,
      db: ctx.db,
    });
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 10 }], customer },
      { db: ctx.db },
    );
    expect(order.totalToman).toBe(10_000_000_000);
  });
});

describe.skipIf(!isDatabaseAvailable())('database constraints', () => {
  it('rejects negative prices and invalid categories', async () => {
    await expect(
      ctx.pool.query(`update products set price_toman = -1 where id = 'demo-photo-preset'`),
    ).rejects.toThrow(/products_price_non_negative/);

    await expect(
      ctx.pool.query(`update products set category_id = 'nope' where id = 'demo-photo-preset'`),
    ).rejects.toThrow(/products_category_valid/);
  });

  it('rejects a duplicate order number', async () => {
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    await expect(
      ctx.pool.query(
        `insert into orders (order_number, customer_name, customer_email, subtotal_toman, total_toman, access_token_hash)
         values ($1, 'n', 'e@example.com', 1, 1, repeat('a', 64))`,
        [order.orderNumber],
      ),
    ).rejects.toThrow(/orders_order_number_key/);
  });

  it('rejects invalid order states, currencies and access-token hashes', async () => {
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );

    await expect(
      ctx.pool.query(`update orders set status = 'refunded' where id = $1`, [order.id]),
    ).rejects.toThrow(/orders_status_valid/);

    await expect(
      ctx.pool.query(`update orders set currency = 'USD' where id = $1`, [order.id]),
    ).rejects.toThrow(/orders_currency_valid/);

    await expect(
      ctx.pool.query(`update orders set access_token_hash = 'short' where id = $1`, [order.id]),
    ).rejects.toThrow(/orders_access_token_hash_shape/);
  });

  it('rejects order items with invalid quantity or inconsistent totals', async () => {
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );

    await expect(
      ctx.pool.query(
        `insert into order_items (order_id, product_id, slug, name, unit_price_toman, quantity, line_total_toman, position)
         values ($1, 'demo-line-icon-pack', 's', 'n', 100, 11, 1100, 5)`,
        [order.id],
      ),
    ).rejects.toThrow(/order_items_quantity_range/);

    await expect(
      ctx.pool.query(
        `insert into order_items (order_id, product_id, slug, name, unit_price_toman, quantity, line_total_toman, position)
         values ($1, 'demo-line-icon-pack', 's', 'n', 100, 2, 100, 5)`,
        [order.id],
      ),
    ).rejects.toThrow(/order_items_line_total_consistent/);
  });

  it('rejects a duplicate product line within one order', async () => {
    const { order } = await createOrder(
      { items: [{ productId: 'demo-photo-preset', quantity: 1 }], customer },
      { db: ctx.db },
    );
    await expect(
      ctx.pool.query(
        `insert into order_items (order_id, product_id, slug, name, unit_price_toman, quantity, line_total_toman, position)
         values ($1, 'demo-photo-preset', 's', 'n', 100, 1, 100, 5)`,
        [order.id],
      ),
    ).rejects.toThrow(/order_items_order_product_key/);
  });
});
