import { Body, Controller, Get, Inject, Put, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateCompanySettingsDto } from './dto/update-settings.dto';

@Controller('api/settings')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class CompanySettingsController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogsService) private readonly auditLogs: AuditLogsService
  ) {}

  @Get()
  @RequirePermissions('settings:read')
  getSettings(@CurrentUser() user: AuthenticatedUser) {
    return this.prisma.companySettings.findUnique({
      where: { organizationId: user.organizationId },
    });
  }

  @Put()
  @RequirePermissions('settings:manage')
  async updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCompanySettingsDto,
    @Req() req: Request
  ) {
    const existing = await this.prisma.companySettings.findUnique({
      where: { organizationId: user.organizationId },
    });

    const updated = await this.prisma.companySettings.upsert({
      where: { organizationId: user.organizationId },
      create: {
        organizationId: user.organizationId,
        ...dto,
      },
      update: dto,
    });

    await this.auditLogs.record({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'CONFIG_CHANGE',
      entityType: 'CompanySettings',
      entityId: updated.id,
      previousValues: existing ? { currencyCode: existing.currencyCode } : null,
      updatedValues: { currencyCode: updated.currencyCode },
      ipAddress: req.ip,
    });

    return updated;
  }
}
