import path from 'path';
import dotenv from 'dotenv';
import { z } from 'zod';
import { requiredError } from '../utils/validation.util.js';

dotenv.config();

const PLACEHOLDER_SECRETS = new Set(['replace_with_secure_secret', 'changeme', 'secret']);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().default(5000),
    MONGODB_URI: z.string().optional(),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    LOG_LEVEL: z.enum(['info', 'warn', 'error', 'debug']).default('info'),
    JWT_ACCESS_SECRET: z
      .string(requiredError('JWT_ACCESS_SECRET is required'))
      .min(1, 'JWT_ACCESS_SECRET cannot be empty'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    // Number of reverse-proxy hops to trust for client IPs (rate limiting); 0 = none
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    // When set, the server also serves the built client SPA from this directory
    CLIENT_DIST_DIR: z.string().optional(),
    // Incident photos are stored here (mount a volume in Docker); relative to the working directory
    UPLOADS_DIR: z.string().min(1).default('uploads'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    if (!env.MONGODB_URI) {
      ctx.addIssue({
        code: 'custom',
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI must be set explicitly in production',
      });
    }
    if (env.JWT_ACCESS_SECRET.length < 32 || PLACEHOLDER_SECRETS.has(env.JWT_ACCESS_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET must be a random value of at least 32 characters in production',
      });
    }
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error(
    `❌ Invalid environment variables configuration:\n${z.prettifyError(parsedEnv.error)}`,
  );
  process.exit(1);
}

export const config = {
  nodeEnv: parsedEnv.data.NODE_ENV,
  isProduction: parsedEnv.data.NODE_ENV === 'production',
  isDevelopment: parsedEnv.data.NODE_ENV === 'development',
  isTest: parsedEnv.data.NODE_ENV === 'test',
  port: parsedEnv.data.PORT,
  mongoUri: parsedEnv.data.MONGODB_URI ?? 'mongodb://localhost:27017/spidey_tracker',
  corsOrigin: parsedEnv.data.CORS_ORIGIN,
  logLevel: parsedEnv.data.LOG_LEVEL,
  jwtAccessSecret: parsedEnv.data.JWT_ACCESS_SECRET,
  jwtAccessExpiresIn: parsedEnv.data.JWT_ACCESS_EXPIRES_IN,
  trustProxy: parsedEnv.data.TRUST_PROXY,
  clientDistDir: parsedEnv.data.CLIENT_DIST_DIR,
  uploadsDir: path.resolve(parsedEnv.data.UPLOADS_DIR),
} as const;

export type Config = typeof config;
