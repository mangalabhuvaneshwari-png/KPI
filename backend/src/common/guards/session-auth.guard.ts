import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

export const SESSION_COOKIE_NAME = 'projectkpi_sid';

export function hashSessionToken(rawToken: string): string {
  const secret = process.env.SESSION_SECRET ?? 'dev-only-fallback-secret';
  return createHash('sha256').update(`${rawToken}:${secret}`).digest('hex');
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const rawToken: string | undefined = req.cookies?.[SESSION_COOKIE_NAME];

    if (!rawToken) {
      throw new UnauthorizedException('Authentication required');
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      !session.user ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException('Session invalid or expired');
    }

    req.user = {
      id: session.user.id,
      organizationId: session.user.organizationId,
      email: session.user.email,
      name: session.user.name,
      role: session.user.role,
      sessionId: session.id,
    };

    return true;
  }
}
