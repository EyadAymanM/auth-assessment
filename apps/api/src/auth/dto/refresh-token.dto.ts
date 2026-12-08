import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Active refresh token issued during sign-in or sign-up',
  })
  @IsString({ message: 'Refresh token is required' })
  @IsNotEmpty({ message: 'Refresh token is required' })
  refreshToken!: string;
}
