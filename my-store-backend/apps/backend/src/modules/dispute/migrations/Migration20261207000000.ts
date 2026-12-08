import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261207000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "order_dispute" ("id" text not null, "order_id" text not null, "customer_id" text null, "order_display_id" integer null, "currency_code" text not null default 'idr', "type" text not null, "status" text not null default 'submitted', "resolution" text null, "reason_code" text null, "reason_detail" text null, "items" jsonb null, "evidence" jsonb null, "is_cod" boolean not null default false, "order_total" integer null, "refundable_amount" integer null, "refund_amount" integer null, "refund_method" text null, "refund_reference" text null, "refund_note" text null, "refund_status" text null, "admin_note" text null, "rejection_reason" text null, "reviewed_by" text null, "reviewed_at" timestamptz null, "resolved_at" timestamptz null, "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_dispute_pkey" primary key ("id"));`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_order_dispute_deleted_at" ON "order_dispute" ("deleted_at") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_order_dispute_order_id" ON "order_dispute" ("order_id") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_order_dispute_customer_id" ON "order_dispute" ("customer_id") WHERE deleted_at IS NULL;`
    )
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_order_dispute_status" ON "order_dispute" ("status") WHERE deleted_at IS NULL;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "order_dispute" cascade;`)
  }
}
