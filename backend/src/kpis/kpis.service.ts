import { Inject, Injectable } from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateKpiConfigDto } from './dto/update-kpi-config.dto';

@Injectable()
export class KpisService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogsService) private readonly auditLogs: AuditLogsService
  ) {}

  getConfigs(organizationId: string) {
    return this.prisma.kpiConfig.findMany({
      where: { organizationId },
      orderBy: { kpiNumber: 'asc' },
    });
  }

  async upsertConfig(
    organizationId: string,
    actorId: string,
    kpiNumber: number,
    dto: UpdateKpiConfigDto,
    ipAddress?: string
  ) {
    const existing = await this.prisma.kpiConfig.findUnique({
      where: { organizationId_kpiNumber: { organizationId, kpiNumber } },
    });

    const updated = await this.prisma.kpiConfig.upsert({
      where: { organizationId_kpiNumber: { organizationId, kpiNumber } },
      create: {
        organizationId,
        kpiNumber,
        target: dto.target,
        reportingPeriod: dto.reportingPeriod,
      },
      update: {
        target: dto.target,
        reportingPeriod: dto.reportingPeriod,
      },
    });

    await this.auditLogs.record({
      organizationId,
      actorId,
      action: 'CONFIG_CHANGE',
      entityType: 'KpiConfig',
      entityId: String(kpiNumber),
      previousValues: existing
        ? { target: Number(existing.target), reportingPeriod: existing.reportingPeriod }
        : null,
      updatedValues: { target: Number(updated.target), reportingPeriod: updated.reportingPeriod },
      ipAddress,
    });

    return updated;
  }

  getSnapshots(user: AuthenticatedUser, kpiNumber?: number, projectId?: string) {
    return this.prisma.kpiSnapshot.findMany({
      where: {
        organizationId: user.organizationId,
        ...(kpiNumber ? { kpiNumber } : {}),
        ...(projectId ? { projectId } : {}),
        ...(user.role === 'DEVELOPER'
          ? {
              project: {
                OR: [{ managerId: user.id }, { members: { some: { userId: user.id } } }],
              },
            }
          : {}),
      },
      orderBy: { snapshotDate: 'asc' },
      take: 180,
    });
  }
}
