import mongoose from 'mongoose';
import { config } from './config.js';
import { logger } from './logger.js';

interface DatabaseConnection {
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  isConnected: () => boolean;
}

const RETRY_DELAY_MS = 5000;

class DatabaseManager implements DatabaseConnection {
  private isDbConnected = false;
  private retryTimer: NodeJS.Timeout | null = null;

  constructor() {
    mongoose.connection.on('connected', () => {
      this.isDbConnected = true;
      logger.info('📦 MongoDB connection established successfully');
    });

    mongoose.connection.on('error', (err: unknown) => {
      this.isDbConnected = false;
      logger.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      this.isDbConnected = false;
      logger.warn('⚠️ MongoDB disconnected');
    });
  }

  public async connect(): Promise<void> {
    try {
      logger.info('🔌 Connecting to MongoDB...');
      await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 5000,
        // Unique indexes (e.g. user email/username) are part of correctness; there is no
        // separate migration step, so let Mongoose ensure them in every environment.
        autoIndex: true,
      });
      this.isDbConnected = true;
    } catch (error: unknown) {
      this.isDbConnected = false;
      // Mongoose only auto-reconnects after a first successful connection; retry until then
      logger.warn(
        `⚠️ MongoDB connection failed; retrying in ${RETRY_DELAY_MS / 1000}s (server stays up, /health/ready reports 503).`,
        error instanceof Error ? error.message : error,
      );
      this.retryTimer = setTimeout(() => void this.connect(), RETRY_DELAY_MS);
      this.retryTimer.unref();
    }
  }

  public async disconnect(): Promise<void> {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.isDbConnected) {
      await mongoose.disconnect();
      this.isDbConnected = false;
      logger.info('📦 MongoDB connection closed gracefully');
    }
  }

  public isConnected(): boolean {
    return this.isDbConnected && mongoose.connection.readyState === 1;
  }
}

export const database = new DatabaseManager();
