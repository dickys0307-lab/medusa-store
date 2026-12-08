import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261208000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "product_review" ("id" text not null, "product_id" text not null, "variant_id" text null, "customer_id" text not null, "order_id" text not null, "order_display_id" integer null, "rating" integer not null, "title" text null, "comment" text not null, "status" text not null default 'published', "is_verified_purchase" boolean not null default true, "reviewer_name" text null, "variant_title" text null, "admin_reply" text null, "admin_replied_at" timestamptz null, "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_review_pkey" primary key ("id"));`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_product_review_deleted_at" ON "product_review" ("deleted_at") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_product_review_product_id" ON "product_review" ("product_id") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_product_review_customer_id" ON "product_review" ("customer_id") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_product_review_order_id" ON "product_review" ("order_id") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_product_review_status" ON "product_review" ("status") WHERE deleted_at IS NULL;`
    )
    // Enforces the "one review per purchased item" rule at the database level.
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_product_review_owner_unique" ON "product_review" ("customer_id", "order_id", "product_id") WHERE deleted_at IS NULL;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "product_review" cascade;`)
  }
}
