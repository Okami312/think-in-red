import type { SelectQueryBuilder } from 'typeorm';
import type { ProductEntity } from './product.entity/product.entity';
import type { SearchProductsQueryDto } from './dto/search-products-query.dto';
import type { Sort } from './listing';

/** A page of results, plus what's needed to show "page 2 of 5". */
export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};

/** Search words beyond this are ignored, to keep the query small. */
const MAX_WORDS = 8;

/** Makes a user's word safe inside ILIKE: %, _ and \ match literally. */
export function likePattern(word: string): string {
  return `%${word.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * Adds the WHERE clauses for a search to a query builder whose products alias
 * is "p". Filters combine with AND; each search word must appear somewhere.
 */
export function applyFilters(
  qb: SelectQueryBuilder<ProductEntity>,
  f: SearchProductsQueryDto,
): SelectQueryBuilder<ProductEntity> {
  if (f.category)
    qb.andWhere('p.category = :category', { category: f.category });
  if (f.condition?.length)
    qb.andWhere('p.condition IN (:...conditions)', { conditions: f.condition });
  if (f.model)
    qb.andWhere('LOWER(p.model) = LOWER(:model)', { model: f.model.trim() });
  if (f.seller_id !== undefined)
    qb.andWhere('p.seller_id = :sellerId', { sellerId: f.seller_id });
  if (f.min_price !== undefined)
    qb.andWhere('p.price >= :minPrice', { minPrice: f.min_price });
  if (f.max_price !== undefined)
    qb.andWhere('p.price <= :maxPrice', { maxPrice: f.max_price });
  if (f.min_ram !== undefined)
    qb.andWhere('p.ram_gb >= :minRam', { minRam: f.min_ram });
  if (f.min_storage !== undefined)
    qb.andWhere('p.storage_gb >= :minStorage', { minStorage: f.min_storage });
  if (f.min_battery !== undefined)
    qb.andWhere('p.battery_health >= :minBattery', {
      minBattery: f.min_battery,
    });
  if (f.keyboard_layout)
    qb.andWhere('p.keyboard_layout = :layout', { layout: f.keyboard_layout });

  const words = (f.q ?? '').trim().split(/\s+/).filter(Boolean);
  words.slice(0, MAX_WORDS).forEach((word, i) => {
    const param = `w${i}`;
    qb.andWhere(
      `(p.name ILIKE :${param} OR p.description ILIKE :${param}` +
        ` OR p.model ILIKE :${param} OR p.cpu ILIKE :${param}` +
        ` OR CAST(p.specs AS text) ILIKE :${param})`,
      { [param]: likePattern(word) },
    );
  });
  return qb;
}

/**
 * Can be bought today: in stock and inside its sale period. Same rule as
 * getAvailability() in the frontend's lib/format.ts.
 */
const AVAILABLE = `("p"."available_quantity" > 0
  AND ("p"."sold_from" IS NULL OR "p"."sold_from" <= CURRENT_DATE)
  AND ("p"."sold_to" IS NULL OR "p"."sold_to" >= CURRENT_DATE))`;

/** Lower ranks first: available + featured, available, unavailable + featured, unavailable. */
const FEATURED_RANK = `(CASE WHEN ${AVAILABLE} THEN 0 ELSE 2 END) - (CASE WHEN "p"."featured" THEN 1 ELSE 0 END)`;

/** Orders results. Every order ends with the id, so pages never overlap. */
export function applySort(
  qb: SelectQueryBuilder<ProductEntity>,
  sort: Sort = 'featured',
): SelectQueryBuilder<ProductEntity> {
  switch (sort) {
    case 'newest':
      return qb.orderBy('p.created_at', 'DESC').addOrderBy('p.id', 'DESC');
    case 'price_asc':
      return qb.orderBy('p.price', 'ASC').addOrderBy('p.id', 'ASC');
    case 'price_desc':
      return qb.orderBy('p.price', 'DESC').addOrderBy('p.id', 'ASC');
    case 'featured':
      return qb
        .addSelect(FEATURED_RANK, 'featured_rank')
        .orderBy('featured_rank', 'ASC')
        .addOrderBy('p.id', 'ASC');
  }
}
