import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AlertsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogsService) private readonly auditLogs: AuditLogsService
  ) {}

  findAll(organizationId: string) {
    return this.prisma.alert.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async acknowledge(organizationId: string, actorId: string, id: string, ipAddress?: string) {
    const existing = await this.prisma.alert.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Alert not found');

    const updated = await this.prisma.alert.update({
      where: { id },
      data: { isAcknowledged: true, acknowledgedAt: new Date() },
    });

    await this.auditLogs.record({
      organizationId,
      actorId,
      action: 'UPDATE',
      entityType: 'Alert',
      entityId: id,
      previousValues: { isAcknowledged: existing.isAcknowledged },
      updatedValues: { isAcknowledged: true },
      ipAddress,
    });

    return updated;
  }
}
