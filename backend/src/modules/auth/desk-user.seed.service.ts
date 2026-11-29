import { Injectable, OnModuleInit } from '@nestjs/common';
import { DeskRole } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { logger } from '../../core/logger/correlation-logger';

const DEFAULT_PASSWORD = 'DeskPass123!';

const SEED_USERS: Array<{
  email: string;
  traderCode: string;
  role: DeskRole;
  allowedBooks: string[];
}> = [
  {
    email: 'trader@desk.local',
    traderCode: 'JSMITH',
    role: DeskRole.TRADER,
    allowedBooks: ['EQUITIES_US', 'TECH_GROWTH'],
  },
  {
    email: 'risk@desk.local',
    traderCode: 'RCOMPLIANCE',
    role: DeskRole.RISK_COMPLIANCE,
    allowedBooks: [],
  },
  {
    email: 'admin@desk.local',
    traderCode: 'ADMIN',
    role: DeskRole.ADMIN,
    allowedBooks: ['EQUITIES_US', 'EQUITIES_UK', 'TECH_GROWTH'],
  },
];

@Injectable()
export class DeskUserSeedService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    const count = await this.prisma.deskUser.count();
    if (count > 0) {
      return;
    }

    const passwordHash = await argon2.hash(DEFAULT_PASSWORD, { type: argon2.argon2id });

    await this.prisma.deskUser.createMany({
      data: SEED_USERS.map((user) => ({
        email: user.email,
        traderCode: user.traderCode,
        passwordHash,
        role: user.role,
        allowedBooks: user.allowedBooks,
        isActive: true,
      })),
    });

    logger.info(
      { users: SEED_USERS.length, defaultPassword: DEFAULT_PASSWORD },
      'Seeded desk users (development credentials)',
    );
  }
}