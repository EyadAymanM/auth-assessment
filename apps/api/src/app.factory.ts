import {
  BadRequestException,
  INestApplication,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import {
  AllExceptionsFilter,
  FieldValidationDetail,
} from './common/filters/all-exceptions.filter';

function formatValidationErrors(
  errors: ValidationError[],
  parentField = '',
): FieldValidationDetail[] {
  const details: FieldValidationDetail[] = [];

  for (const error of errors) {
    const field = parentField
      ? `${parentField}.${error.property}`
      : error.property;

    if (error.constraints) {
      details.push({
        field,
        messages: Object.values(error.constraints),
      });
    }

    if (error.children && error.children.length > 0) {
      details.push(...formatValidationErrors(error.children, field));
    }
  }

  return details;
}

export function configureApp(app: INestApplication): void {
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix('api');

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  const httpServer = app.getHttpAdapter().getInstance() as {
    set?: (key: string, value: unknown) => void;
  };
  httpServer.set?.('trust proxy', 1);

  const configService = app.get(ConfigService);
  const rawOrigins = configService.get<string>('CORS_ORIGINS') ?? '';
  const allowedOrigins = rawOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      const normalizedOrigin = origin?.replace(/\/+$/, '');
      if (
        !normalizedOrigin ||
        allowedOrigins.includes('*') ||
        allowedOrigins.includes(normalizedOrigin)
      ) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      stopAtFirstError: false,
      exceptionFactory: (errors: ValidationError[]) => {
        const details = formatValidationErrors(errors);
        const firstMessage =
          details[0]?.messages[0] ?? 'Validation failed for one or more fields';
        return new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          message: firstMessage,
          details,
        });
      },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Solis Authentication API')
    .setDescription(
      'Modular NestJS + Prisma + MongoDB authentication, session management, and user activity tracking API. Includes Phase 2 schema readiness for Google Sign-In.',
    )
    .setVersion('1.0.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Paste the accessToken returned by /api/auth/signin or /api/auth/signup',
    })
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  const isVercel = process.env.VERCEL === '1';

  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'Solis API Documentation',
    swaggerOptions: {
      persistAuthorization: true,
    },
    ...(isVercel
      ? {
          customCssUrl:
            'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css',
          customJs: [
            'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js',
            'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-standalone-preset.js',
          ],
        }
      : {}),
  });
}
