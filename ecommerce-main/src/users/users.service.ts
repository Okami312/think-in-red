import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductEntity } from '../products/product.entity/product.entity';
import { UserEntity } from './user.entity';

/** What anyone may see about a seller. Never the email. */
export type SellerProfile = {
  id: number;
  name: string;
  member_since: Date;
  /** Active (not deleted) listings. */
  listings: number;
};

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private usersRepository: Repository<UserEntity>,
    @InjectRepository(ProductEntity)
    private productsRepository: Repository<ProductEntity>,
  ) {}

  async profile(id: number): Promise<SellerProfile> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`Seller with ID ${id} not found`);
    const listings = await this.productsRepository.count({
      where: { seller_id: id },
    });
    return {
      id: user.id,
      name: user.name,
      member_since: user.created_at,
      listings,
    };
  }
}
