import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261126120000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "membership_plan" ("id" text not null, "name" text not null, "description" text null, "price" integer not null default 0, "duration_days" integer not null default 30, "benefits" jsonb null, "voucher_templates" jsonb null, "is_active" boolean not null default true, "sort_order" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "membership_plan_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_membership_plan_deleted_at" ON "membership_plan" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "customer_membership" ("id" text not null, "customer_id" text not null, "plan_id" text null, "plan_name" text null, "status" text not null default 'pending', "amount" integer null, "currency_code" text not null default 'idr', "payment_provider" text null, "payment_reference" text null, "started_at" timestamptz null, "expires_at" timestamptz null, "metadata" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "customer_membership_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_membership_deleted_at" ON "customer_membership" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_membership_customer_id" ON "customer_membership" ("customer_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "customer_voucher" ("id" text not null, "customer_id" text not null, "membership_id" text null, "promo_code" text not null, "title" text not null, "description" text null, "discount_type" text not null default 'percentage', "discount_value" integer not null default 0, "min_purchase" integer null, "status" text not null default 'available', "promotion_id" text null, "expires_at" timestamptz null, "used_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "customer_voucher_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_voucher_deleted_at" ON "customer_voucher" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_voucher_customer_id" ON "customer_voucher" ("customer_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_customer_voucher_promo_code" ON "customer_voucher" ("promo_code") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "customer_voucher" cascade;`);
    this.addSql(`drop table if exists "customer_membership" cascade;`);
    this.addSql(`drop table if exists "membership_plan" cascade;`);
  }

}
