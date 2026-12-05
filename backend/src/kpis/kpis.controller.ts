import { Body, Controller, Get, Inject, Param, ParseIntPipe, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { UpdateKpiConfigDto } from './dto/update-kpi-config.dto';
import { KpisService } from './kpis.service';

@Controller('api/kpis')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class KpisController {
  constructor(@Inject(KpisService) private readonly kpisService: KpisService) {}

  @Get('configs')
  @RequirePermissions('kpis:read')
  getConfigs(@CurrentUser() user: AuthenticatedUser) {
    return this.kpisService.getConfigs(user.organizationId);
  }

  @Put('configs/:kpiNumber')
  @RequirePermissions('kpis:configure')
  upsertConfig(
    @CurrentUser() user: AuthenticatedUser,
    @Param('kpiNumber', ParseIntPipe) kpiNumber: number,
    @Body() dto: UpdateKpiConfigDto,
    @Req() req: Request
  ) {
    return this.kpisService.upsertConfig(user.organizationId, user.id, kpiNumber, dto, req.ip);
  }

  @Get('snapshots')
  @RequirePermissions('kpis:read')
  getSnapshots(
    @CurrentUser() user: AuthenticatedUser,
    @Query('kpiNumber') kpiNumber?: string,
    @Query('projectId') projectId?: string
  ) {
    return this.kpisService.getSnapshots(
      user,
      kpiNumber ? Number(kpiNumber) : undefined,
      projectId
    );
  }
}
