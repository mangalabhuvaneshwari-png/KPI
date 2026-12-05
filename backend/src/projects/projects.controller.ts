import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@Controller('api/projects')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class ProjectsController {
  constructor(@Inject(ProjectsService) private readonly projectsService: ProjectsService) {}

  @Get()
  @RequirePermissions('projects:read')
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.projectsService.findAll(user);
  }

  @Get(':id')
  @RequirePermissions('projects:read')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.projectsService.findOne(user, id);
  }

  @Post(':id/members')
  @RequirePermissions('projects:update')
  addMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AddProjectMemberDto,
    @Req() req: Request
  ) {
    return this.projectsService.addMember(user, id, dto, req.ip);
  }

  @Post()
  @RequirePermissions('projects:create')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateProjectDto,
    @Req() req: Request
  ) {
    return this.projectsService.create(user.organizationId, user.id, dto, req.ip);
  }

  @Patch(':id')
  @RequirePermissions('projects:update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
    @Req() req: Request
  ) {
    return this.projectsService.update(user.organizationId, user.id, id, dto, req.ip);
  }

  @Delete(':id')
  @RequirePermissions('projects:delete')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request
  ) {
    return this.projectsService.remove(user.organizationId, user.id, id, req.ip);
  }
}
