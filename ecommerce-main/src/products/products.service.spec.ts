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
};

const admin: Actor = { id: 1, email: 'admin@example.com', role: 'admin' };
const alice: Actor = { id: 1, email: 'alice@example.com', role: 'user' };
const bob: Actor = { id: 2, email: 'bob@example.com', role: 'user' };

describe('ProductsService', () => {
  let service: ProductsService;
  const repo = {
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

  it('throws NotFound when deleting a missing product', async () => {
    repo.findOne.mockResolvedValue(null);
    await expect(service.remove(99, admin)).rejects.toThrow(NotFoundException);
  });
});
