import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ActivityType, AuthProvider } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { ActivityService } from '../activity/activity.service';
import { RequestMeta } from '../common/utils/request-meta.util';
import { PrismaService } from '../prisma/prisma.service';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SignInDto } from './dto/signin.dto';
import { SignUpDto } from './dto/signup.dto';
import { GoogleTokenVerifierService } from './google-token-verifier.service';
import {
  AuthenticatedUser,
  JwtPayload,
} from './interfaces/auth-user.interface';

const BCRYPT_ROUNDS = 12;

export function parseDurationToMs(raw: string, fallbackMs: number): number {
  const trimmed = raw.trim();
  const match = /^(\d+)\s*([smhd])$/i.exec(trimmed);
  if (!match) {
    const numeric = Number(trimmed);
    return Number.isFinite(numeric) && numeric > 0 ? numeric * 1000 : fallbackMs;
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * (multipliers[unit] ?? 1000);
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly activityService: ActivityService,
    private readonly googleTokenVerifier: GoogleTokenVerifierService,
  ) {}

  async signUp(dto: SignUpDto, meta: RequestMeta) {
    const email = dto.email.trim().toLowerCase();
    const name = dto.name.trim();

    const existing = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    const tokens = await this.createSessionAndTokens(user.id, user.email, meta);

    await this.activityService.record({
      userId: user.id,
      type: ActivityType.SIGN_UP,
      path: meta.path,
      method: meta.method,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { provider: 'LOCAL' },
    });

    this.logger.log(`User signed up: userId=${user.id}`);

    return { user, tokens };
  }

  async signIn(dto: SignInDto, meta: RequestMeta) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    const passwordValid =
      user?.passwordHash != null
        ? await bcrypt.compare(dto.password, user.passwordHash)
        : false;

    if (!user || !passwordValid) {
      await this.activityService.record({
        userId: user?.id,
        type: ActivityType.SIGN_IN_FAILED,
        path: meta.path,
        method: meta.method,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { reason: 'invalid_credentials' },
      });

      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.createSessionAndTokens(user.id, user.email, meta);

    await this.activityService.record({
      userId: user.id,
      type: ActivityType.SIGN_IN,
      path: meta.path,
      method: meta.method,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { provider: 'LOCAL' },
    });

    this.logger.log(`User signed in: userId=${user.id}`);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
      },
      tokens,
    };
  }

  async signInWithGoogle(dto: GoogleAuthDto, meta: RequestMeta) {
    const identity = await this.googleTokenVerifier.verifyIdToken(
      dto.credential,
    );

    const existingOAuth = await this.prisma.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: AuthProvider.GOOGLE,
          providerAccountId: identity.sub,
        },
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            avatarUrl: true,
            emailVerified: true,
            createdAt: true,
          },
        },
      },
    });

    let user: {
      id: string;
      email: string;
      name: string;
      avatarUrl: string | null;
      createdAt: Date;
    };
    let activityType: ActivityType = ActivityType.SIGN_IN;
    let activityMetadata: Record<string, unknown> = { provider: 'GOOGLE' };

    if (existingOAuth) {
      let avatarUrl = existingOAuth.user.avatarUrl;
      if (
        (identity.avatarUrl && identity.avatarUrl !== avatarUrl) ||
        !existingOAuth.user.emailVerified
      ) {
        const updated = await this.prisma.user.update({
          where: { id: existingOAuth.user.id },
          data: {
            avatarUrl: identity.avatarUrl ?? avatarUrl,
            emailVerified: existingOAuth.user.emailVerified ?? new Date(),
          },
          select: { avatarUrl: true },
        });
        avatarUrl = updated.avatarUrl;
      }

      user = {
        id: existingOAuth.user.id,
        email: existingOAuth.user.email,
        name: existingOAuth.user.name,
        avatarUrl,
        createdAt: existingOAuth.user.createdAt,
      };
    } else {
      const existingByEmail = await this.prisma.user.findUnique({
        where: { email: identity.email },
        select: {
          id: true,
          email: true,
          name: true,
          avatarUrl: true,
          emailVerified: true,
          createdAt: true,
        },
      });

      if (existingByEmail) {
        // Prevent account takeover: never auto-link Google to an unverified local password account.
        if (!existingByEmail.emailVerified) {
          throw new ConflictException(
            'An account with this email already exists using email and password. Please sign in with your password.',
          );
        }

        await this.prisma.oAuthAccount.create({
          data: {
            userId: existingByEmail.id,
            provider: AuthProvider.GOOGLE,
            providerAccountId: identity.sub,
          },
        });

        let avatarUrl = existingByEmail.avatarUrl;
        if (!avatarUrl && identity.avatarUrl) {
          const updated = await this.prisma.user.update({
            where: { id: existingByEmail.id },
            data: { avatarUrl: identity.avatarUrl },
            select: { avatarUrl: true },
          });
          avatarUrl = updated.avatarUrl;
        }

        user = {
          id: existingByEmail.id,
          email: existingByEmail.email,
          name: existingByEmail.name,
          avatarUrl,
          createdAt: existingByEmail.createdAt,
        };
        activityMetadata = { provider: 'GOOGLE', linked: true };
      } else {
        const created = await this.prisma.user.create({
          data: {
            email: identity.email,
            name: identity.name,
            passwordHash: null,
            avatarUrl: identity.avatarUrl,
            emailVerified: new Date(),
            oauthAccounts: {
              create: {
                provider: AuthProvider.GOOGLE,
                providerAccountId: identity.sub,
              },
            },
          },
          select: {
            id: true,
            email: true,
            name: true,
            avatarUrl: true,
            createdAt: true,
          },
        });

        user = created;
        activityType = ActivityType.SIGN_UP;
      }
    }

    const tokens = await this.createSessionAndTokens(user.id, user.email, meta);

    await this.activityService.record({
      userId: user.id,
      type: activityType,
      path: meta.path,
      method: meta.method,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: activityMetadata,
    });

    this.logger.log(
      `Google auth (${activityType}): userId=${user.id}`,
    );

    return { user, tokens };
  }

  async refresh(dto: RefreshTokenDto, meta: RequestMeta) {
    const refreshSecret =
      this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(
        dto.refreshToken,
        { secret: refreshSecret },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (!payload?.sub || !payload?.sid || payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid refresh token payload');
    }

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            avatarUrl: true,
            createdAt: true,
          },
        },
      },
    });

    const incomingHash = this.hashToken(dto.refreshToken);

    if (
      !session ||
      session.userId !== payload.sub ||
      session.revokedAt !== null ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      throw new UnauthorizedException('Session has expired or been ended');
    }

    // Detect token reuse if a previously rotated refresh token is presented.
    if (session.refreshTokenHash !== incomingHash) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException(
        'Refresh token reuse detected. Please sign in again.',
      );
    }

    const tokens = await this.issueTokenPair(
      session.user.id,
      session.user.email,
      session.id,
    );

    const refreshTtlMs = this.getRefreshTtlMs();
    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: this.hashToken(tokens.refreshToken),
        expiresAt: new Date(Date.now() + refreshTtlMs),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
    });

    await this.activityService.record({
      userId: session.user.id,
      type: ActivityType.TOKEN_REFRESH,
      path: meta.path,
      method: meta.method,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: session.user,
      tokens,
    };
  }

  async getProfile(currentUser: AuthenticatedUser, meta: RequestMeta) {
    const [activeSessions, oauthAccounts] = await Promise.all([
      this.prisma.session.count({
        where: {
          userId: currentUser.id,
          OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
          expiresAt: { gt: new Date() },
        },
      }),
      this.prisma.oAuthAccount.findMany({
        where: { userId: currentUser.id },
        select: { provider: true },
      }),
    ]);

    await this.activityService.record({
      userId: currentUser.id,
      type: ActivityType.PROFILE_VIEW,
      path: meta.path,
      method: meta.method,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      user: {
        id: currentUser.id,
        email: currentUser.email,
        name: currentUser.name,
        avatarUrl: currentUser.avatarUrl,
        createdAt: currentUser.createdAt,
      },
      session: {
        currentSessionId: currentUser.sessionId,
        activeSessions,
        linkedProviders: oauthAccounts.map((acc) => acc.provider),
      },
    };
  }

  async logout(
    currentUser: AuthenticatedUser | undefined,
    dto: LogoutDto | undefined,
    meta: RequestMeta,
  ) {
    let targetUserId = currentUser?.id;
    let targetSessionId = currentUser?.sessionId;

    if (!targetUserId || !targetSessionId) {
      const refreshToken = dto?.refreshToken?.trim();
      if (!refreshToken) {
        throw new UnauthorizedException(
          'A valid access token or refresh token is required to log out',
        );
      }

      const refreshSecret =
        this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');

      let payload: JwtPayload;
      try {
        payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
          secret: refreshSecret,
        });
      } catch {
        throw new UnauthorizedException('Invalid or expired refresh token');
      }

      if (!payload?.sub || !payload?.sid || payload.type !== 'refresh') {
        throw new UnauthorizedException('Invalid refresh token payload');
      }

      const session = await this.prisma.session.findUnique({
        where: { id: payload.sid },
        select: {
          id: true,
          userId: true,
          refreshTokenHash: true,
        },
      });

      const incomingHash = this.hashToken(refreshToken);
      if (
        !session ||
        session.userId !== payload.sub ||
        session.refreshTokenHash !== incomingHash
      ) {
        throw new UnauthorizedException('Invalid or revoked refresh token');
      }

      targetUserId = session.userId;
      targetSessionId = session.id;
    }

    await this.prisma.session.updateMany({
      where: {
        id: targetSessionId,
        userId: targetUserId,
        OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
      },
      data: { revokedAt: new Date() },
    });

    await this.activityService.record({
      userId: targetUserId,
      type: ActivityType.LOGOUT,
      path: meta.path,
      method: meta.method,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: currentUser ? undefined : { via: 'refresh_token' },
    });

    this.logger.log(
      `Session ended: userId=${targetUserId} sessionId=${targetSessionId}`,
    );

    return { message: 'Signed out successfully' };
  }

  async logoutAll(currentUser: AuthenticatedUser, meta: RequestMeta) {
    const result = await this.prisma.session.updateMany({
      where: {
        userId: currentUser.id,
        OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
      },
      data: { revokedAt: new Date() },
    });

    await this.activityService.record({
      userId: currentUser.id,
      type: ActivityType.LOGOUT_ALL,
      path: meta.path,
      method: meta.method,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { revokedSessions: result.count },
    });

    return {
      message: 'All sessions ended successfully',
      revokedSessions: result.count,
    };
  }

  private async createSessionAndTokens(
    userId: string,
    email: string,
    meta: RequestMeta,
  ) {
    const sessionId = crypto.randomBytes(12).toString('hex');
    const tokens = await this.issueTokenPair(userId, email, sessionId);
    const refreshTtlMs = this.getRefreshTtlMs();

    await this.prisma.session.create({
      data: {
        id: sessionId,
        userId,
        refreshTokenHash: this.hashToken(tokens.refreshToken),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt: new Date(Date.now() + refreshTtlMs),
        revokedAt: null,
      },
    });

    return tokens;
  }

  private async issueTokenPair(
    userId: string,
    email: string,
    sessionId: string,
  ) {
    const accessSecret =
      this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
    const refreshSecret =
      this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');

    const accessTtlMs = this.getAccessTtlMs();
    const refreshTtlMs = this.getRefreshTtlMs();
    const accessExpiresInSec = Math.max(1, Math.floor(accessTtlMs / 1000));
    const refreshExpiresInSec = Math.max(1, Math.floor(refreshTtlMs / 1000));

    const accessPayload: JwtPayload = {
      sub: userId,
      email,
      sid: sessionId,
      type: 'access',
    };

    const refreshPayload: JwtPayload = {
      sub: userId,
      email,
      sid: sessionId,
      type: 'refresh',
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: accessSecret,
        expiresIn: accessExpiresInSec,
        jwtid: crypto.randomUUID(),
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: refreshSecret,
        expiresIn: refreshExpiresInSec,
        jwtid: crypto.randomUUID(),
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessExpiresInSec,
    };
  }

  private getAccessTtlMs(): number {
    const raw = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ?? '15m';
    return parseDurationToMs(raw, 15 * 60 * 1000);
  }

  private getRefreshTtlMs(): number {
    const raw = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    return parseDurationToMs(raw, 7 * 24 * 60 * 60 * 1000);
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
