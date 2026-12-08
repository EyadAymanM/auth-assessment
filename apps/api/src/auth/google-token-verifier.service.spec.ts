import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleTokenVerifierService } from './google-token-verifier.service';

describe('GoogleTokenVerifierService', () => {
  it('throws ServiceUnavailableException when GOOGLE_CLIENT_ID is not configured', async () => {
    const config = {
      get: jest.fn().mockReturnValue(''),
    } as unknown as ConfigService;

    const verifier = new GoogleTokenVerifierService(config);

    await expect(verifier.verifyIdToken('any-token')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('throws UnauthorizedException when Google reports an unverified email', async () => {
    const config = {
      get: jest.fn().mockReturnValue('test-client-id.apps.googleusercontent.com'),
    } as unknown as ConfigService;

    const verifier = new GoogleTokenVerifierService(config);
    jest
      .spyOn(
        (verifier as unknown as { oauthClient: { verifyIdToken: jest.Mock } })
          .oauthClient,
        'verifyIdToken',
      )
      .mockResolvedValue({
        getPayload: () => ({
          sub: 'sub-1',
          email: 'unverified@solis.example',
          email_verified: false,
          name: 'Unverified User',
        }),
      } as never);

    await expect(verifier.verifyIdToken('fake-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('returns normalized verified identity claims on valid Google token', async () => {
    const config = {
      get: jest.fn().mockReturnValue('test-client-id.apps.googleusercontent.com'),
    } as unknown as ConfigService;

    const verifier = new GoogleTokenVerifierService(config);
    jest
      .spyOn(
        (verifier as unknown as { oauthClient: { verifyIdToken: jest.Mock } })
          .oauthClient,
        'verifyIdToken',
      )
      .mockResolvedValue({
        getPayload: () => ({
          sub: 'sub-42',
          email: '  Maya@Solis.Example ',
          email_verified: true,
          name: 'Maya Lin',
          picture: 'https://lh3.googleusercontent.com/maya.png',
        }),
      } as never);

    const identity = await verifier.verifyIdToken('valid-token');
    expect(identity).toEqual({
      sub: 'sub-42',
      email: 'maya@solis.example',
      emailVerified: true,
      name: 'Maya Lin',
      avatarUrl: 'https://lh3.googleusercontent.com/maya.png',
    });
  });
});
