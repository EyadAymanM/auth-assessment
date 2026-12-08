import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class LogoutDto {
  @ApiPropertyOptional({
    description:
      'Optional refresh token used to revoke the server session when the short-lived access token has already expired',
  })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
