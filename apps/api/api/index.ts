import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Express, Request, Response } from 'express';
import { configureApp } from '../src/app.factory';
import { AppModule } from '../src/app.module';

let cachedApp: Express | null = null;

async function bootstrapServerless(): Promise<Express> {
  if (cachedApp) {
    return cachedApp;
  }

  const expressInstance = express();
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressInstance),
    { bufferLogs: true },
  );

  configureApp(app);
  await app.init();

  cachedApp = expressInstance;
  return cachedApp;
}

export default async function handler(req: Request, res: Response) {
  const server = await bootstrapServerless();
  return server(req, res);
}
