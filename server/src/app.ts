import path from 'path';
import express, { Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { config } from './shared/config/config.js';
import { generalRateLimiter } from './shared/middleware/rateLimiter.js';
import { notFoundHandler } from './shared/middleware/notFound.js';
import { errorHandler } from './shared/middleware/errorHandler.js';
import { healthRouter } from './modules/health/health.route.js';
import { apiRouter } from './routes/index.js';

export function createApp(): Express {
  const app: Express = express();

  // Client IPs for rate limiting when running behind N reverse proxies (0 = trust none)
  app.set('trust proxy', config.trustProxy);

  // Security Headers (CSP extended for OpenStreetMap tiles used by the client maps, and blob:
  // URLs for incident photos, which the client downloads with its access token)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'img-src': ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org'],
          // Production is served over HTTPS (see docs/08-deployment.md). Elsewhere the built
          // client may be opened over plain HTTP from another device (http://192.168.x.x:5000),
          // where upgrading its own script and style requests to HTTPS leaves a blank page.
          'upgrade-insecure-requests': config.isProduction ? [] : null,
        },
      },
    }),
  );

  // Cross-Origin Resource Sharing
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }),
  );

  // Payload Compression
  app.use(compression());

  // HTTP Request Logging
  if (!config.isTest) {
    app.use(morgan(config.isProduction ? 'combined' : 'dev'));
  }

  // Request Parsing (Strict 1MB limit to prevent DoS memory exhaustion)
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Direct Health Route (GET /health) - Not rate-limited
  app.use('/health', healthRouter);

  // API Version 1 Routes (Guarded by General API Rate Limiter)
  app.use('/api/v1', generalRateLimiter, apiRouter);

  // Built client SPA (single-origin deployment); see docs/08-deployment.md
  if (config.clientDistDir) {
    const clientDir = path.resolve(config.clientDistDir);
    app.use(
      express.static(clientDir, {
        index: false,
        setHeaders: (res, filePath) => {
          // Vite emits content-hashed files under /assets, safe to cache forever
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    // Client-side routes fall back to index.html; API and health paths keep JSON 404s
    app.get(/^\/(?!api\/|health(?:\/|$)|socket\.io\/).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDir, 'index.html'));
    });
  }

  // 404 Catch-All Handler
  app.use(notFoundHandler);

  // Global Error Handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
