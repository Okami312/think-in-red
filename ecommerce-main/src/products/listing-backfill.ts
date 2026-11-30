/**
 * Fills the structured listing columns (condition, model, cpu, ram_gb,
 * storage_gb, screen_inches) from what older listings already say in their
 * free-form `specs` rows, e.g. { label: 'Memory', value: '16 GB DDR4' }.
 *
 * Used by the AddListingDetails migration (existing rows) and the seed script
 * (fresh demo catalog). Only fills columns that are still empty, so running it
 * again never overwrites what a seller entered.
 */
export const LISTING_BACKFILL_SQL: readonly string[] = [
  // "ThinkPad X1 Carbon Gen 8" → "X1 Carbon Gen 8"
  `UPDATE "products"
     SET "model" = left(regexp_replace("name", '^Think(Pad|Centre)\\s+', ''), 100)
   WHERE "model" IS NULL AND "category" IN ('laptops', 'desktops')`,

  `UPDATE "products"
     SET "cpu" = (SELECT left(e->>'value', 100)
                    FROM jsonb_array_elements("specs") e
                   WHERE e->>'label' IN ('Processor', 'CPU') LIMIT 1)
   WHERE "cpu" IS NULL`,

  // "16 GB DDR4" → 16
  `UPDATE "products"
     SET "ram_gb" = (SELECT substring(e->>'value' FROM '(\\d+)\\s*GB')::int
                       FROM jsonb_array_elements("specs") e
                      WHERE e->>'label' IN ('Memory', 'RAM') LIMIT 1)
   WHERE "ram_gb" IS NULL`,

  // "512 GB NVMe SSD" → 512, "1 TB NVMe SSD" → 1000
  `UPDATE "products"
     SET "storage_gb" = (SELECT coalesce(
                                  substring(e->>'value' FROM '(\\d+)\\s*TB')::int * 1000,
                                  substring(e->>'value' FROM '(\\d+)\\s*GB')::int)
                           FROM jsonb_array_elements("specs") e
                          WHERE e->>'label' = 'Storage' LIMIT 1)
   WHERE "storage_gb" IS NULL`,

  // '14" FHD IPS' → 14, '12.5" HD IPS' → 12.5 (laptops only: a desktop's
  // "Display" row describes its outputs, not a screen)
  `UPDATE "products"
     SET "screen_inches" = (SELECT substring(e->>'value' FROM '^(\\d{1,2}(?:\\.\\d)?)\\s*(?:"|”|in)')::numeric
                              FROM jsonb_array_elements("specs") e
                             WHERE e->>'label' IN ('Display', 'Screen') LIMIT 1)
   WHERE "screen_inches" IS NULL AND "category" = 'laptops'`,

  // Condition defaults to 'used'; correct it where a "Condition" row says otherwise.
  `UPDATE "products" p
     SET "condition" = CASE
           WHEN c.value ~* 'parts'  THEN 'for_parts'
           WHEN c.value ~* 'refurb' THEN 'refurbished'
           WHEN c.value ~* '^new'   THEN 'new'
           ELSE 'used'
         END
    FROM (SELECT "id", e->>'value' AS value
            FROM "products", jsonb_array_elements("specs") e
           WHERE e->>'label' = 'Condition') c
   WHERE p."id" = c."id" AND p."condition" = 'used'`,
];

/** Runs every backfill statement through any `query` function (QueryRunner or DataSource). */
export async function backfillListingDetails(db: {
  query: (sql: string) => Promise<unknown>;
}): Promise<void> {
  for (const sql of LISTING_BACKFILL_SQL) await db.query(sql);
}
