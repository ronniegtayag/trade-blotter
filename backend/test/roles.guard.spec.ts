import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IS_PUBLIC_KEY, ROLES_KEY } from '../src/core/auth/auth.constants';
import { RolesGuard } from '../src/core/auth/guards/roles.guard';
import { RequestUser } from '../src/core/auth/auth.types';

function mockContext(user?: RequestUser): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: vi.fn(),
    } as unknown as Reflector;
    guard = new RolesGuard(reflector);
  });

  it('allows public routes', () => {
    vi.mocked(reflector.getAllAndOverride).mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) return true;
      return undefined;
    });

    expect(guard.canActivate(mockContext())).toBe(true);
  });

  it('allows when no roles metadata is set', () => {
    vi.mocked(reflector.getAllAndOverride).mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) return false;
      if (key === ROLES_KEY) return undefined;
      return undefined;
    });

    expect(guard.canActivate(mockContext())).toBe(true);
  });

  it('denies when role does not match required roles', () => {
    vi.mocked(reflector.getAllAndOverride).mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) return false;
      if (key === ROLES_KEY) return ['TRADER', 'ADMIN'];
      return undefined;
    });

    const user: RequestUser = {
      id: '1',
      email: 'risk@desk.local',
      traderCode: 'RCOMPLIANCE',
      role: 'RISK_COMPLIANCE',
      allowedBooks: [],
    };

    expect(() => guard.canActivate(mockContext(user))).toThrow(ForbiddenException);
  });

  it('allows matching trader role', () => {
    vi.mocked(reflector.getAllAndOverride).mockImplementation((key) => {
      if (key === IS_PUBLIC_KEY) return false;
      if (key === ROLES_KEY) return ['TRADER', 'ADMIN'];
      return undefined;
    });

    const user: RequestUser = {
      id: '1',
      email: 'trader@desk.local',
      traderCode: 'JSMITH',
      role: 'TRADER',
      allowedBooks: ['EQUITIES_US'],
    };

    expect(guard.canActivate(mockContext(user))).toBe(true);
  });
});