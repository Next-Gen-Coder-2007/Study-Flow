import type { Request, Response } from 'express';
import { createApp } from '../src/app';
import { connectDatabase } from '../src/config/database';
import { loadEnv } from '../src/config/env';

let cachedApp: ReturnType<typeof createApp> | null = null;

export default async function handler(req: Request, res: Response) {
  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI);

  if (!cachedApp) {
    cachedApp = createApp();
  }

  return cachedApp(req, res);
}
