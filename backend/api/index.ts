import type { Request, Response } from 'express';

let cachedApp: ((req: Request, res: Response) => unknown) | null = null;

export default async function handler(req: Request, res: Response) {
  try {
    const [{ createApp }, { connectDatabase }, { loadEnv }] = await Promise.all([
      import('../src/app'),
      import('../src/config/database'),
      import('../src/config/env'),
    ]);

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
    return res.status(500).json({
      success: false,
      error: {
        code: 'SERVERLESS_INIT_ERROR',
        message: message.replace(
          /mongodb\+srv:\/\/[^@]+@/gi,
          'mongodb+srv://***@',
        ),
      },
    });
  }
}
