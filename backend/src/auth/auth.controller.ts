import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { SESSION_COOKIE_NAME, SessionAuthGuard } from '../common/guards/session-auth.guard';
import { ROLE_PERMISSIONS } from '../common/permissions';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@Controller('api/auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle({
    default: {
      limit: () => Number(process.env.LOGIN_THROTTLE_LIMIT ?? 5),
      ttl: () => Number(process.env.LOGIN_THROTTLE_TTL_MS ?? 60000),
    },
  })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await this.authService.login(
      dto,
      req.ip,
      req.headers['user-agent']
    );

    const isSecure =
      process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
    const sameSite = (process.env.COOKIE_SAMESITE as 'lax' | 'strict' | 'none') ?? 'lax';

    res.cookie(SESSION_COOKIE_NAME, result.rawToken, {
      httpOnly: true,
      secure: isSecure,
      sameSite,
      expires: result.expiresAt,
      path: '/',
    });

    return { user: result.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    return this.authService.logout(user.sessionId, user.id, user.organizationId, req.ip);
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return {
      user: {
        ...user,
        permissions: ROLE_PERMISSIONS[user.role],
      },
    };
  }
}
