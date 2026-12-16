import pino from 'pino';

export function createLogger() {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const level = nodeEnv === 'test' ? 'silent' : (process.env.LOG_LEVEL ?? 'info');
  return pino({
    level,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.body.password',
        'req.body.refreshToken',
        'password',
        'passwordHash',
        'refreshToken',
        'accessToken',
        'tokenHash',
      ],
      censor: '[REDACTED]',
    },
  });
}

export const logger = createLogger();
