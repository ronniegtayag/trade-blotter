import pino from 'pino';
import { env } from '../config/env.schema';

export const logger = pino({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  base: { service: 'trade-blotter-api' },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function withCorrelation(correlationId?: string) {
  return correlationId ? logger.child({ correlationId }) : logger;
}
