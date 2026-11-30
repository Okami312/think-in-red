import { MigrationInterface, QueryRunner } from 'typeorm';
import { backfillListingDetails } from '../products/listing-backfill';

/**
 * Marketplace listing details: condition, structured ThinkPad specs and a
 * listing date. Existing products keep working: condition defaults to 'used',
 * the specs are filled from their free-form spec rows where possible, and
 * everything else stays empty (NULL).
 */
export class AddListingDetails1734000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "products"
        ADD COLUMN IF NOT EXISTS "condition" VARCHAR(20) NOT NULL DEFAULT 'used',
        ADD COLUMN IF NOT EXISTS "model" VARCHAR(100),
        ADD COLUMN IF NOT EXISTS "cpu" VARCHAR(100),
        ADD COLUMN IF NOT EXISTS "ram_gb" INTEGER,
        ADD COLUMN IF NOT EXISTS "storage_gb" INTEGER,
        ADD COLUMN IF NOT EXISTS "screen_inches" DECIMAL(3,1),
        ADD COLUMN IF NOT EXISTS "battery_health" SMALLINT,
        ADD COLUMN IF NOT EXISTS "keyboard_layout" VARCHAR(20),
        ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT now()
    `);
    await backfillListingDetails(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "products"
        DROP COLUMN IF EXISTS "condition",
        DROP COLUMN IF EXISTS "model",
        DROP COLUMN IF EXISTS "cpu",
        DROP COLUMN IF EXISTS "ram_gb",
        DROP COLUMN IF EXISTS "storage_gb",
        DROP COLUMN IF EXISTS "screen_inches",
        DROP COLUMN IF EXISTS "battery_health",
        DROP COLUMN IF EXISTS "keyboard_layout",
        DROP COLUMN IF EXISTS "created_at"
    `);
  }
}
