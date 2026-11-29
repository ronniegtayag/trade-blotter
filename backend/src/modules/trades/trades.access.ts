import { ForbiddenException } from '@nestjs/common';
import { DeskRole } from '@prisma/client';
import { RequestUser } from '../../core/auth/auth.types';

export function assertRoleCanMutate(user: RequestUser): void {
  if (user.role === DeskRole.RISK_COMPLIANCE) {
    throw new ForbiddenException('Risk & compliance users have read-only blotter access');
  }
}

export function validateBookAccess(user: RequestUser, book: string): void {
  if (user.role === DeskRole.ADMIN) {
    return;
  }
  if (user.role === DeskRole.TRADER && user.allowedBooks.includes(book)) {
    return;
  }
  throw new ForbiddenException(`You are not authorized to access book ${book}`);
}