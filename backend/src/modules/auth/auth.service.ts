import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { DeskUser } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuthUserPayload, RequestUser } from '../../core/auth/auth.types';
import { LoginInput } from './auth.schemas';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  private toRequestUser(user: DeskUser): RequestUser {
    return {
      id: user.id,
      email: user.email,
      traderCode: user.traderCode,
      role: user.role,
      allowedBooks: user.allowedBooks,
    };
  }

  private signToken(user: DeskUser): string {
    const payload: AuthUserPayload = {
      sub: user.id,
      email: user.email,
      traderCode: user.traderCode,
      role: user.role,
      allowedBooks: user.allowedBooks,
    };
    return this.jwtService.sign(payload);
  }

  async login(input: LoginInput): Promise<{ token: string; user: RequestUser }> {
    const user = await this.prisma.deskUser.findUnique({
      where: { email: input.email.toLowerCase() },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await argon2.verify(user.passwordHash, input.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return {
      token: this.signToken(user),
      user: this.toRequestUser(user),
    };
  }

  async getProfile(userId: string): Promise<RequestUser> {
    const user = await this.prisma.deskUser.findUnique({ where: { id: userId } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found');
    }
    return this.toRequestUser(user);
  }
}