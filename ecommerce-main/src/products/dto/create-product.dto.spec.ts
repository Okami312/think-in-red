import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto } from './create-product.dto';

const valid = {
  name: 'ThinkPad X1 Carbon Gen 13',
  category: 'laptops',
  description: 'Light.',
  price: 1899,
  currency: 'USD',
  available_quantity: 3,
  condition: 'used',
};

async function errorsFor(body: object) {
  const errors = await validate(plainToInstance(CreateProductDto, body));
  return errors.map((e) => e.property);
}

describe('CreateProductDto', () => {
  it('accepts a minimal valid product', async () => {
    expect(await errorsFor(valid)).toEqual([]);
  });

  it('rejects categories outside the fixed list', async () => {
    expect(await errorsFor({ ...valid, category: 'phones' })).toEqual([
      'category',
    ]);
  });

  it('validates each spec row', async () => {
    expect(
      await errorsFor({ ...valid, specs: [{ label: 'RAM', value: '32 GB' }] }),
    ).toEqual([]);
    expect(
      await errorsFor({ ...valid, specs: [{ label: '', value: 1 }] }),
    ).toEqual(['specs']);
  });

  it('validates every gallery entry', async () => {
    expect(
      await errorsFor({
        ...valid,
        gallery: ['/products/a.webp', 'https://x.io/b.jpg'],
      }),
    ).toEqual([]);
    expect(
      await errorsFor({ ...valid, gallery: ['/products/a.webp', 'nope'] }),
    ).toEqual(['gallery']);
  });

  it('requires image_url to be an http(s) URL or a site path', async () => {
    expect(
      await errorsFor({ ...valid, image_url: 'https://example.com/x.jpg' }),
    ).toEqual([]);
    expect(await errorsFor({ ...valid, image_url: 'not a url' })).toEqual([
      'image_url',
    ]);
    expect(
      await errorsFor({ ...valid, image_url: '/products/x1-carbon.jpg' }),
    ).toEqual([]);
    expect(
      await errorsFor({ ...valid, image_url: 'javascript:alert(1)' }),
    ).toEqual(['image_url']);
    expect(await errorsFor({ ...valid, image_url: null })).toEqual([]);
  });

  it('requires a known condition', async () => {
    const noCondition: Partial<typeof valid> = { ...valid };
    delete noCondition.condition;
    expect(await errorsFor(noCondition)).toEqual(['condition']);
    expect(await errorsFor({ ...valid, condition: 'mint' })).toEqual([
      'condition',
    ]);
    expect(await errorsFor({ ...valid, condition: 'for_parts' })).toEqual([]);
  });

  it('accepts structured specs, or null for any of them', async () => {
    const specs = {
      model: 'T480',
      cpu: 'Intel Core i5-8350U',
      ram_gb: 16,
      storage_gb: 512,
      screen_inches: 14,
      battery_health: 92,
      keyboard_layout: 'uk',
    };
    expect(await errorsFor({ ...valid, ...specs })).toEqual([]);
    const cleared = Object.fromEntries(
      Object.keys(specs).map((k) => [k, null]),
    );
    expect(await errorsFor({ ...valid, ...cleared })).toEqual([]);
  });

  it('rejects structured specs out of range', async () => {
    expect(
      await errorsFor({
        ...valid,
        ram_gb: 8.5,
        storage_gb: 0,
        screen_inches: 14.25,
        battery_health: -1,
        keyboard_layout: 'US',
      }),
    ).toEqual([
      'ram_gb',
      'storage_gb',
      'screen_inches',
      'battery_health',
      'keyboard_layout',
    ]);
  });
});
