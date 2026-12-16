import type { Request, Response } from 'express';
import { createApp } from '../src/app';
import { connectDatabase } from '../src/config/database';
import { loadEnv } from '../src/config/env';

let cachedApp: ReturnType<typeof createApp> | null = null;

export default async function handler(req: Request, res: Response) {
  try {
    const env = loadEnv();
    if (!cachedApp) {
      cachedApp = createApp();
    }

    // Allow /healthz to respond even if MongoDB is still connecting or unreachable
    if (req.url !== '/healthz') {
      await connectDatabase(env.MONGODB_URI);
    }

    return cachedApp(req, res);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Serverless initialization failed';
    // Surface safe diagnostic message (no secrets) for quick troubleshooting
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVERLESS_INIT_ERROR',
        message: message.replace(/mongodb\+srv:\/\/[^@]+@/gi, 'mongodb+srv://***@'),
      },
    });
  }
}
