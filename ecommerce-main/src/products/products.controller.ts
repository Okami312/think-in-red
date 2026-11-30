import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ProductsService, type ProductView } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { SearchProductsQueryDto } from './dto/search-products-query.dto';
import type { Page } from './product-search';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { type Actor, CurrentActor } from '../auth/actor';

// Request bodies are validated by the global ValidationPipe in main.ts.
// Writes need a signed-in admin or user; ProductsService decides what each may change.
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(@Query() query: ListProductsQueryDto): Promise<ProductView[]> {
    return this.productsService.findAll({ category: query.category });
  }

  /**
   * Shop search: filters, sorting and pagination, e.g.
   * /products/search?category=laptops&condition=used,refurbished&min_ram=16&sort=price_asc&page=2
   * (Routes with fixed paths are declared before :id so they aren't parsed as ids.)
   */
  @Get('search')
  search(@Query() query: SearchProductsQueryDto): Promise<Page<ProductView>> {
    return this.productsService.search(query);
  }

  /** Values for the shop's filter menus: every listed model. */
  @Get('facets')
  async facets(
    @Query() query: ListProductsQueryDto,
  ): Promise<{ models: string[] }> {
    return { models: await this.productsService.models(query.category) };
  }

  /** The signed-in user's own listings. */
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  findMine(@CurrentActor() actor: Actor): Promise<ProductView[]> {
    // Admins' products are the store's own (seller_id is null).
    return actor.role === 'admin'
      ? Promise.resolve([])
      : this.productsService.findAll({ sellerId: actor.id });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<ProductView> {
    return this.productsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Body() product: CreateProductDto,
    @CurrentActor() actor: Actor,
  ): Promise<ProductView> {
    return this.productsService.create(product, actor);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() product: UpdateProductDto,
    @CurrentActor() actor: Actor,
  ): Promise<ProductView> {
    return this.productsService.update(id, product, actor);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentActor() actor: Actor,
  ): Promise<void> {
    return this.productsService.remove(id, actor);
  }
}
