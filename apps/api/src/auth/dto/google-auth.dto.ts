import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class GoogleAuthDto {
  @ApiProperty({
    description:
      'Google Identity Services ID token (JWT credential) returned on the client',
  })
  @IsString({ message: 'Google credential token is required' })
  @IsNotEmpty({ message: 'Google credential token is required' })
  credential!: string;
}
