export type DeskRole = 'TRADER' | 'RISK_COMPLIANCE' | 'ADMIN';

export interface DeskUserProfile {
  id: string;
  email: string;
  traderCode: string;
  role: DeskRole;
  allowedBooks: string[];
}