import { Processor, WorkerHost } from '@nestjs/bullmq';
import { AuditAction } from '@prisma/client';
import { Job } from 'bullmq';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { withCorrelation } from '../../../core/logger/correlation-logger';
import { TRADE_AUDIT_QUEUE } from '../trades.constants';

interface AuditJobPayload {
  tradeId: string;
  action: AuditAction;
  changes: Record<string, unknown> | null;
  performedBy?: string;
  correlationId?: string;
}

@Processor(TRADE_AUDIT_QUEUE)
export class AuditProcessor extends WorkerHost {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<AuditJobPayload>): Promise<void> {
    const { tradeId, action, changes, performedBy, correlationId } = job.data;
    const log = withCorrelation(correlationId);

    await this.prisma.tradeAuditLog.create({
      data: {
        tradeId,
        action,
        performedBy,
        changes: changes ? JSON.parse(JSON.stringify(changes)) : undefined,
      },
    });

    log.debug({ tradeId, action, jobId: job.id }, 'Persisted trade audit log');
  }
}
