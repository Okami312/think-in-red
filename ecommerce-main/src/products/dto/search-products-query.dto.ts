import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CATEGORIES, type Category } from '../categories';
import {
  CONDITIONS,
  KEYBOARD_LAYOUTS,
  MAX_PAGE_SIZE,
  SORTS,
  type Condition,
  type KeyboardLayout,
  type Sort,
} from '../listing';

/** "used,refurbished" or ?condition=used&condition=refurbished → ['used', 'refurbished'] */
const toList = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' || Array.isArray(value)
    ? [value]
        .flat()
        .flatMap((v) => String(v).split(','))
        .map((v) => v.trim())
        .filter(Boolean)
    : value;

/** GET /products/search. Every filter is optional; they combine with AND. */
export class SearchProductsQueryDto {
  /** Words to find in the name, description, model, CPU or spec rows. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  @IsOptional()
  @IsIn(CATEGORIES)
  category?: Category;

  /** Any of these conditions. */
  @IsOptional()
  @Transform(toList)
  @ArrayMaxSize(CONDITIONS.length)
  @IsIn(CONDITIONS, {
    each: true,
    message: `condition must be one or more of: ${CONDITIONS.join(', ')}`,
  })
  condition?: Condition[];

  /** Exact model, e.g. "T480". */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seller_id?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  min_price?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  max_price?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  min_ram?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  min_storage?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  min_battery?: number;

  @IsOptional()
  @IsIn(KEYBOARD_LAYOUTS)
  keyboard_layout?: KeyboardLayout;

  @IsOptional()
  @IsIn(SORTS, { message: `sort must be one of: ${SORTS.join(', ')}` })
  sort?: Sort;

  /** 1-based. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;
}
