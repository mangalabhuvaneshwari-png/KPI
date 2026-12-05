import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

@Controller('api/organizations')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class OrganizationsController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get('current')
  @RequirePermissions('org:read')
  getCurrent(@CurrentUser() user: AuthenticatedUser) {
    return this.prisma.organization.findUnique({
      where: { id: user.organizationId },
      include: { companySettings: true },
    });
  }
}
