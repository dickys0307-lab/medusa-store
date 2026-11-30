import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261126130000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "email_notification_log" ("id" text not null, "to" text not null, "type" text not null, "reference_id" text null, "reference_type" text null, "subject" text null, "status" text not null default 'sent', "error" text null, "message_id" text null, "payload" jsonb null, "sent_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "email_notification_log_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_notification_log_deleted_at" ON "email_notification_log" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_notification_log_type" ON "email_notification_log" ("type") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "email_notification_log" cascade;`);
  }

}
