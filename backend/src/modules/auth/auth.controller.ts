import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Res,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';
import { CurrentUser } from '../../core/auth/decorators/current-user.decorator';
import { Public } from '../../core/auth/decorators/public.decorator';
import { AUTH_COOKIE_NAME } from '../../core/auth/auth.constants';
import { RequestUser } from '../../core/auth/auth.types';
import { env } from '../../core/config/env.schema';
import { AuthService } from './auth.service';
import { loginSchema } from './auth.schemas';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setSessionCookie(reply: FastifyReply, token: string): void {
    const secure = env.NODE_ENV === 'production';
    reply.setCookie(AUTH_COOKIE_NAME, token, {
      path: '/',
      httpOnly: true,
      secure,
      sameSite: 'strict',
      maxAge: env.JWT_EXPIRES_SECONDS,
    });
  }

  private clearSessionCookie(reply: FastifyReply): void {
    reply.clearCookie(AUTH_COOKIE_NAME, { path: '/' });
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: unknown, @Res({ passthrough: true }) reply: FastifyReply) {
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const { token, user } = await this.authService.login(parsed.data);
    this.setSessionCookie(reply, token);
    return { user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Res({ passthrough: true }) reply: FastifyReply): void {
    this.clearSessionCookie(reply);
  }

  @Get('me')
  async me(@CurrentUser() user: RequestUser) {
    return this.authService.getProfile(user.id);
  }
}