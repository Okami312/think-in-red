import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { type SellerProfile, UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** Public seller page. Their listings come from /products/search?seller_id=… */
  @Get(':id')
  profile(@Param('id', ParseIntPipe) id: number): Promise<SellerProfile> {
    return this.usersService.profile(id);
  }
}
