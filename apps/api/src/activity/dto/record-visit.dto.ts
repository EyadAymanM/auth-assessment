import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export enum ClientActivityType {
  PAGE_VISIT = 'PAGE_VISIT',
  THEME_CHANGE = 'THEME_CHANGE',
  INTERACTION = 'INTERACTION',
}

export class RecordVisitDto {
  @ApiProperty({
    enum: ClientActivityType,
    example: ClientActivityType.PAGE_VISIT,
    description: 'Type of client-side visit or interaction event',
  })
  @IsEnum(ClientActivityType)
  type!: ClientActivityType;

  @ApiProperty({
    example: '/signin',
    description: 'Client route path where the event occurred',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  path!: string;

  @ApiPropertyOptional({
    example: { theme: 'dark' },
    description: 'Optional lightweight metadata describing the interaction',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
