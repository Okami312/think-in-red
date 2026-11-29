import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { AdminEntity } from '../admins/admin.entity/admin.entity';
import { UserEntity } from '../users/user.entity';

describe('AuthService', () => {
  let service: AuthService;
  const repo = { findOne: jest.fn() };
  const users = {
    findOne: jest.fn(),
    create: jest.fn((data: object) => data),
    save: jest.fn((data: object) => Promise.resolve({ id: 5, ...data })),
  };
  const jwt = { sign: jest.fn().mockReturnValue('token') };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(AdminEntity), useValue: repo },
        { provide: getRepositoryToken(UserEntity), useValue: users },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();
    service = module.get(AuthService);
    repo.findOne.mockResolvedValue({
      id: 1,
      email: 'admin@example.com',
      name: 'Admin',
      password: await bcrypt.hash('admin123', 4),
    });
  });

  it('logs in with the correct password against the bcrypt hash', async () => {
    const result = await service.login('admin@example.com', 'admin123');
    expect(result.access_token).toBe('token');
    expect(result.admin).not.toHaveProperty('password');
    expect(jwt.sign).toHaveBeenCalledWith({
      sub: 1,
      email: 'admin@example.com',
      role: 'admin',
    });
  });

  it('rejects a wrong password', async () => {
    await expect(service.login('admin@example.com', 'nope')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  describe('user accounts', () => {
    const signup = {
      name: 'Bob',
      email: 'bob@example.com',
      password: 'correct horse',
    };

    it('registers with a hashed password and signs the user in', async () => {
      users.findOne.mockResolvedValue(null);
      const result = await service.register(signup);
      const saved = users.save.mock.calls[0][0] as { password: string };
      expect(saved.password).not.toBe(signup.password);
      await expect(
        bcrypt.compare(signup.password, saved.password),
      ).resolves.toBe(true);
      expect(result).toEqual({
        access_token: 'token',
        user: { id: 5, email: 'bob@example.com', name: 'Bob', role: 'user' },
      });
      expect(jwt.sign).toHaveBeenCalledWith({
        sub: 5,
        email: 'bob@example.com',
        role: 'user',
      });
    });

    it('refuses a second account with the same email', async () => {
      users.findOne.mockResolvedValue({ id: 5 });
      await expect(service.register(signup)).rejects.toThrow(ConflictException);
      expect(users.save).not.toHaveBeenCalled();
    });

    it('turns a unique-constraint race into a 409, not a 500', async () => {
      users.findOne.mockResolvedValue(null);
      users.save.mockRejectedValueOnce(
        new QueryFailedError('INSERT', [], {
          code: '23505',
        } as unknown as Error),
      );
      await expect(service.register(signup)).rejects.toThrow(ConflictException);
    });

    it('signs in with the right password only', async () => {
      users.findOne.mockResolvedValue({
        id: 5,
        email: 'bob@example.com',
        name: 'Bob',
        password: await bcrypt.hash('correct horse', 4),
      });
      await expect(
        service.signIn('bob@example.com', 'correct horse'),
      ).resolves.toMatchObject({ user: { id: 5, role: 'user' } });
      await expect(service.signIn('bob@example.com', 'wrong')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('gives the same error for an unknown email', async () => {
      users.findOne.mockResolvedValue(null);
      await expect(service.signIn('who@example.com', 'x')).rejects.toThrow(
        'Wrong email or password',
      );
    });
  });
});
