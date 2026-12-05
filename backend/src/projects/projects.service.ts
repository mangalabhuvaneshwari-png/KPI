import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

@Injectable()
export class ProjectsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  findAll(user: AuthenticatedUser) {
    return this.prisma.project.findMany({
      where: {
        organizationId: user.organizationId,
      },
      include: {
        manager: { select: { id: true, name: true, email: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true, title: true } },
          },
        },
      },
      orderBy: { code: 'asc' },
    });
  }

  async findOne(user: AuthenticatedUser, id: string) {
    const project = await this.prisma.project.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        manager: { select: { id: true, name: true, email: true, role: true, title: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true, title: true } },
          },
        },
        tasks: {
          include: {
            assignee: { select: { id: true, name: true, email: true } },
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
        },
      },
    });
    if (!project) throw new NotFoundException('Project not found');

    return project;
  }

  async addMember(
    user: AuthenticatedUser,
    projectId: string,
    dto: AddProjectMemberDto,
    ipAddress?: string
  ) {
    return this.prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: projectId, organizationId: user.organizationId },
      });
      if (!project) throw new NotFoundException('Project not found');

      if (project.managerId === dto.userId) {
        throw new BadRequestException('Project Manager is already assigned as manager of this project');
      }

      const targetUser = await tx.user.findFirst({
        where: { id: dto.userId, organizationId: user.organizationId, isActive: true },
      });
      if (!targetUser) throw new NotFoundException('User not found in organization');

      const membership = await tx.projectMember.upsert({
        where: { projectId_userId: { projectId, userId: dto.userId } },
        create: {
          projectId,
          userId: dto.userId,
          role: dto.role?.trim() || 'Team Member',
          responsibility: dto.responsibility?.trim() || '',
          allocationPct: dto.allocationPct ?? 100,
        },
        update: {
          ...(dto.role !== undefined ? { role: dto.role.trim() } : {}),
          ...(dto.responsibility !== undefined ? { responsibility: dto.responsibility.trim() } : {}),
          ...(dto.allocationPct !== undefined ? { allocationPct: dto.allocationPct } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: user.organizationId,
          actorId: user.id,
          action: 'UPDATE',
          entityType: 'ProjectMember',
          entityId: `${projectId}:${dto.userId}`,
          updatedValues: {
            projectId,
            userId: dto.userId,
            role: membership.role,
            responsibility: membership.responsibility,
          },
          ipAddress: ipAddress ?? null,
        },
      });

      return membership;
    });
  }

  async create(organizationId: string, actorId: string, dto: CreateProjectDto, ipAddress?: string) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          organizationId,
          code: dto.code.trim(),
          name: dto.name.trim(),
          description: dto.description?.trim() ?? '',
          managerId: dto.managerId,
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
          priority: dto.priority ?? 'MEDIUM',
          status: dto.status ?? 'NOT_STARTED',
          budget: dto.budget,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'CREATE',
          entityType: 'Project',
          entityId: created.id,
          updatedValues: { code: created.code, name: created.name, budget: Number(created.budget) },
          ipAddress: ipAddress ?? null,
        },
      });

      return created;
    });
  }

  async update(
    organizationId: string,
    actorId: string,
    id: string,
    dto: UpdateProjectDto,
    ipAddress?: string
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.project.findFirst({
        where: { id, organizationId },
      });
      if (!existing) throw new NotFoundException('Project not found');

      const updated = await tx.project.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          ...(dto.endDate !== undefined ? { endDate: new Date(dto.endDate) } : {}),
          ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.budget !== undefined ? { budget: dto.budget } : {}),
          ...(dto.actualCost !== undefined ? { actualCost: dto.actualCost } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'UPDATE',
          entityType: 'Project',
          entityId: id,
          previousValues: {
            status: existing.status,
            budget: Number(existing.budget),
            actualCost: Number(existing.actualCost),
          },
          updatedValues: {
            status: updated.status,
            budget: Number(updated.budget),
            actualCost: Number(updated.actualCost),
          },
          ipAddress: ipAddress ?? null,
        },
      });

      return updated;
    });
  }

  async remove(organizationId: string, actorId: string, id: string, ipAddress?: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.project.findFirst({
        where: { id, organizationId },
      });
      if (!existing) throw new NotFoundException('Project not found');

      await tx.project.delete({ where: { id } });

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'DELETE',
          entityType: 'Project',
          entityId: id,
          previousValues: { code: existing.code, name: existing.name, budget: Number(existing.budget) },
          ipAddress: ipAddress ?? null,
        },
      });

      return { deleted: true, id };
    });
  }
}
