import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { hashSessionToken } from '../common/guards/session-auth.guard';
import { ROLE_PERMISSIONS } from '../common/permissions';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditLogsService) private readonly auditLogs: AuditLogsService
  ) {}

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);
    const ttlHours = Number(process.env.SESSION_TTL_HOURS ?? 12);
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      },
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.auditLogs.record({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'LOGIN',
      entityType: 'Session',
      entityId: session.id,
      ipAddress,
    });

    return {
      rawToken,
      expiresAt,
      user: {
        id: user.id,
        organizationId: user.organizationId,
        email: user.email,
        name: user.name,
        role: user.role,
        title: user.title,
        permissions: ROLE_PERMISSIONS[user.role],
      },
    };
  }

  async logout(sessionId: string, userId: string, organizationId: string, ipAddress?: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await this.auditLogs.record({
      organizationId,
      actorId: userId,
      action: 'LOGOUT',
      entityType: 'Session',
      entityId: sessionId,
      ipAddress,
    });

    return { message: 'Logged out successfully' };
  }
}
