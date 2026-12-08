import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ActivityType, AuthProvider } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { ActivityService } from '../activity/activity.service';
import { RequestMeta } from '../common/utils/request-meta.util';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService, parseDurationToMs } from './auth.service';
import { GoogleTokenVerifierService } from './google-token-verifier.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: { findUnique: jest.Mock; create: jest.Mock; update: jest.Mock };
    session: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      count: jest.Mock;
    };
    oAuthAccount: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
    };
  };
  let jwtService: { signAsync: jest.Mock; verifyAsync: jest.Mock };
  let configService: { get: jest.Mock; getOrThrow: jest.Mock };
  let activityService: { record: jest.Mock };
  let googleTokenVerifier: { verifyIdToken: jest.Mock };

  const meta: RequestMeta = {
    ipAddress: '127.0.0.1',
    userAgent: 'jest-agent',
    path: '/api/auth/test',
    method: 'POST',
  };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
      session: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        count: jest.fn(),
      },
      oAuthAccount: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
      },
    };

    jwtService = {
      signAsync: jest.fn().mockImplementation(async (payload) => {
        return `signed-${payload.type}-${payload.sid}`;
      }),
      verifyAsync: jest.fn(),
    };

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_ACCESS_EXPIRES_IN') return '15m';
        if (key === 'JWT_REFRESH_EXPIRES_IN') return '7d';
        return undefined;
      }),
      getOrThrow: jest.fn((key: string) => `secret-${key}`),
    };

    activityService = {
      record: jest.fn().mockResolvedValue(null),
    };

    googleTokenVerifier = {
      verifyIdToken: jest.fn(),
    };

    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      activityService as unknown as ActivityService,
      googleTokenVerifier as unknown as GoogleTokenVerifierService,
    );
  });

  describe('parseDurationToMs', () => {
    it('parses duration strings accurately', () => {
      expect(parseDurationToMs('30s', 0)).toBe(30_000);
      expect(parseDurationToMs('15m', 0)).toBe(900_000);
      expect(parseDurationToMs('2h', 0)).toBe(7_200_000);
      expect(parseDurationToMs('7d', 0)).toBe(604_800_000);
      expect(parseDurationToMs('invalid', 1234)).toBe(1234);
    });
  });

  describe('signUp', () => {
    it('creates a user, starts a session, and records SIGN_UP activity', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: '6755e9f4d8c4a123456789ab',
        email: 'alex@solis.example',
        name: 'Alex Morgan',
        avatarUrl: null,
        createdAt: new Date('2026-12-08T00:00:00Z'),
      });
      prisma.session.create.mockResolvedValue({});

      const result = await service.signUp(
        {
          email: 'Alex@Solis.Example',
          name: 'Alex Morgan',
          password: 'Password1!',
        },
        meta,
      );

      expect(result.user.email).toBe('alex@solis.example');
      expect(result.tokens.accessToken).toContain('signed-access-');
      expect(result.tokens.refreshToken).toContain('signed-refresh-');
      expect(prisma.session.create).toHaveBeenCalledTimes(1);
      expect(activityService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: '6755e9f4d8c4a123456789ab',
          type: ActivityType.SIGN_UP,
        }),
      );
    });

    it('throws ConflictException when email is already registered', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing-id' });

      await expect(
        service.signUp(
          {
            email: 'taken@solis.example',
            name: 'Alex Morgan',
            password: 'Password1!',
          },
          meta,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('signIn', () => {
    it('authenticates valid credentials and logs SIGN_IN', async () => {
      const passwordHash = await bcrypt.hash('Password1!', 4);
      prisma.user.findUnique.mockResolvedValue({
        id: '6755e9f4d8c4a123456789ab',
        email: 'alex@solis.example',
        name: 'Alex Morgan',
        passwordHash,
        avatarUrl: null,
        createdAt: new Date('2026-12-08T00:00:00Z'),
      });
      prisma.session.create.mockResolvedValue({});

      const result = await service.signIn(
        { email: 'alex@solis.example', password: 'Password1!' },
        meta,
      );

      expect(result.user.name).toBe('Alex Morgan');
      expect(result.tokens.accessToken).toBeDefined();
      expect(activityService.record).toHaveBeenCalledWith(
        expect.objectContaining({ type: ActivityType.SIGN_IN }),
      );
    });

    it('rejects wrong password and logs SIGN_IN_FAILED', async () => {
      const passwordHash = await bcrypt.hash('Password1!', 4);
      prisma.user.findUnique.mockResolvedValue({
        id: '6755e9f4d8c4a123456789ab',
        email: 'alex@solis.example',
        name: 'Alex Morgan',
        passwordHash,
        avatarUrl: null,
        createdAt: new Date(),
      });

      await expect(
        service.signIn(
          { email: 'alex@solis.example', password: 'WrongPassword1!' },
          meta,
        ),
      ).rejects.toThrow(UnauthorizedException);

      expect(activityService.record).toHaveBeenCalledWith(
        expect.objectContaining({ type: ActivityType.SIGN_IN_FAILED }),
      );
    });
  });

  describe('refresh', () => {
    it('revokes session and rejects when refresh token reuse is detected', async () => {
      const staleToken = 'stale-refresh-token';
      const activeHash = crypto
        .createHash('sha256')
        .update('newer-refresh-token')
        .digest('hex');

      jwtService.verifyAsync.mockResolvedValue({
        sub: 'user-1',
        email: 'alex@solis.example',
        sid: 'session-1',
        type: 'refresh',
      });
      prisma.session.findUnique.mockResolvedValue({
        id: 'session-1',
        userId: 'user-1',
        refreshTokenHash: activeHash,
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        user: {
          id: 'user-1',
          email: 'alex@solis.example',
          name: 'Alex Morgan',
          avatarUrl: null,
          createdAt: new Date(),
        },
      });
      prisma.session.update.mockResolvedValue({});

      await expect(
        service.refresh({ refreshToken: staleToken }, meta),
      ).rejects.toThrow(UnauthorizedException);

      expect(prisma.session.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'session-1' },
          data: expect.objectContaining({ revokedAt: expect.any(Date) }),
        }),
      );
    });
  });

  describe('logout', () => {
    it('revokes the active session using an authenticated user and records LOGOUT', async () => {
      prisma.session.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.logout(
        {
          id: 'user-1',
          email: 'alex@solis.example',
          name: 'Alex Morgan',
          avatarUrl: null,
          sessionId: 'session-1',
          createdAt: new Date(),
        },
        {},
        meta,
      );

      expect(result.message).toBe('Signed out successfully');
      expect(prisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'session-1',
            userId: 'user-1',
            OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
          }),
        }),
      );
      expect(activityService.record).toHaveBeenCalledWith(
        expect.objectContaining({ type: ActivityType.LOGOUT }),
      );
    });

    it('revokes the active session using a valid refreshToken when the access token has expired', async () => {
      const refreshToken = 'valid-refresh-token';
      const tokenHash = crypto
        .createHash('sha256')
        .update(refreshToken)
        .digest('hex');

      jwtService.verifyAsync.mockResolvedValue({
        sub: 'user-1',
        email: 'alex@solis.example',
        sid: 'session-1',
        type: 'refresh',
      });
      prisma.session.findUnique.mockResolvedValue({
        id: 'session-1',
        userId: 'user-1',
        refreshTokenHash: tokenHash,
      });
      prisma.session.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.logout(undefined, { refreshToken }, meta);

      expect(result.message).toBe('Signed out successfully');
      expect(prisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'session-1',
            userId: 'user-1',
            OR: [{ revokedAt: null }, { revokedAt: { isSet: false } }],
          }),
        }),
      );
      expect(activityService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          type: ActivityType.LOGOUT,
          metadata: { via: 'refresh_token' },
        }),
      );
    });

    it('throws UnauthorizedException when neither access token nor refresh token is provided', async () => {
      await expect(service.logout(undefined, {}, meta)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('signInWithGoogle', () => {
    const googleIdentity = {
      sub: 'google-sub-12345',
      email: 'maya@solis.example',
      emailVerified: true,
      name: 'Maya Lin',
      avatarUrl: 'https://lh3.googleusercontent.com/avatar.jpg',
    };

    it('creates a new user and GOOGLE OAuthAccount on first Google sign-in', async () => {
      googleTokenVerifier.verifyIdToken.mockResolvedValue(googleIdentity);
      prisma.oAuthAccount.findUnique.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: '6755e9f4d8c4a123456789ff',
        email: googleIdentity.email,
        name: googleIdentity.name,
        avatarUrl: googleIdentity.avatarUrl,
        createdAt: new Date('2026-12-08T00:00:00Z'),
      });
      prisma.session.create.mockResolvedValue({});

      const result = await service.signInWithGoogle(
        { credential: 'valid-google-id-token' },
        meta,
      );

      expect(result.user.email).toBe('maya@solis.example');
      expect(result.tokens.accessToken).toContain('signed-access-');
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'maya@solis.example',
            passwordHash: null,
            oauthAccounts: {
              create: {
                provider: AuthProvider.GOOGLE,
                providerAccountId: 'google-sub-12345',
              },
            },
          }),
        }),
      );
      expect(activityService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          type: ActivityType.SIGN_UP,
          metadata: { provider: 'GOOGLE' },
        }),
      );
    });

    it('signs in an existing linked Google account', async () => {
      googleTokenVerifier.verifyIdToken.mockResolvedValue(googleIdentity);
      prisma.oAuthAccount.findUnique.mockResolvedValue({
        id: 'oauth-1',
        user: {
          id: '6755e9f4d8c4a123456789ff',
          email: googleIdentity.email,
          name: googleIdentity.name,
          avatarUrl: googleIdentity.avatarUrl,
          emailVerified: new Date('2026-12-08T00:00:00Z'),
          createdAt: new Date('2026-12-08T00:00:00Z'),
        },
      });
      prisma.session.create.mockResolvedValue({});

      const result = await service.signInWithGoogle(
        { credential: 'valid-google-id-token' },
        meta,
      );

      expect(result.user.id).toBe('6755e9f4d8c4a123456789ff');
      expect(activityService.record).toHaveBeenCalledWith(
        expect.objectContaining({
          type: ActivityType.SIGN_IN,
          metadata: { provider: 'GOOGLE' },
        }),
      );
    });

    it('rejects automatic linking when an unverified local password account owns the email', async () => {
      googleTokenVerifier.verifyIdToken.mockResolvedValue(googleIdentity);
      prisma.oAuthAccount.findUnique.mockResolvedValue(null);
      prisma.user.findUnique.mockResolvedValue({
        id: 'local-user-1',
        email: googleIdentity.email,
        name: 'Existing Local',
        avatarUrl: null,
        emailVerified: null,
        createdAt: new Date(),
      });

      await expect(
        service.signInWithGoogle({ credential: 'valid-google-id-token' }, meta),
      ).rejects.toThrow(ConflictException);
      expect(prisma.oAuthAccount.create).not.toHaveBeenCalled();
    });
  });
});
