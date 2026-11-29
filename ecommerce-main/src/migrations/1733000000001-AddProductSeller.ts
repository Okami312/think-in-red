import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductSeller1733000000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // NULL = a store product added by an admin. Existing rows stay store products.
    await queryRunner.query(`
      ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seller_id" INTEGER
        REFERENCES "users"("id") ON DELETE CASCADE
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_products_seller_id" ON "products" ("seller_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "seller_id"`);
  }
}
