import { Inject, Injectable } from '@nestjs/common';
import { AuditAction, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditRecordInput {
  organizationId: string;
  actorId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string;
  previousValues?: Prisma.InputJsonValue | null;
  updatedValues?: Prisma.InputJsonValue | null;
  ipAddress?: string | null;
}

@Injectable()
export class AuditLogsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async record(input: AuditRecordInput) {
    return this.prisma.auditLog.create({
      data: {
        organizationId: input.organizationId,
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        previousValues: input.previousValues ?? undefined,
        updatedValues: input.updatedValues ?? undefined,
        ipAddress: input.ipAddress ?? null,
      },
    });
  }

  async findAll(organizationId: string, entityType?: string, take = 100) {
    return this.prisma.auditLog.findMany({
      where: {
        organizationId,
        ...(entityType ? { entityType } : {}),
      },
      include: {
        actor: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: Math.min(take, 250),
    });
  }
}
