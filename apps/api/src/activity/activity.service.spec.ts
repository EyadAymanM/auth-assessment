import { ActivityType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityService } from './activity.service';

describe('ActivityService', () => {
  let service: ActivityService;
  let prisma: {
    activityLog: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      activityLog: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
    };

    service = new ActivityService(prisma as unknown as PrismaService);
  });

  it('records an activity event and returns the created summary', async () => {
    const created = {
      id: 'log-1',
      type: ActivityType.PAGE_VISIT,
      path: '/signin',
      createdAt: new Date('2026-12-08T00:00:00Z'),
    };
    prisma.activityLog.create.mockResolvedValue(created);

    const result = await service.record({
      type: ActivityType.PAGE_VISIT,
      path: '/signin',
      method: 'POST',
    });

    expect(result).toEqual(created);
    expect(prisma.activityLog.create).toHaveBeenCalledTimes(1);
  });

  it('swallows persistence errors so telemetry never breaks request flow', async () => {
    prisma.activityLog.create.mockRejectedValue(new Error('DB unreachable'));

    const result = await service.record({
      type: ActivityType.PAGE_VISIT,
      path: '/signin',
    });

    expect(result).toBeNull();
  });

  it('returns user activity list and total count', async () => {
    prisma.activityLog.findMany.mockResolvedValue([
      { id: 'log-1', type: ActivityType.SIGN_IN, path: '/api/auth/signin' },
    ]);
    prisma.activityLog.count.mockResolvedValue(1);

    const result = await service.getUserActivity('user-1', 10);

    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
  });
});
