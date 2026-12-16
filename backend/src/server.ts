import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { loadEnv } from './config/env';
import { logger } from './config/logger';
import { runScheduledNotificationSweep } from './modules/notifications/notifications.service';

async function start(): Promise<void> {
  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'StudyFlow API listening');
  });

  // Periodic server-side notification sweep for reminders when mobile app is closed
  const sweepTimer = setInterval(() => {
    void runScheduledNotificationSweep().catch((err) => {
      logger.error({ err }, 'Notification sweep failed');
    });
  }, 60_000);
  sweepTimer.unref();

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    clearInterval(sweepTimer);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

start().catch((err) => {
  logger.fatal({ err }, 'Failed to start StudyFlow backend');
  process.exit(1);
});
