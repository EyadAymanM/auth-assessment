import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Express, Request, Response } from 'express';
import { configureApp } from './app.factory';
import { AppModule } from './app.module';

let cachedAppPromise: Promise<Express> | null = null;

function bootstrapServerless(): Promise<Express> {
  if (cachedAppPromise) {
    return cachedAppPromise;
  }

  cachedAppPromise = (async () => {
    const expressInstance = express();

    expressInstance.get('/', (_req, res) => {
      res.status(200).json({
        service: 'Solis Authentication API',
        status: 'ok',
        health: '/api/health',
        docs: '/api/docs',
      });
    });

    const app = await NestFactory.create(
      AppModule,
      new ExpressAdapter(expressInstance),
      { bufferLogs: true },
    );

    configureApp(app);
    await app.init();

    return expressInstance;
  })().catch((error) => {
    cachedAppPromise = null;
    throw error;
  });

  return cachedAppPromise;
}

export default async function handler(req: Request, res: Response) {
  const server = await bootstrapServerless();
  return server(req, res);
}
