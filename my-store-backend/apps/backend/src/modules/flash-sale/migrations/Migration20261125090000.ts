import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261125090000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "flash_sale_item" ("id" text not null, "product_id" text not null, "variant_id" text null, "product_title" text null, "variant_title" text null, "title" text null, "type" text not null default 'flash_sale', "status" text not null default 'active', "currency_code" text not null default 'idr', "sale_price" integer null, "original_price" integer null, "discount_percent" integer null, "starts_at" timestamptz null, "ends_at" timestamptz null, "price_list_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "flash_sale_item_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_flash_sale_item_deleted_at" ON "flash_sale_item" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_flash_sale_item_product_id" ON "flash_sale_item" ("product_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "flash_sale_item" cascade;`);
  }

}
