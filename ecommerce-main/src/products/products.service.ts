import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { ProductEntity } from './product.entity/product.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import type { Category } from './categories';
import { MAX_PHOTOS } from './photos';
import { DEFAULT_PAGE_SIZE } from './listing';
import { applyFilters, applySort, type Page } from './product-search';
import type { SearchProductsQueryDto } from './dto/search-products-query.dto';
import type { Actor } from '../auth/actor';

/** What the API returns: the seller is reduced to public fields. */
export type ProductView = Omit<ProductEntity, 'seller'> & {
  seller: { id: number; name: string } | null;
};

/** Free-text spec fields: trimmed, and blank means "not given" (null). */
const TEXT_FIELDS = ['model', 'cpu'] as const;
function cleanText<
  T extends Partial<Record<(typeof TEXT_FIELDS)[number], unknown>>,
>(data: T): T {
  const out = { ...data };
  for (const key of TEXT_FIELDS) {
    const value = out[key];
    if (typeof value === 'string') {
      (out as Record<string, unknown>)[key] = value.trim() || null;
    }
  }
  return out;
}

function toView({ seller, ...product }: ProductEntity): ProductView {
  return {
    ...product,
    seller_id: product.seller_id ?? null,
    seller: seller ? { id: seller.id, name: seller.name } : null,
  };
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(ProductEntity)
    private productsRepository: Repository<ProductEntity>,
  ) {}

  // Soft-deleted rows are excluded automatically because of @DeleteDateColumn.
  async findAll(
    filter: { category?: Category; sellerId?: number } = {},
  ): Promise<ProductView[]> {
    const where: FindOptionsWhere<ProductEntity> = {};
    if (filter.category) where.category = filter.category;
    if (filter.sellerId !== undefined) where.seller_id = filter.sellerId;
    const products = await this.productsRepository.find({
      where,
      relations: { seller: true },
      order: { id: 'ASC' },
    });
    return products.map(toView);
  }

  /** Filtered, sorted, one page at a time (GET /products/search). */
  async search(query: SearchProductsQueryDto): Promise<Page<ProductView>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;
    const qb = this.productsRepository
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.seller', 'seller');
    applyFilters(qb, query);
    applySort(qb, query.sort);
    // A product has at most one seller, so offset/limit can't split rows.
    const [rows, total] = await qb
      .offset((page - 1) * limit)
      .limit(limit)
      .getManyAndCount();
    return { items: rows.map(toView), total, page, limit };
  }

  /** Every model that has a listing, for the shop's model filter. */
  async models(category?: Category): Promise<string[]> {
    const qb = this.productsRepository
      .createQueryBuilder('p')
      .select('DISTINCT p.model', 'model')
      .where('p.model IS NOT NULL');
    if (category) qb.andWhere('p.category = :category', { category });
    const rows = await qb.orderBy('model', 'ASC').getRawMany<{
      model: string;
    }>();
    return rows.map((r) => r.model);
  }

  async findOne(id: number): Promise<ProductView> {
    return toView(await this.findEntity(id));
  }

  /**
   * Admins add store products. A user's product is listed under their name,
   * and only admins may feature products on the home page.
   */
  async create(dto: CreateProductDto, actor: Actor): Promise<ProductView> {
    const isAdmin = actor.role === 'admin';
    const data = {
      ...dto,
      ...cleanText({ model: dto.model ?? null, cpu: dto.cpu ?? null }),
      ram_gb: dto.ram_gb ?? null,
      storage_gb: dto.storage_gb ?? null,
      screen_inches: dto.screen_inches ?? null,
      battery_health: dto.battery_health ?? null,
      keyboard_layout: dto.keyboard_layout ?? null,
      sold_from: dto.sold_from ?? null,
      sold_to: dto.sold_to ?? null,
      image_url: dto.image_url ?? null,
      specs: dto.specs ?? [],
      gallery: dto.gallery ?? [],
      featured: isAdmin ? (dto.featured ?? false) : false,
      seller_id: isAdmin ? null : actor.id,
    };
    this.assertValidSalePeriod(data.sold_from, data.sold_to);
    this.assertPhotoLimit(data.image_url, data.gallery);
    const saved = await this.productsRepository.save(
      this.productsRepository.create(data),
    );
    return this.findOne(saved.id);
  }

  async update(
    id: number,
    dto: UpdateProductDto,
    actor: Actor,
  ): Promise<ProductView> {
    const existing = await this.findEntity(id);
    this.assertCanManage(existing, actor);
    // undefined = keep current value, null = clear it.
    const changes = Object.fromEntries(
      Object.entries(cleanText(dto)).filter(([, value]) => value !== undefined),
    ) as Partial<ProductEntity>;
    if (actor.role !== 'admin') delete changes.featured;
    this.assertValidSalePeriod(
      'sold_from' in changes ? changes.sold_from! : existing.sold_from,
      'sold_to' in changes ? changes.sold_to! : existing.sold_to,
    );
    this.assertPhotoLimit(
      'image_url' in changes ? changes.image_url! : existing.image_url,
      changes.gallery ?? existing.gallery ?? [],
    );
    if (Object.keys(changes).length > 0) {
      await this.productsRepository.update(id, changes);
    }
    return this.findOne(id);
  }

  async remove(id: number, actor: Actor): Promise<void> {
    this.assertCanManage(await this.findEntity(id), actor);
    const result = await this.productsRepository.softDelete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }
  }

  private async findEntity(id: number): Promise<ProductEntity> {
    const product = await this.productsRepository.findOne({
      where: { id },
      relations: { seller: true },
    });
    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found`);
    }
    return product;
  }

  /** Admins manage every product; users only the ones they listed. */
  private assertCanManage(product: ProductEntity, actor: Actor): void {
    if (actor.role === 'admin') return;
    if (product.seller_id == null || product.seller_id !== actor.id) {
      throw new ForbiddenException('You can only change your own listings');
    }
  }

  private assertPhotoLimit(
    imageUrl: string | null | undefined,
    gallery: string[],
  ): void {
    if ((imageUrl ? 1 : 0) + gallery.length > MAX_PHOTOS) {
      throw new BadRequestException(
        `A product can have at most ${MAX_PHOTOS} photos`,
      );
    }
  }

  private assertValidSalePeriod(
    soldFrom: string | null | undefined,
    soldTo: string | null | undefined,
  ): void {
    if (soldFrom && soldTo && new Date(soldTo) < new Date(soldFrom)) {
      throw new BadRequestException('sold_to must not be before sold_from');
    }
  }
}
