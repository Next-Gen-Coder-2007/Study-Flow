import mongoose from 'mongoose';
import { logger } from './logger';

let connectPromise: Promise<void> | null = null;

export async function connectDatabase(uri: string): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  if (!connectPromise) {
    mongoose.set('strictQuery', true);
    connectPromise = mongoose
      .connect(uri, {
        autoIndex: process.env.NODE_ENV !== 'production',
        serverSelectionTimeoutMS: 5000,
      })
      .then(() => {
        logger.info('Connected to MongoDB');
      })
      .catch((err) => {
        connectPromise = null;
        throw err;
      });
  }
  await connectPromise;
}

export async function disconnectDatabase(): Promise<void> {
  connectPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
}

export function isDatabaseReady(): boolean {
  return mongoose.connection.readyState === 1;
}
