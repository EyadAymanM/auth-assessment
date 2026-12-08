import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SignUpDto {
  @ApiProperty({
    example: 'alex@solis.example',
    description: 'Valid email address',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'Please enter a valid email address' })
  @MaxLength(160, { message: 'Email must be at most 160 characters' })
  email!: string;

  @ApiProperty({
    example: 'Alex Morgan',
    description: 'Full name (minimum 3 characters)',
    minLength: 3,
    maxLength: 80,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Name must be a text value' })
  @MinLength(3, { message: 'Name must be at least 3 characters long' })
  @MaxLength(80, { message: 'Name must be at most 80 characters long' })
  name!: string;

  @ApiProperty({
    example: 'Solis#2026!',
    description:
      'Minimum 8 characters, at least one letter, one number, and one special character',
    minLength: 8,
    maxLength: 128,
  })
  @IsString({ message: 'Password must be a text value' })
  @MinLength(8, { message: 'Password must be at least 8 characters long' })
  @MaxLength(128, { message: 'Password must be at most 128 characters long' })
  @Matches(/[A-Za-z]/, {
    message: 'Password must contain at least one letter',
  })
  @Matches(/\d/, {
    message: 'Password must contain at least one number',
  })
  @Matches(/[^A-Za-z0-9\s]/, {
    message: 'Password must contain at least one special character',
  })
  password!: string;
}
