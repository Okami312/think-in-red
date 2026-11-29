import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginAdminDto } from './dto/login-admin.dto';
import { RegisterUserDto } from './dto/register-user.dto';
import { SignInUserDto } from './dto/sign-in-user.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  /** Admin sign-in (the /admin panel). */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() admin: LoginAdminDto) {
    return this.authService.login(admin.email, admin.password);
  }

  /** Creates a user account and signs it in. */
  @Post('register')
  register(@Body() dto: RegisterUserDto) {
    return this.authService.register(dto);
  }

  /** User sign-in (buyers and sellers). */
  @Post('signin')
  @HttpCode(HttpStatus.OK)
  signIn(@Body() dto: SignInUserDto) {
    return this.authService.signIn(dto.email, dto.password);
  }
}
