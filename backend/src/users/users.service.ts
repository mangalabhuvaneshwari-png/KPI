import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  findAll(organizationId: string) {
    return this.prisma.user.findMany({
      where: { organizationId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        title: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  async create(organizationId: string, actorId: string, dto: CreateUserDto, ipAddress?: string) {
    const email = dto.email.trim().toLowerCase();
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing) {
        throw new ConflictException('A user with this email already exists');
      }

      const created = await tx.user.create({
        data: {
          organizationId,
          email,
          name: dto.name.trim(),
          passwordHash,
          role: dto.role,
          title: dto.title?.trim() ?? null,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          title: true,
          isActive: true,
          createdAt: true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: 'CREATE',
          entityType: 'User',
          entityId: created.id,
          updatedValues: { email: created.email, name: created.name, role: created.role },
          ipAddress: ipAddress ?? null,
        },
      });

      return created;
    });
  }

  async update(
    organizationId: string,
    actorId: string,
    userId: string,
    dto: UpdateUserDto,
    ipAddress?: string
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: { id: userId, organizationId },
      });
      if (!existing) {
        throw new NotFoundException('User not found');
      }

      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.role !== undefined ? { role: dto.role } : {}),
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          title: true,
          isActive: true,
          updatedAt: true,
        },
      });

      const isRoleChange = dto.role !== undefined && dto.role !== existing.role;

      await tx.auditLog.create({
        data: {
          organizationId,
          actorId,
          action: isRoleChange ? 'ROLE_CHANGE' : 'UPDATE',
          entityType: 'User',
          entityId: userId,
          previousValues: {
            name: existing.name,
            role: existing.role,
            title: existing.title,
            isActive: existing.isActive,
          },
          updatedValues: {
            name: updated.name,
            role: updated.role,
            title: updated.title,
            isActive: updated.isActive,
          },
          ipAddress: ipAddress ?? null,
        },
      });

      return updated;
    });
  }
}
