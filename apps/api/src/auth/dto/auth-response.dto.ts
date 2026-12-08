import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserResponseDto {
  @ApiProperty({ example: '6755e9f4d8c4a123456789ab' })
  id!: string;

  @ApiProperty({ example: 'alex@solis.example' })
  email!: string;

  @ApiProperty({ example: 'Alex Morgan' })
  name!: string;

  @ApiPropertyOptional({ example: null, nullable: true })
  avatarUrl!: string | null;

  @ApiProperty({ example: '2026-12-08T17:00:00.000Z' })
  createdAt!: Date;
}

export class AuthTokensResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;

  @ApiProperty({ example: 900, description: 'Access token lifetime in seconds' })
  expiresIn!: number;
}

export class AuthSessionResponseDto {
  @ApiProperty({ type: UserResponseDto })
  user!: UserResponseDto;

  @ApiProperty({ type: AuthTokensResponseDto })
  tokens!: AuthTokensResponseDto;
}

export class ProfileResponseDto {
  @ApiProperty({ type: UserResponseDto })
  user!: UserResponseDto;

  @ApiProperty({
    example: {
      currentSessionId: '6755e9f4d8c4a123456789cd',
      activeSessions: 1,
      linkedProviders: [],
    },
  })
  session!: {
    currentSessionId: string;
    activeSessions: number;
    linkedProviders: string[];
  };
}
