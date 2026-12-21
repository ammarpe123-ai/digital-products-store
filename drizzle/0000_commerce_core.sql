CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"target" text NOT NULL,
	"detail" text,
	CONSTRAINT "audit_log_actor_valid" CHECK ("audit_log"."actor" in ('admin', 'system', 'provider'))
);
--> statement-breakpoint
CREATE TABLE "download_entitlements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"order_item_id" uuid NOT NULL,
	"product_id" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "download_entitlements_status_valid" CHECK ("download_entitlements"."status" in ('active', 'revoked'))
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_id" text NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"unit_price_toman" bigint NOT NULL,
	"quantity" integer NOT NULL,
	"line_total_toman" bigint NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_items_position_non_negative" CHECK ("order_items"."position" >= 0),
	CONSTRAINT "order_items_quantity_range" CHECK ("order_items"."quantity" >= 1 and "order_items"."quantity" <= 10),
	CONSTRAINT "order_items_unit_price_non_negative" CHECK ("order_items"."unit_price_toman" >= 0),
	CONSTRAINT "order_items_line_total_consistent" CHECK ("order_items"."line_total_toman" = "order_items"."unit_price_toman" * "order_items"."quantity")
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" text NOT NULL,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text,
	"customer_note" text,
	"subtotal_toman" bigint NOT NULL,
	"total_toman" bigint NOT NULL,
	"currency" text DEFAULT 'IRT' NOT NULL,
	"status" text DEFAULT 'awaiting_payment' NOT NULL,
	"demo" boolean DEFAULT true NOT NULL,
	"access_token_hash" text NOT NULL,
	"state_version" integer DEFAULT 0 NOT NULL,
	"payment_provider_id" text DEFAULT 'none' NOT NULL,
	"payment_demo" boolean DEFAULT false NOT NULL,
	"payment_status" text DEFAULT 'none' NOT NULL,
	"payment_reference" text,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_status_valid" CHECK ("orders"."status" in ('awaiting_payment', 'demo_paid', 'paid', 'fulfilled', 'cancelled')),
	CONSTRAINT "orders_payment_status_valid" CHECK ("orders"."payment_status" in ('none', 'demo_succeeded', 'verified')),
	CONSTRAINT "orders_totals_non_negative" CHECK ("orders"."subtotal_toman" >= 0 and "orders"."total_toman" >= 0),
	CONSTRAINT "orders_currency_valid" CHECK (currency in ('IRT')),
	CONSTRAINT "orders_access_token_hash_shape" CHECK ("orders"."access_token_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "orders_state_version_non_negative" CHECK ("orders"."state_version" >= 0)
);
--> statement-breakpoint
CREATE TABLE "payment_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"provider_id" text NOT NULL,
	"mode" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"amount_toman" bigint NOT NULL,
	"currency" text DEFAULT 'IRT' NOT NULL,
	"demo" boolean DEFAULT false NOT NULL,
	"provider_reference" text,
	"idempotency_key" text NOT NULL,
	"failure_code" text,
	"verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_attempts_status_valid" CHECK ("payment_attempts"."status" in ('pending', 'initiated', 'verified', 'failed', 'cancelled', 'expired')),
	CONSTRAINT "payment_attempts_mode_valid" CHECK ("payment_attempts"."mode" in ('sandbox', 'live', 'disabled')),
	CONSTRAINT "payment_attempts_amount_non_negative" CHECK ("payment_attempts"."amount_toman" >= 0),
	CONSTRAINT "payment_attempts_currency_valid" CHECK (currency in ('IRT'))
);
--> statement-breakpoint
CREATE TABLE "payment_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"type" text NOT NULL,
	"provider_reference" text,
	"amount_toman" bigint,
	"currency" text,
	"dedupe_key" text NOT NULL,
	"payload" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_events_type_valid" CHECK ("payment_events"."type" in ('initiated', 'verified', 'duplicate_ignored', 'amount_mismatch', 'failed', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"summary" text NOT NULL,
	"description" jsonb NOT NULL,
	"category_id" text NOT NULL,
	"price_toman" bigint NOT NULL,
	"includes" jsonb NOT NULL,
	"license" text NOT NULL,
	"file_format" text NOT NULL,
	"version" text NOT NULL,
	"preview" jsonb NOT NULL,
	"demo" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"file_storage_key" text,
	"file_name" text,
	"file_content_type" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_price_non_negative" CHECK ("products"."price_toman" >= 0),
	CONSTRAINT "products_category_valid" CHECK ("products"."category_id" in ('templates', 'ebooks', 'presets', 'design-assets')),
	CONSTRAINT "products_file_metadata_paired" CHECK (("products"."file_storage_key" is null and "products"."file_name" is null and "products"."file_content_type" is null)
        or ("products"."file_storage_key" is not null and "products"."file_name" is not null and "products"."file_content_type" is not null))
);
--> statement-breakpoint
ALTER TABLE "download_entitlements" ADD CONSTRAINT "download_entitlements_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "download_entitlements" ADD CONSTRAINT "download_entitlements_order_item_id_order_items_id_fk" FOREIGN KEY ("order_item_id") REFERENCES "order_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "download_entitlements" ADD CONSTRAINT "download_entitlements_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_attempts" ADD CONSTRAINT "payment_attempts_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_attempt_id_payment_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "payment_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_log_at_idx" ON "audit_log" USING btree ("at");--> statement-breakpoint
CREATE UNIQUE INDEX "download_entitlements_order_product_key" ON "download_entitlements" USING btree ("order_id","product_id");--> statement-breakpoint
CREATE INDEX "download_entitlements_order_idx" ON "download_entitlements" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "order_items_order_product_key" ON "order_items" USING btree ("order_id","product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "order_items_order_position_key" ON "order_items" USING btree ("order_id","position");--> statement-breakpoint
CREATE INDEX "order_items_order_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_order_number_key" ON "orders" USING btree ("order_number");--> statement-breakpoint
CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_attempts_idempotency_key" ON "payment_attempts" USING btree ("idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_attempts_provider_reference_key" ON "payment_attempts" USING btree ("provider_id","provider_reference");--> statement-breakpoint
CREATE INDEX "payment_attempts_order_idx" ON "payment_attempts" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_events_attempt_dedupe_key" ON "payment_events" USING btree ("attempt_id","dedupe_key");--> statement-breakpoint
CREATE INDEX "payment_events_order_idx" ON "payment_events" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "products_slug_key" ON "products" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "products_sort_order_idx" ON "products" USING btree ("sort_order");