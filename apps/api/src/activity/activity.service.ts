import { Injectable, Logger } from '@nestjs/common';
import { ActivityType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface RecordActivityInput {
  userId?: string;
  type: ActivityType;
  path?: string;
  method?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class ActivityService {
  private readonly logger = new Logger(ActivityService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: RecordActivityInput) {
    try {
      const entry = await this.prisma.activityLog.create({
        data: {
          userId: input.userId,
          type: input.type,
          path: input.path,
          method: input.method,
          ipAddress: input.ipAddress,
          userAgent: input.userAgent,
          metadata: input.metadata as Prisma.InputJsonValue | undefined,
        },
        select: {
          id: true,
          type: true,
          path: true,
          createdAt: true,
        },
      });

      this.logger.log(
        `Activity recorded: type=${input.type} userId=${input.userId ?? 'anonymous'} path=${input.path ?? '-'}`,
      );

      return entry;
    } catch (error) {
      this.logger.warn(
        `Failed to persist activity log (${input.type}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  async getUserActivity(userId: string, limit = 15) {
    const [items, total] = await Promise.all([
      this.prisma.activityLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: {
          id: true,
          type: true,
          path: true,
          method: true,
          ipAddress: true,
          metadata: true,
          createdAt: true,
        },
      }),
      this.prisma.activityLog.count({ where: { userId } }),
    ]);

    return { items, total };
  }
}
