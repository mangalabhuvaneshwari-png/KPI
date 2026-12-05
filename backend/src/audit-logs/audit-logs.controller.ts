import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { AuditLogsService } from './audit-logs.service';

@Controller('api/audit-logs')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class AuditLogsController {
  constructor(@Inject(AuditLogsService) private readonly auditLogsService: AuditLogsService) {}

  @Get()
  @RequirePermissions('audit:read')
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query('entityType') entityType?: string
  ) {
    return this.auditLogsService.findAll(user.organizationId, entityType);
  }
}
