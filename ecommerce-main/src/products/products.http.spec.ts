import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../app.setup';
import { AdminEntity } from '../admins/admin.entity/admin.entity';
import { AuthModule } from '../auth/auth.module';
import { UserEntity } from '../users/user.entity';
import { UsersModule } from '../users/users.module';
import { InMemoryRepository } from '../test-utils/in-memory-repository';
import { ProductEntity } from './product.entity/product.entity';
import { ProductsModule } from './products.module';

/**
 * HTTP-level tests: the real controllers, global ValidationPipe, JWT guard and
 * exception handling — with in-memory repositories instead of PostgreSQL.
 */
const laptop = {
  name: 'ThinkPad T470',
  category: 'laptops',
  description: 'The 2017 all-rounder.',
  price: 199,
  currency: 'EUR',
  available_quantity: 5,
  sold_from: null,
  sold_to: null,
  image_url: null,
  gallery: [],
  specs: [{ label: 'Released', value: '2017' }],
  featured: false,
};
type ProductBody = { id: number; name: string; category: string } & Record<
  string,
  unknown
>;
type LoginBody = { access_token: string; admin: Record<string, unknown> };
/** supertest bodies are `any`; give them a shape for the assertions. */
const body = <T>(res: request.Response) => res.body as T;

const mouse = {
  ...laptop,
  name: 'ThinkPad Bluetooth Silent Mouse',
  category: 'mice',
  price: 22,
};

describe('Products & auth API (HTTP)', () => {
  let app: INestApplication<App>;
  let token: string;

  beforeAll(async () => {
    const admins = new InMemoryRepository([
      {
        email: 'admin@example.com',
        name: 'Admin User',
        password: await bcrypt.hash('admin123', 4),
      },
    ]);
    const users = new InMemoryRepository<{
      id: number;
      email: string;
      name: string;
      password: string;
    }>();
    const products = new InMemoryRepository<ProductBody & { id: number }>(
      [laptop, mouse],
      { seller: (p) => users.get(p.seller_id) },
    );

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'test-secret' })],
        }),
        ProductsModule,
        AuthModule,
        UsersModule,
      ],
    })
      .overrideProvider(getRepositoryToken(ProductEntity))
      .useValue(products)
      .overrideProvider(getRepositoryToken(AdminEntity))
      .useValue(admins)
      .overrideProvider(getRepositoryToken(UserEntity))
      .useValue(users)
      .compile();

    app = configureApp(moduleRef.createNestApplication());
    await app.init();

    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@example.com', password: 'admin123' });
    token = body<LoginBody>(res).access_token;
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());
  const auth = () => ({ Authorization: `Bearer ${token}` });
  const valid = {
    name: 'ThinkPad X220',
    category: 'laptops',
    description: 'The cult classic.',
    price: 169,
    currency: 'EUR',
    available_quantity: 3,
    condition: 'used',
  };

  describe('POST /auth/login', () => {
    it('returns a token and the admin (without the password hash)', async () => {
      const res = await http()
        .post('/auth/login')
        .send({ email: 'admin@example.com', password: 'admin123' })
        .expect(200);
      expect(body<LoginBody>(res).access_token).toEqual(expect.any(String));
      expect(body<LoginBody>(res).admin).toEqual({
        id: 1,
        email: 'admin@example.com',
        name: 'Admin User',
      });
    });

    it('rejects a wrong password with 401', () =>
      http()
        .post('/auth/login')
        .send({ email: 'admin@example.com', password: 'nope' })
        .expect(401));

    it('rejects a malformed email with 400', () =>
      http()
        .post('/auth/login')
        .send({ email: 'not-an-email', password: 'x' })
        .expect(400));
  });

  describe('GET /products', () => {
    it('lists products', async () => {
      const res = await http().get('/products').expect(200);
      expect(body<ProductBody[]>(res).map((p) => p.name)).toEqual(
        expect.arrayContaining([
          'ThinkPad T470',
          'ThinkPad Bluetooth Silent Mouse',
        ]),
      );
    });

    it('filters by category', async () => {
      const res = await http().get('/products?category=mice').expect(200);
      expect(body<ProductBody[]>(res)).toHaveLength(1);
      expect(body<ProductBody[]>(res)[0].category).toBe('mice');
    });

    it('rejects an unknown category with 400', () =>
      http().get('/products?category=phones').expect(400));

    it('returns one product, 400 for a non-numeric id and 404 for a missing one', async () => {
      await http().get('/products/1').expect(200);
      await http().get('/products/abc').expect(400);
      await http().get('/products/999').expect(404);
    });
  });

  describe('POST /products', () => {
    it('requires a token', async () => {
      await http().post('/products').send(valid).expect(401);
      await http()
        .post('/products')
        .set('Authorization', 'Bearer not-a-real-token')
        .send(valid)
        .expect(401);
    });

    it('creates a product with sensible defaults and strips unknown fields', async () => {
      const res = await http()
        .post('/products')
        .set(auth())
        .send({ ...valid, isAdmin: true })
        .expect(201);
      expect(res.body).toMatchObject({
        ...valid,
        sold_from: null,
        sold_to: null,
        image_url: null,
        gallery: [],
        specs: [],
        featured: false,
        model: null,
        cpu: null,
        ram_gb: null,
        storage_gb: null,
        screen_inches: null,
        battery_health: null,
        keyboard_layout: null,
      });
      expect(res.body).not.toHaveProperty('isAdmin');
    });

    it('requires a condition and checks the structured specs', async () => {
      const noCondition: Partial<typeof valid> = { ...valid };
      delete noCondition.condition;
      const res = await http()
        .post('/products')
        .set(auth())
        .send({
          ...noCondition,
          ram_gb: 0,
          battery_health: 101,
          keyboard_layout: 'klingon',
        })
        .expect(400);
      const messages = body<{ message: string[] }>(res).message.join(' | ');
      expect(messages).toContain('condition must be one of');
      expect(messages).toContain('ram_gb must not be less than 1');
      expect(messages).toContain('battery_health must not be greater than 100');
      expect(messages).toContain('keyboard_layout must be one of');
    });

    it('stores structured specs, trimming text and treating blanks as empty', async () => {
      const res = await http()
        .post('/products')
        .set(auth())
        .send({
          ...valid,
          condition: 'refurbished',
          model: '  X220 ',
          cpu: '   ',
          ram_gb: 8,
          storage_gb: 256,
          screen_inches: 12.5,
          battery_health: 87,
          keyboard_layout: 'de',
        })
        .expect(201);
      expect(res.body).toMatchObject({
        condition: 'refurbished',
        model: 'X220',
        cpu: null,
        ram_gb: 8,
        storage_gb: 256,
        screen_inches: 12.5,
        battery_health: 87,
        keyboard_layout: 'de',
      });
    });

    it('returns readable validation errors', async () => {
      const res = await http()
        .post('/products')
        .set(auth())
        .send({ ...valid, category: 'phones', price: -1, gallery: ['nope'] })
        .expect(400);
      const messages = body<{ message: string[] }>(res).message.join(' | ');
      expect(messages).toContain('category must be one of');
      expect(messages).toContain('price must not be less than 0');
      expect(messages).toContain('gallery entry must be');
    });
  });

  describe('PUT /products/:id', () => {
    it('updates only the fields sent; null clears the image', async () => {
      const created = await http()
        .post('/products')
        .set(auth())
        .send({ ...valid, image_url: '/products/x220.webp' })
        .expect(201);
      const res = await http()
        .put(`/products/${body<ProductBody>(created).id}`)
        .set(auth())
        .send({ price: 149, image_url: null })
        .expect(200);
      expect(res.body).toMatchObject({
        name: valid.name,
        price: 149,
        image_url: null,
      });
    });

    it('allows up to 10 photos in total (cover + gallery) and rejects more', async () => {
      const nine = Array.from({ length: 9 }, (_, i) => `/images/g${i}`);

      // Cover + 9 gallery photos = 10: allowed.
      const created = await http()
        .post('/products')
        .set(auth())
        .send({ ...valid, image_url: '/images/cover', gallery: nine })
        .expect(201);
      // One more gallery photo would make 11.
      await http()
        .put(`/products/${body<ProductBody>(created).id}`)
        .set(auth())
        .send({ gallery: [...nine, '/images/extra'] })
        .expect(400);

      // The limit also counts the stored cover when only the gallery is sent.
      const noCover = await http()
        .post('/products')
        .set(auth())
        .send({ ...valid, gallery: nine })
        .expect(201);
      await http()
        .put(`/products/${body<ProductBody>(noCover).id}`)
        .set(auth())
        .send({ image_url: '/images/cover' })
        .expect(200);
    });

    it('rejects an end date before the start date', () =>
      http()
        .put('/products/1')
        .set(auth())
        .send({ sold_from: '2026-06-01', sold_to: '2026-05-01' })
        .expect(400));
  });

  describe('DELETE /products/:id', () => {
    it('soft-deletes (204), after which the product is gone (404)', async () => {
      const created = await http()
        .post('/products')
        .set(auth())
        .send(valid)
        .expect(201);
      await http()
        .delete(`/products/${body<ProductBody>(created).id}`)
        .set(auth())
        .expect(204);
      await http()
        .get(`/products/${body<ProductBody>(created).id}`)
        .expect(404);
      await http()
        .delete(`/products/${body<ProductBody>(created).id}`)
        .set(auth())
        .expect(404);
    });
  });
  describe('user accounts and listings', () => {
    type Session = { access_token: string; user: Record<string, unknown> };
    const as = (t: string) => ({ Authorization: `Bearer ${t}` });
    const register = (name: string, email: string) =>
      http()
        .post('/auth/register')
        .send({ name, email, password: 'correct horse' })
        .expect(201)
        .then((res) => body<Session>(res));

    let bob: Session;
    let carol: Session;
    beforeAll(async () => {
      bob = await register('Bob', 'Bob@Example.com ');
      carol = await register('Carol', 'carol@example.com');
    });

    it('registers a user without exposing the password', () => {
      expect(bob.access_token).toEqual(expect.any(String));
      expect(bob.user.id).toEqual(expect.any(Number));
      expect(bob.user).toEqual({
        id: bob.user.id,
        email: 'bob@example.com', // trimmed and lower-cased
        name: 'Bob',
        role: 'user',
      });
    });

    it('rejects a duplicate email (409), a short password and a bad email (400)', async () => {
      await http()
        .post('/auth/register')
        .send({
          name: 'Bob 2',
          email: 'BOB@example.com',
          password: 'whatever1',
        })
        .expect(409);
      const res = await http()
        .post('/auth/register')
        .send({ name: '', email: 'nope', password: 'short' })
        .expect(400);
      const messages = body<{ message: string[] }>(res).message.join(' | ');
      expect(messages).toContain('password must be at least 8 characters');
      expect(messages).toContain('email must be an email');
      expect(messages).toContain('name should not be empty');
    });

    it('signs a user in, case-insensitively by email', async () => {
      const res = await http()
        .post('/auth/signin')
        .send({ email: 'BOB@example.com', password: 'correct horse' })
        .expect(200);
      expect(body<Session>(res).user).toMatchObject({ name: 'Bob' });
      await http()
        .post('/auth/signin')
        .send({ email: 'bob@example.com', password: 'wrong password' })
        .expect(401);
    });

    it('does not let a user sign in to the admin panel', () =>
      http()
        .post('/auth/login')
        .send({ email: 'bob@example.com', password: 'correct horse' })
        .expect(401));

    it('lists a product under the seller, never featured, and shows it in /products/mine', async () => {
      const res = await http()
        .post('/products')
        .set(as(bob.access_token))
        .send({ ...valid, name: 'Bob’s T480', featured: true, seller_id: 999 })
        .expect(201);
      const listing = body<ProductBody>(res);
      expect(listing).toMatchObject({
        featured: false,
        seller_id: bob.user.id,
        seller: { id: bob.user.id, name: 'Bob' },
      });
      expect(listing.seller).not.toHaveProperty('email');

      const mine = await http()
        .get('/products/mine')
        .set(as(bob.access_token))
        .expect(200);
      expect(body<ProductBody[]>(mine).map((p) => p.name)).toEqual([
        'Bob’s T480',
      ]);
      const carols = await http()
        .get('/products/mine')
        .set(as(carol.access_token))
        .expect(200);
      expect(body<ProductBody[]>(carols)).toEqual([]);
      await http().get('/products/mine').expect(401);

      // Public pages show who sells it.
      const pub = await http().get(`/products/${listing.id}`).expect(200);
      expect(body<ProductBody>(pub).seller).toEqual({
        id: bob.user.id,
        name: 'Bob',
      });
    });

    it('lets only the seller (or an admin) edit and delete a listing', async () => {
      const created = await http()
        .post('/products')
        .set(as(bob.access_token))
        .send({ ...valid, name: 'Bob’s mouse', category: 'other' })
        .expect(201);
      const id = body<ProductBody>(created).id;

      await http()
        .put(`/products/${id}`)
        .set(as(carol.access_token))
        .send({ price: 1 })
        .expect(403);
      await http()
        .delete(`/products/${id}`)
        .set(as(carol.access_token))
        .expect(403);

      const edited = await http()
        .put(`/products/${id}`)
        .set(as(bob.access_token))
        .send({ price: 12, featured: true })
        .expect(200);
      expect(edited.body).toMatchObject({ price: 12, featured: false });

      // The admin moderates every listing.
      await http().delete(`/products/${id}`).set(auth()).expect(204);
    });

    it('does not let users change the store’s own products', async () => {
      await http()
        .put('/products/1')
        .set(as(bob.access_token))
        .send({ price: 1 })
        .expect(403);
      await http().delete('/products/1').set(as(bob.access_token)).expect(403);
    });

    it('shows a public seller profile with their listing count, never the email', async () => {
      const id = bob.user.id as number;
      const mine = await http().get('/products/mine').set(as(bob.access_token));
      const res = await http().get(`/users/${id}`).expect(200);
      expect(res.body).toMatchObject({
        id,
        name: 'Bob',
        listings: body<unknown[]>(mine).length,
      });
      expect(res.body).not.toHaveProperty('email');
      expect(res.body).not.toHaveProperty('password');
      await http().get('/users/9999').expect(404);
      await http().get('/users/abc').expect(400);
    });

    it('reports store products with a null seller', async () => {
      const res = await http().get('/products/1').expect(200);
      expect(res.body).toMatchObject({ seller_id: null, seller: null });
    });
  });
});
