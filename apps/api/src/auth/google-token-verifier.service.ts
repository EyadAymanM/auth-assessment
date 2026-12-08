import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  avatarUrl: string | null;
}

@Injectable()
export class GoogleTokenVerifierService {
  private readonly oauthClient = new OAuth2Client();

  constructor(private readonly configService: ConfigService) {}

  async verifyIdToken(idToken: string): Promise<VerifiedGoogleIdentity> {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID')?.trim();
    if (!clientId) {
      throw new ServiceUnavailableException(
        'Google Sign-In is not configured on this server',
      );
    }

    let payload;
    try {
      const ticket = await this.oauthClient.verifyIdToken({
        idToken,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Invalid or expired Google credential');
    }

    if (!payload?.sub || !payload.email) {
      throw new UnauthorizedException(
        'Google credential is missing required identity claims',
      );
    }

    if (!payload.email_verified) {
      throw new UnauthorizedException(
        'Google account email address must be verified before signing in',
      );
    }

    const email = payload.email.trim().toLowerCase();
    const rawName = (
      payload.name ||
      payload.given_name ||
      email.split('@')[0] ||
      'Solis User'
    ).trim();
    const normalizedName =
      rawName.length >= 3 ? rawName.slice(0, 80) : `${rawName} User`;

    return {
      sub: payload.sub,
      email,
      emailVerified: true,
      name: normalizedName,
      avatarUrl: payload.picture ?? null,
    };
  }
}
