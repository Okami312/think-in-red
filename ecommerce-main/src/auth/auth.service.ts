import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AdminEntity } from '../admins/admin.entity/admin.entity';
import { UserEntity } from '../users/user.entity';
import type { Role, TokenPayload } from './actor';
import type { RegisterUserDto } from './dto/register-user.dto';

export type PublicUser = {
  id: number;
  email: string;
  name: string;
  role: 'user';
};

/** Postgres unique_violation, e.g. two sign-ups racing for one email. */
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(AdminEntity)
    private adminRepository: Repository<AdminEntity>,
    @InjectRepository(UserEntity)
    private userRepository: Repository<UserEntity>,
    private jwtService: JwtService,
  ) {}

  async validateAdmin(
    email: string,
    password: string,
  ): Promise<{
    id: number;
    email: string;
    name: string;
  } | null> {
    const admin = await this.adminRepository.findOne({ where: { email } });
    if (admin && (await bcrypt.compare(password, admin.password))) {
      return {
        id: admin.id,
        email: admin.email,
        name: admin.name,
      };
    }
    return null;
  }

  async login(email: string, password: string) {
    const admin = await this.validateAdmin(email, password);
    if (!admin) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return {
      access_token: this.sign(admin.id, admin.email, 'admin'),
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
      },
    };
  }

  async register(dto: RegisterUserDto) {
    if (await this.userRepository.findOne({ where: { email: dto.email } })) {
      throw new ConflictException('An account with this email already exists');
    }
    let user: UserEntity;
    try {
      user = await this.userRepository.save(
        this.userRepository.create({
          name: dto.name,
          email: dto.email,
          password: await bcrypt.hash(dto.password, 10),
        }),
      );
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
      ) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
    return this.session(user);
  }

  async signIn(email: string, password: string) {
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('Wrong email or password');
    }
    return this.session(user);
  }

  private session(user: UserEntity): {
    access_token: string;
    user: PublicUser;
  } {
    return {
      access_token: this.sign(user.id, user.email, 'user'),
      user: { id: user.id, email: user.email, name: user.name, role: 'user' },
    };
  }

  private sign(sub: number, email: string, role: Role): string {
    const payload: TokenPayload = { sub, email, role };
    return this.jwtService.sign(payload);
  }
}
