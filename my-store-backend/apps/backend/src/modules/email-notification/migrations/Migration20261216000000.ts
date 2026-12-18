import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261216000000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "email_notification_type" ("id" text not null, "key" text not null, "name" text not null, "subject" text not null, "body" text not null, "trigger" text not null default 'manual', "description" text null, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "email_notification_type_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_email_notification_type_key" ON "email_notification_type" ("key") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_notification_type_trigger" ON "email_notification_type" ("trigger") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_notification_type_deleted_at" ON "email_notification_type" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "email_notification_type" cascade;`);
  }

}
