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

  /** The signed-in user's own listings. Declared before :id so "mine" isn't parsed as an id. */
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
