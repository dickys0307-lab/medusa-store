import { Migration } from "@medusajs/framework/mikro-orm/migrations"

/**
 * Adds the bank account snapshot columns used by the manual bank-transfer
 * refund flow. The admin "Catat Refund" form auto-fills these from the
 * customer's saved refund account and stores them on the dispute so the exact
 * destination of the transfer is preserved.
 */
export class Migration20261215000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "order_dispute" add column if not exists "refund_bank_name" text null;`
    )
    this.addSql(
      `alter table if exists "order_dispute" add column if not exists "refund_account_number" text null;`
    )
    this.addSql(
      `alter table if exists "order_dispute" add column if not exists "refund_account_holder" text null;`
    )
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table if exists "order_dispute" drop column if exists "refund_bank_name";`
    )
    this.addSql(
      `alter table if exists "order_dispute" drop column if exists "refund_account_number";`
    )
    this.addSql(
      `alter table if exists "order_dispute" drop column if exists "refund_account_holder";`
    )
  }
}
