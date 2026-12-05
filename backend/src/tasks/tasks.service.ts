import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogsService) private readonly auditLogs: AuditLogsService
  ) {}

  private async assertProjectMemberAssignee(
    organizationId: string,
    projectId: string,
    projectManagerId: string,
    assigneeId?: string
  ) {
    if (!assigneeId) return;
    if (assigneeId === projectManagerId) return;

    const member = await this.prisma.projectMember.findFirst({
      where: {
        projectId,
        userId: assigneeId,
        user: { organizationId, isActive: true },
      },
    });
    if (!member) {
      throw new BadRequestException(
        'Employee must be a member of this project before being assigned tasks'
      );
    }
  }

  async findAll(user: AuthenticatedUser, projectId?: string) {
    return this.prisma.task.findMany({
      where: {
        project: {
          organizationId: user.organizationId,
        },
        ...(projectId ? { projectId } : {}),
      },
      include: {
        assignee: { select: { id: true, name: true, email: true, role: true, title: true } },
        comments: {
          include: { author: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
        },
        history: {
          include: { actor: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { dueDate: 'asc' },
    });
  }

  async create(user: AuthenticatedUser, dto: CreateTaskDto, ipAddress?: string) {
    const project = await this.prisma.project.findFirst({
      where: { id: dto.projectId, organizationId: user.organizationId },
    });
    if (!project) throw new NotFoundException('Project not found');

    await this.assertProjectMemberAssignee(
      user.organizationId,
      project.id,
      project.managerId,
      dto.assigneeId
    );

    const status = dto.status ?? 'NOT_STARTED';
    const completionPct = status === 'COMPLETED' ? 100 : (dto.completionPct ?? 0);

    const created = await this.prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          projectId: dto.projectId,
          assigneeId: dto.assigneeId ?? null,
          name: dto.name.trim(),
          description: dto.description?.trim() ?? '',
          startDate: new Date(dto.startDate),
          dueDate: new Date(dto.dueDate),
          completionDate: status === 'COMPLETED' ? new Date() : null,
          priority: dto.priority ?? 'MEDIUM',
          status,
          completionPct,
          estimatedHours: dto.estimatedHours ?? 0,
        },
      });

      await tx.taskHistory.create({
        data: {
          taskId: task.id,
          actorId: user.id,
          field: 'created',
          oldValue: '',
          newValue: `${task.name} (${task.status})`,
        },
      });

      return task;
    });

    await this.auditLogs.record({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'CREATE',
      entityType: 'Task',
      entityId: created.id,
      updatedValues: {
        name: created.name,
        projectId: created.projectId,
        assigneeId: created.assigneeId,
        status: created.status,
      },
      ipAddress,
    });

    return created;
  }

  async update(
    user: AuthenticatedUser,
    id: string,
    dto: UpdateTaskDto,
    ipAddress?: string
  ) {
    const existing = await this.prisma.task.findFirst({
      where: { id, project: { organizationId: user.organizationId } },
      include: { project: true },
    });
    if (!existing) throw new NotFoundException('Task not found');

    if (dto.assigneeId !== undefined && dto.assigneeId !== existing.assigneeId) {
      await this.assertProjectMemberAssignee(
        user.organizationId,
        existing.projectId,
        existing.project.managerId,
        dto.assigneeId
      );
    }

    const nextStatus = dto.status ?? existing.status;
    const nextCompletionPct =
      nextStatus === 'COMPLETED'
        ? 100
        : dto.completionPct !== undefined
          ? dto.completionPct
          : existing.completionPct;

    const historyEntries: { field: string; oldValue: string; newValue: string }[] = [];
    if (dto.status !== undefined && dto.status !== existing.status) {
      historyEntries.push({ field: 'status', oldValue: existing.status, newValue: dto.status });
    }
    if (dto.assigneeId !== undefined && dto.assigneeId !== existing.assigneeId) {
      historyEntries.push({
        field: 'assigneeId',
        oldValue: existing.assigneeId ?? 'Unassigned',
        newValue: dto.assigneeId ?? 'Unassigned',
      });
    }
    if (dto.priority !== undefined && dto.priority !== existing.priority) {
      historyEntries.push({
        field: 'priority',
        oldValue: existing.priority,
        newValue: dto.priority,
      });
    }
    if (dto.completionPct !== undefined && dto.completionPct !== existing.completionPct) {
      historyEntries.push({
        field: 'completionPct',
        oldValue: String(existing.completionPct),
        newValue: String(nextCompletionPct),
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const task = await tx.task.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.assigneeId !== undefined ? { assigneeId: dto.assigneeId } : {}),
          ...(dto.startDate !== undefined ? { startDate: new Date(dto.startDate) } : {}),
          ...(dto.dueDate !== undefined ? { dueDate: new Date(dto.dueDate) } : {}),
          ...(dto.completionDate !== undefined
            ? { completionDate: new Date(dto.completionDate) }
            : nextStatus === 'COMPLETED' && !existing.completionDate
              ? { completionDate: new Date() }
              : {}),
          ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          completionPct: nextCompletionPct,
          ...(dto.actualHours !== undefined ? { actualHours: dto.actualHours } : {}),
        },
      });

      if (historyEntries.length > 0) {
        await tx.taskHistory.createMany({
          data: historyEntries.map((entry) => ({
            taskId: id,
            actorId: user.id,
            ...entry,
          })),
        });
      }

      return task;
    });

    await this.auditLogs.record({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'UPDATE',
      entityType: 'Task',
      entityId: id,
      previousValues: {
        status: existing.status,
        assigneeId: existing.assigneeId,
        actualHours: Number(existing.actualHours),
      },
      updatedValues: {
        status: updated.status,
        assigneeId: updated.assigneeId,
        actualHours: Number(updated.actualHours),
      },
      ipAddress,
    });

    return updated;
  }

  async addComment(user: AuthenticatedUser, taskId: string, body: string, ipAddress?: string) {
    const task = await this.prisma.task.findFirst({
      where: {
        id: taskId,
        project: {
          organizationId: user.organizationId,
          ...(user.role === 'DEVELOPER'
            ? { OR: [{ managerId: user.id }, { members: { some: { userId: user.id } } }] }
            : {}),
        },
      },
    });
    if (!task) throw new NotFoundException('Task not found or access denied');

    const comment = await this.prisma.taskComment.create({
      data: {
        taskId,
        authorId: user.id,
        body: body.trim(),
      },
      include: {
        author: { select: { id: true, name: true } },
      },
    });

    await this.auditLogs.record({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'CREATE',
      entityType: 'TaskComment',
      entityId: comment.id,
      updatedValues: { taskId, projectId: task.projectId },
      ipAddress,
    });

    return comment;
  }

  async remove(user: AuthenticatedUser, id: string, ipAddress?: string) {
    const existing = await this.prisma.task.findFirst({
      where: { id, project: { organizationId: user.organizationId } },
    });
    if (!existing) throw new NotFoundException('Task not found');

    await this.prisma.task.delete({ where: { id } });

    await this.auditLogs.record({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'DELETE',
      entityType: 'Task',
      entityId: id,
      previousValues: { name: existing.name, projectId: existing.projectId },
      ipAddress,
    });

    return { deleted: true, id };
  }
}
