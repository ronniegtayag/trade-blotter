import { DeskRole } from '@prisma/client';

export interface AuthUserPayload {
  sub: string;
  email: string;
  traderCode: string;
  role: DeskRole;
  allowedBooks: string[];
}

export interface RequestUser {
  id: string;
  email: string;
  traderCode: string;
  role: DeskRole;
  allowedBooks: string[];
}