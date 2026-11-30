import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Index,
  JoinColumn,
  ManyToOne,
  ValueTransformer,
} from 'typeorm';
import { UserEntity } from '../../users/user.entity';
import type { Condition, KeyboardLayout } from '../listing';

// Postgres returns DECIMAL as a string to avoid precision loss; prices fit
// comfortably in a JS number, so expose them as numbers to API clients.
const decimalToNumber: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value == null ? value : parseFloat(value)),
};

@Entity('products')
export class ProductEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  /** One of CATEGORIES (validated in the DTOs). */
  @Column({ type: 'varchar', length: 255 })
  category: string;

  @Column({ type: 'text' })
  description: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: decimalToNumber,
  })
  price: number;

  @Column({ type: 'varchar', length: 10 })
  currency: string;

  @Column({ type: 'int' })
  available_quantity: number;

  // DATE columns come back from Postgres as 'YYYY-MM-DD' strings. Keeping them
  // as strings avoids timezone shifts from converting through JS Date.
  @Column({ type: 'date', nullable: true })
  sold_from: string | null;

  @Column({ type: 'date', nullable: true })
  sold_to: string | null;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  image_url: string | null;

  /** Extra images for the product page gallery (URLs or /products/… paths). */
  // Written without ::jsonb: TypeORM reads the database default back without the
  // cast, so "'[]'::jsonb" here would never match and every sync would re-alter it.
  @Column({ type: 'jsonb', default: () => "'[]'" })
  gallery: string[];

  /** Ordered spec sheet rows, e.g. [{ label: 'CPU', value: 'Core Ultra 7' }]. */
  @Column({ type: 'jsonb', default: () => "'[]'" })
  specs: { label: string; value: string }[];

  @Column({ type: 'boolean', default: false })
  featured: boolean;

  /** One of CONDITIONS (validated in the DTOs). */
  @Column({ type: 'varchar', length: 20, default: 'used' })
  condition: Condition;

  // Structured specs, so listings can be filtered. All optional: accessories
  // have none of them. The free-form `specs` rows above hold everything else.

  /** e.g. "T480" or "X1 Carbon Gen 8", without the "ThinkPad" prefix. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  model: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  cpu: string | null;

  @Column({ type: 'int', nullable: true })
  ram_gb: number | null;

  /** In GB; 1 TB is stored as 1000. */
  @Column({ type: 'int', nullable: true })
  storage_gb: number | null;

  @Column({
    type: 'decimal',
    precision: 3,
    scale: 1,
    nullable: true,
    transformer: decimalToNumber,
  })
  screen_inches: number | null;

  /** Battery capacity left, as a percentage of the original (0–100). */
  @Column({ type: 'smallint', nullable: true })
  battery_health: number | null;

  /** One of KEYBOARD_LAYOUTS. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  keyboard_layout: KeyboardLayout | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  /** The user who listed it; null for the store's own products (added by an admin). */
  @Index('IDX_products_seller_id')
  @Column({ type: 'int', nullable: true })
  seller_id: number | null;

  // Only loaded when asked for (relations: { seller: true }); never sent as-is,
  // ProductsService reduces it to { id, name } so emails don't leak.
  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'CASCADE' })
  // The name Postgres gave the key in the AddProductSeller migration.
  @JoinColumn({
    name: 'seller_id',
    foreignKeyConstraintName: 'products_seller_id_fkey',
  })
  seller?: UserEntity | null;

  @DeleteDateColumn({ select: false })
  deleted_at: Date | null;
}
