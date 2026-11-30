import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductEntity } from './product.entity/product.entity';
import type { Actor } from '../auth/actor';

const baseProduct = {
  name: 'iPhone 17',
  category: 'laptops' as const,
  description: 'A phone',
  price: 2299.99,
  currency: 'USD',
  available_quantity: 200,
  condition: 'used' as const,
};

const admin: Actor = { id: 1, email: 'admin@example.com', role: 'admin' };
const alice: Actor = { id: 1, email: 'alice@example.com', role: 'user' };
const bob: Actor = { id: 2, email: 'bob@example.com', role: 'user' };

describe('ProductsService', () => {
  let service: ProductsService;
  const repo = {
    createQueryBuilder: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((data: object) => data),
    save: jest.fn((data: object) => Promise.resolve({ id: 1, ...data })),
    update: jest.fn(),
    softDelete: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    // create() re-reads the saved row; by default echo back what was saved.
    repo.findOne.mockImplementation(() =>
      Promise.resolve({
        id: 1,
        ...((repo.save.mock.calls.at(-1)?.[0] as object) ?? baseProduct),
      }),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getRepositoryToken(ProductEntity), useValue: repo },
      ],
    }).compile();
    service = module.get(ProductsService);
  });

  const existing = (fields: object = {}) =>
    repo.findOne.mockResolvedValue({ id: 1, ...baseProduct, ...fields });

  it('throws NotFound for a missing product', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);
  });

  it('stores missing or null sale dates as null', async () => {
    await service.create({ ...baseProduct, sold_from: null }, admin);
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        sold_from: null,
        sold_to: null,
        image_url: null,
        specs: [],
        featured: false,
        seller_id: null,
      }),
    );
  });

  it('rejects sold_to before sold_from on create', async () => {
    await expect(
      service.create(
        { ...baseProduct, sold_from: '2026-05-10', sold_to: '2026-05-01' },
        admin,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('only updates fields that were sent, and allows clearing dates', async () => {
    existing({ sold_from: '2026-01-01', sold_to: null });
    await service.update(
      1,
      { price: 10, sold_from: null, name: undefined },
      admin,
    );
    expect(repo.update).toHaveBeenCalledWith(1, {
      price: 10,
      sold_from: null,
    });
  });

  it('checks the sale period against existing values on update', async () => {
    existing({ sold_from: '2026-06-01', sold_to: null });
    await expect(
      service.update(1, { sold_to: '2026-05-01' }, admin),
    ).rejects.toThrow(BadRequestException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('counts the stored cover and gallery against the 10-photo limit on update', async () => {
    existing({
      image_url: '/images/cover',
      gallery: Array.from({ length: 9 }, (_, i) => `/images/${i}`),
    });
    await expect(
      service.update(
        1,
        { gallery: Array.from({ length: 10 }, (_, i) => `/images/${i}`) },
        admin,
      ),
    ).rejects.toThrow(BadRequestException);
    // Clearing the cover frees a slot.
    await expect(
      service.update(
        1,
        {
          image_url: null,
          gallery: Array.from({ length: 10 }, (_, i) => `/images/${i}`),
        },
        admin,
      ),
    ).resolves.toBeDefined();
  });

  it('filters by category and seller, and loads the seller', async () => {
    repo.find.mockResolvedValue([]);
    await service.findAll({ category: 'mice' });
    expect(repo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { category: 'mice' },
        relations: { seller: true },
      }),
    );
    await service.findAll({ sellerId: 2 });
    expect(repo.find).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { seller_id: 2 } }),
    );
    await service.findAll();
    expect(repo.find).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: {} }),
    );
  });

  it('exposes only the seller id and name', async () => {
    existing({
      seller_id: 2,
      seller: { id: 2, name: 'Bob', email: 'bob@example.com', password: 'h' },
    });
    await expect(service.findOne(1)).resolves.toMatchObject({
      seller_id: 2,
      seller: { id: 2, name: 'Bob' },
    });
    const view = await service.findOne(1);
    expect(view.seller).toEqual({ id: 2, name: 'Bob' });
  });

  it('reports store products with a null seller', async () => {
    existing({ seller_id: null, seller: null });
    await expect(service.findOne(1)).resolves.toMatchObject({ seller: null });
  });

  describe('listings by users', () => {
    it('lists a user’s product under their name and never featured', async () => {
      await service.create({ ...baseProduct, featured: true }, bob);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ seller_id: 2, featured: false }),
      );
    });

    it('lets admins feature products', async () => {
      await service.create({ ...baseProduct, featured: true }, admin);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ seller_id: null, featured: true }),
      );
    });

    it('lets the seller edit their listing but drops featured', async () => {
      existing({ seller_id: 2 });
      await service.update(1, { price: 5, featured: true }, bob);
      expect(repo.update).toHaveBeenCalledWith(1, { price: 5 });
    });

    it('forbids editing or deleting someone else’s listing', async () => {
      existing({ seller_id: 2 });
      await expect(service.update(1, { price: 5 }, alice)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(service.remove(1, alice)).rejects.toThrow(
        ForbiddenException,
      );
      expect(repo.update).not.toHaveBeenCalled();
      expect(repo.softDelete).not.toHaveBeenCalled();
    });

    it('forbids users from changing store products, even with a matching id', async () => {
      // alice and the admin both have id 1; the role tells them apart.
      existing({ seller_id: null });
      await expect(service.update(1, { price: 5 }, alice)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('lets admins manage any listing', async () => {
      existing({ seller_id: 2 });
      repo.softDelete.mockResolvedValue({ affected: 1 });
      await expect(service.remove(1, admin)).resolves.toBeUndefined();
    });
  });

  it('stores missing structured specs as null and trims text', async () => {
    await service.create(
      { ...baseProduct, model: '  T480 ', cpu: '  ', ram_gb: 16 },
      admin,
    );
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        condition: 'used',
        model: 'T480',
        cpu: null,
        ram_gb: 16,
        storage_gb: null,
        screen_inches: null,
        battery_health: null,
        keyboard_layout: null,
      }),
    );
  });

  it('clears a model sent as blank on update', async () => {
    existing({ model: 'T480' });
    await service.update(1, { model: '   ', ram_gb: null }, admin);
    expect(repo.update).toHaveBeenCalledWith(1, { model: null, ram_gb: null });
  });

  describe('search', () => {
    /** A query builder whose every method chains, ending in the given results. */
    function queryBuilder(result: { many?: unknown; raw?: unknown }) {
      const qb: Record<string, jest.Mock> = {};
      for (const m of [
        'leftJoinAndSelect',
        'andWhere',
        'where',
        'select',
        'addSelect',
        'orderBy',
        'addOrderBy',
        'offset',
        'limit',
      ])
        qb[m] = jest.fn(() => qb);
      qb.getManyAndCount = jest.fn(() => Promise.resolve(result.many));
      qb.getRawMany = jest.fn(() => Promise.resolve(result.raw));
      repo.createQueryBuilder.mockReturnValue(qb);
      return qb;
    }

    it('returns one page of public views, 24 per page by default', async () => {
      const seller = { id: 2, name: 'Bob', email: 'bob@example.com' };
      const qb = queryBuilder({
        many: [[{ id: 5, ...baseProduct, seller_id: 2, seller }], 30],
      });
      const page = await service.search({ page: 2 });
      expect(qb.offset).toHaveBeenCalledWith(24);
      expect(qb.limit).toHaveBeenCalledWith(24);
      expect(page).toMatchObject({ total: 30, page: 2, limit: 24 });
      expect(page.items[0].seller).toEqual({ id: 2, name: 'Bob' });
    });

    it('applies filters and the requested sort', async () => {
      const qb = queryBuilder({ many: [[], 0] });
      await service.search({ category: 'mice', sort: 'price_asc', limit: 6 });
      expect(qb.andWhere).toHaveBeenCalledWith('p.category = :category', {
        category: 'mice',
      });
      expect(qb.orderBy).toHaveBeenCalledWith('p.price', 'ASC');
      expect(qb.offset).toHaveBeenCalledWith(0);
      expect(qb.limit).toHaveBeenCalledWith(6);
    });

    it('lists distinct models, optionally for one category', async () => {
      const qb = queryBuilder({ raw: [{ model: 'T480' }, { model: 'X220' }] });
      await expect(service.models('laptops')).resolves.toEqual([
        'T480',
        'X220',
      ]);
      expect(qb.andWhere).toHaveBeenCalledWith('p.category = :category', {
        category: 'laptops',
      });
    });
  });

  it('throws NotFound when deleting a missing product', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.remove(99, admin)).rejects.toThrow(NotFoundException);
  });
});
