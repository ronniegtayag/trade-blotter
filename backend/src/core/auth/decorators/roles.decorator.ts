import { SetMetadata } from '@nestjs/common';
import { DeskRole } from '@prisma/client';
import { ROLES_KEY } from '../auth.constants';

export const Roles = (...roles: DeskRole[]) => SetMetadata(ROLES_KEY, roles);