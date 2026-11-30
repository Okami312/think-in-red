import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SearchProductsQueryDto } from './search-products-query.dto';

/** Query strings arrive as strings (or arrays of strings for repeated keys). */
const parse = (query: Record<string, string | string[]>) =>
  plainToInstance(SearchProductsQueryDto, query);

async function errorsFor(query: Record<string, string | string[]>) {
  return (await validate(parse(query))).map((e) => e.property);
}

describe('SearchProductsQueryDto', () => {
  it('accepts an empty query', async () => {
    expect(await errorsFor({})).toEqual([]);
  });

  it('converts numbers from the query string', () => {
    expect(
      parse({ min_price: '99.5', min_ram: '16', page: '2', limit: '12' }),
    ).toMatchObject({ min_price: 99.5, min_ram: 16, page: 2, limit: 12 });
  });

  it('reads conditions as a comma list or repeated keys', () => {
    expect(parse({ condition: 'used, refurbished' }).condition).toEqual([
      'used',
      'refurbished',
    ]);
    expect(parse({ condition: ['new', 'for_parts'] }).condition).toEqual([
      'new',
      'for_parts',
    ]);
  });

  it('rejects unknown values and out-of-range numbers', async () => {
    expect(
      await errorsFor({
        category: 'phones',
        condition: 'used,broken',
        keyboard_layout: 'klingon',
        sort: 'cheapest',
        min_ram: 'lots',
        min_battery: '101',
        page: '0',
        limit: '61',
      }),
    ).toEqual([
      'category',
      'condition',
      'min_ram',
      'min_battery',
      'keyboard_layout',
      'sort',
      'page',
      'limit',
    ]);
  });
});
