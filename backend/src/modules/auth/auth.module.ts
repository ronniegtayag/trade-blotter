import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '../../core/config/env.schema';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { DeskUserSeedService } from './desk-user.seed.service';

@Module({
  imports: [
    JwtModule.register({
      secret: env.JWT_SECRET,
      signOptions: { expiresIn: env.JWT_EXPIRES_SECONDS },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, DeskUserSeedService],
  exports: [JwtModule, AuthService],
})
export class AuthModule {}