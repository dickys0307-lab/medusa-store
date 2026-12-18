import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216000001 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "ribbon_type" ("id" text not null, "label" text not null, "code" text not null, "color" text not null default 'grey', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ribbon_type_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_ribbon_type_code_unique" ON "ribbon_type" ("code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ribbon_type_deleted_at" ON "ribbon_type" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "ribbon_type" cascade;`);
  }

}
