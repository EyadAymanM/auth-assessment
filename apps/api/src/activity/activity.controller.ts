import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ActivityType } from '@prisma/client';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { AuthenticatedUser } from '../auth/interfaces/auth-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { extractRequestMeta } from '../common/utils/request-meta.util';
import { ActivityService } from './activity.service';
import { ActivityQueryDto } from './dto/activity-query.dto';
import { RecordVisitDto } from './dto/record-visit.dto';

@ApiTags('Activity')
@Controller('activity')
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Post('visit')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @ApiOperation({
    summary: 'Record a frontend page visit or user interaction',
    description:
      'Works anonymously before sign-in and automatically attaches the authenticated user when a valid Bearer token is provided.',
  })
  @ApiResponse({ status: 201, description: 'Visit or interaction recorded' })
  @ApiResponse({ status: 400, description: 'Invalid payload' })
  async recordVisit(
    @Body() dto: RecordVisitDto,
    @Req() req: Request,
    @CurrentUser() user?: AuthenticatedUser,
  ) {
    const meta = extractRequestMeta(req);

    const saved = await this.activityService.record({
      userId: user?.id,
      type: dto.type as unknown as ActivityType,
      path: dto.path,
      method: meta.method,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: dto.metadata,
    });

    return {
      recorded: Boolean(saved),
      event: saved,
    };
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'List recent visits and interactions for the signed-in user',
  })
  @ApiResponse({ status: 200, description: 'Recent user activity records' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async listMyActivity(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ActivityQueryDto,
  ) {
    return this.activityService.getUserActivity(user.id, query.limit ?? 15);
  }
}
