import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function getAllowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN ?? 'http://localhost:5174';
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    const allowed = getAllowedOrigins();
    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;

    let requestOrigin: string | null = null;
    if (typeof originHeader === 'string' && originHeader.length > 0) {
      requestOrigin = originHeader;
    } else if (typeof refererHeader === 'string' && refererHeader.length > 0) {
      try {
        requestOrigin = new URL(refererHeader).origin;
      } catch {
        requestOrigin = null;
      }
    }

    if (!requestOrigin || !allowed.includes(requestOrigin)) {
      throw new ForbiddenException('CSRF origin validation failed');
    }

    return true;
  }
}
