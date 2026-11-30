import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261116033757 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "email_otp_pending_registration" drop constraint if exists "email_otp_pending_registration_email_unique";`);
    this.addSql(`create table if not exists "email_otp_pending_registration" ("id" text not null, "email" text not null, "first_name" text null, "last_name" text null, "phone" text null, "otp_hash" text not null, "expires_at" timestamptz not null, "is_verified" boolean not null default false, "attempts" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "email_otp_pending_registration_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_email_otp_pending_registration_email_unique" ON "email_otp_pending_registration" ("email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_email_otp_pending_registration_deleted_at" ON "email_otp_pending_registration" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "email_otp_pending_registration" cascade;`);
  }

}
