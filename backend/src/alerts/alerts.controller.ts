import { Controller, Get, Inject, Param, Patch, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { AlertsService } from './alerts.service';

@Controller('api/alerts')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class AlertsController {
  constructor(@Inject(AlertsService) private readonly alertsService: AlertsService) {}

  @Get()
  @RequirePermissions('alerts:read')
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.alertsService.findAll(user.organizationId);
  }

  @Patch(':id/acknowledge')
  @RequirePermissions('alerts:acknowledge')
  acknowledge(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request
  ) {
    return this.alertsService.acknowledge(user.organizationId, user.id, id, req.ip);
  }
}
