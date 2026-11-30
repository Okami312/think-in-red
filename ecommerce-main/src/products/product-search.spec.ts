import type { SelectQueryBuilder } from 'typeorm';
import type { ProductEntity } from './product.entity/product.entity';
import { applyFilters, applySort, likePattern } from './product-search';

/** Records the clauses added to a query builder instead of building SQL. */
function fakeQueryBuilder() {
  const calls: { method: string; args: unknown[] }[] = [];
  const qb = new Proxy(
    {},
    {
      get:
        (_, method: string) =>
        (...args: unknown[]) => {
          calls.push({ method, args });
          return qb;
        },
    },
  ) as SelectQueryBuilder<ProductEntity>;
  const wheres = () =>
    calls
      .filter((c) => c.method === 'andWhere')
      .map((c) => ({ sql: c.args[0], params: c.args[1] }));
  return { qb, calls, wheres };
}

describe('product search', () => {
  it('adds nothing for an empty search', () => {
    const { qb, wheres } = fakeQueryBuilder();
    applyFilters(qb, {});
    expect(wheres()).toEqual([]);
  });

  it('turns each filter into one parameterised clause', () => {
    const { qb, wheres } = fakeQueryBuilder();
    applyFilters(qb, {
      category: 'laptops',
      condition: ['used', 'refurbished'],
      model: ' T480 ',
      seller_id: 7,
      min_price: 100,
      max_price: 400,
      min_ram: 16,
      min_storage: 512,
      min_battery: 80,
      keyboard_layout: 'de',
    });
    expect(wheres()).toEqual([
      { sql: 'p.category = :category', params: { category: 'laptops' } },
      {
        sql: 'p.condition IN (:...conditions)',
        params: { conditions: ['used', 'refurbished'] },
      },
      { sql: 'LOWER(p.model) = LOWER(:model)', params: { model: 'T480' } },
      { sql: 'p.seller_id = :sellerId', params: { sellerId: 7 } },
      { sql: 'p.price >= :minPrice', params: { minPrice: 100 } },
      { sql: 'p.price <= :maxPrice', params: { maxPrice: 400 } },
      { sql: 'p.ram_gb >= :minRam', params: { minRam: 16 } },
      { sql: 'p.storage_gb >= :minStorage', params: { minStorage: 512 } },
      { sql: 'p.battery_health >= :minBattery', params: { minBattery: 80 } },
      { sql: 'p.keyboard_layout = :layout', params: { layout: 'de' } },
    ]);
  });

  it('keeps a price or battery of 0 as a real filter', () => {
    const { qb, wheres } = fakeQueryBuilder();
    applyFilters(qb, { min_price: 0, min_battery: 0 });
    expect(wheres()).toHaveLength(2);
  });

  it('requires every search word to match somewhere, up to 8 words', () => {
    const { qb, wheres } = fakeQueryBuilder();
    applyFilters(qb, { q: '  i7   quadro ' });
    const clauses = wheres();
    expect(clauses).toHaveLength(2);
    expect(clauses[0].sql).toContain('p.name ILIKE :w0');
    expect(clauses[0].sql).toContain('CAST(p.specs AS text) ILIKE :w0');
    expect(clauses[1].params).toEqual({ w1: '%quadro%' });

    const many = fakeQueryBuilder();
    applyFilters(many.qb, { q: 'a b c d e f g h i j' });
    expect(many.wheres()).toHaveLength(8);
  });

  it('matches %, _ and \\ literally', () => {
    expect(likePattern('50%')).toBe('%50\\%%');
    expect(likePattern('a_b')).toBe('%a\\_b%');
    expect(likePattern('c:\\')).toBe('%c:\\\\%');
  });

  it.each([
    ['newest', ['p.created_at', 'DESC'], ['p.id', 'DESC']],
    ['price_asc', ['p.price', 'ASC'], ['p.id', 'ASC']],
    ['price_desc', ['p.price', 'DESC'], ['p.id', 'ASC']],
  ] as const)('sorts by %s, then id', (sort, first, then) => {
    const { qb, calls } = fakeQueryBuilder();
    applySort(qb, sort);
    expect(calls).toEqual([
      { method: 'orderBy', args: first },
      { method: 'addOrderBy', args: then },
    ]);
  });

  it('sorts by availability and featured by default', () => {
    const { qb, calls } = fakeQueryBuilder();
    applySort(qb);
    expect(calls[0].method).toBe('addSelect');
    expect(calls[0].args[0]).toContain('CURRENT_DATE');
    expect(calls[0].args[0]).toContain('"p"."featured"');
    expect(calls.slice(1)).toEqual([
      { method: 'orderBy', args: ['featured_rank', 'ASC'] },
      { method: 'addOrderBy', args: ['p.id', 'ASC'] },
    ]);
  });
});
