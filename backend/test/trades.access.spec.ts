import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { assertRoleCanMutate, validateBookAccess } from '../src/modules/trades/trades.access';
import { RequestUser } from '../src/core/auth/auth.types';

function user(partial: Partial<RequestUser> & Pick<RequestUser, 'role'>): RequestUser {
  return {
    id: 'user-1',
    email: 'x@desk.local',
    traderCode: 'JSMITH',
    allowedBooks: ['EQUITIES_US'],
    ...partial,
  };
}

describe('assertRoleCanMutate', () => {
  it('blocks risk & compliance', () => {
    expect(() =>
      assertRoleCanMutate(user({ role: 'RISK_COMPLIANCE', traderCode: 'RCOMPLIANCE' })),
    ).toThrow(ForbiddenException);
  });
});

describe('validateBookAccess', () => {
  it('allows admin for any book', () => {
    expect(() =>
      validateBookAccess(user({ role: 'ADMIN' }), 'EQUITIES_UK'),
    ).not.toThrow();
  });

  it('allows trader only for allowed books', () => {
    expect(() => validateBookAccess(user({ role: 'TRADER' }), 'EQUITIES_US')).not.toThrow();
    expect(() => validateBookAccess(user({ role: 'TRADER' }), 'EQUITIES_UK')).toThrow(
      ForbiddenException,
    );
  });
});