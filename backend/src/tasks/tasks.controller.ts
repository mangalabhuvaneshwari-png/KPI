import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { SessionAuthGuard } from '../common/guards/session-auth.guard';
import { CreateTaskCommentDto } from './dto/create-task-comment.dto';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService } from './tasks.service';

@Controller('api/tasks')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class TasksController {
  constructor(@Inject(TasksService) private readonly tasksService: TasksService) {}

  @Get()
  @RequirePermissions('tasks:read')
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query('projectId') projectId?: string
  ) {
    return this.tasksService.findAll(user, projectId);
  }

  @Post()
  @RequirePermissions('tasks:create')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTaskDto,
    @Req() req: Request
  ) {
    return this.tasksService.create(user, dto, req.ip);
  }

  @Patch(':id')
  @RequirePermissions('tasks:update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
    @Req() req: Request
  ) {
    return this.tasksService.update(user, id, dto, req.ip);
  }

  @Post(':id/comments')
  @RequirePermissions('tasks:update')
  addComment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateTaskCommentDto,
    @Req() req: Request
  ) {
    return this.tasksService.addComment(user, id, dto.body, req.ip);
  }

  @Delete(':id')
  @RequirePermissions('tasks:delete')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request
  ) {
    return this.tasksService.remove(user, id, req.ip);
  }
}
