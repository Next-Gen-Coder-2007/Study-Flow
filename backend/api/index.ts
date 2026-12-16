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

    if (req.url !== '/healthz' && req.url !== '/') {
      await connectDatabase(env.MONGODB_URI);
    }

    await new Promise<void>((resolve) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      cachedApp!(req, res);
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Serverless initialization failed';
    if (!res.headersSent) {
      res.status(500).json({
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
}
